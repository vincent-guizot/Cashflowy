import {
  doc,
  getDocFromServer,
  runTransaction,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";

const validId = (value) =>
  typeof value === "string" &&
  /^[A-Za-z0-9_.:-]{1,120}$/.test(value) &&
  value !== "." &&
  value !== "..";

function commandError(code, message, cause) {
  return Object.assign(new Error(message, cause ? { cause } : undefined), {
    code,
  });
}

async function checkDirectAccess(db, user) {
  const { claims } = await user.getIdTokenResult();
  if (claims.privatestackApps?.cashflowy !== true)
    throw commandError("permission-denied", "Akun belum memiliki izin Cashflowy.");
  try {
    // Successful access to this path is the Rules capability check.
    await getDocFromServer(
      doc(db, "apps/cashflowy/capabilities/directTransactions"),
    );
  } catch (error) {
    if (error.code !== "permission-denied") throw error;
    throw commandError(
      "firestore/direct-rules-pending",
      "Terhubung ke Firestore. Penyimpanan transaksi menunggu aktivasi aturan akses.",
      error,
    );
  }
  return { directTransactions: true };
}

function transactionData(payload) {
  const transfer = payload.type === "transfer";
  return {
    type: payload.type,
    title: payload.title.trim(),
    amount: payload.amount,
    categoryId: transfer ? null : payload.categoryId,
    walletId: transfer ? null : payload.walletId,
    fromWalletId: transfer ? payload.fromWalletId : null,
    toWalletId: transfer ? payload.toWalletId : null,
    transactionDate: Timestamp.fromDate(new Date(payload.transactionDate)),
    notes: payload.notes?.trim() || "",
    attachmentURL: payload.attachmentURL?.trim() || null,
  };
}

function sameTransaction(fields, saved) {
  if (!saved) return false;
  return Object.entries(fields).every(([key, value]) =>
    key === "transactionDate" ? value.isEqual(saved[key]) : value === saved[key],
  );
}

export async function directCashflowyCommand(
  action,
  payload,
  { db, user, ownerUid, requestId, assertOwner },
) {
  if (!db)
    throw commandError("unavailable", "Firestore belum dapat dihubungi.");
  if (action === "initialize") return checkDirectAccess(db, user);
  if (!["saveTransaction", "deleteTransaction"].includes(action))
    throw commandError(
      "firestore/unsupported-write",
      "Penyimpanan langsung saat ini tersedia untuk transaksi.",
    );
  const deleting = action === "deleteTransaction";
  const id = payload.id ?? (deleting ? null : requestId);
  if (!validId(id) || !validId(requestId))
    throw commandError("invalid-argument", "ID transaksi tidak valid.");

  const root = ["apps", "cashflowy", "users", ownerUid];
  const transaction = doc(db, ...root, "transactions", id);
  const auditId = deleting ? "web-delete-" + id : "web-write-" + requestId;
  const audit = doc(db, ...root, "operationReceipts", auditId);
  const fields = deleting ? null : transactionData(payload);
  return runTransaction(db, async (mutation) => {
    assertOwner();
    const receipt = await mutation.get(audit);
    if (receipt.exists()) {
      const previous = receipt.data();
      if (
        previous.id !== id ||
        previous.action !== action ||
        (!deleting && !sameTransaction(fields, previous.after))
      ) {
        throw commandError(
          "already-exists",
          "ID penyimpanan sudah dipakai untuk transaksi lain.",
        );
      }
      return { id };
    }
    const snapshot = await mutation.get(transaction);
    const before = snapshot.exists() ? snapshot.data() : null;
    if (deleting && !before)
      throw commandError("not-found", "Transaksi tidak ditemukan.");

    const timestamp = serverTimestamp();
    const after = deleting
      ? null
      : {
          ...fields,
          createdAt: before?.createdAt ?? timestamp,
          updatedAt: timestamp,
          directWriteId: requestId,
        };
    assertOwner();
    if (deleting) mutation.delete(transaction);
    else mutation.set(transaction, after);
    mutation.set(audit, { id, action, before, after, createdAt: timestamp });
    return { id };
  });
}
