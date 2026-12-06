import { httpsCallable, httpsCallableFromURL } from "firebase/functions";
import { auth } from "@/firebase";
import { functions, useLocalBackend, useVercelBackend } from "@/firebase/callable";
const retries = new Map();
const inflight = new Map();
export const newRecordId = () => crypto.randomUUID();
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonical(value[key])]),
    );
  return value;
}
export async function cashflowyCommand(action, payload = {}, options = {}) {
  if (!auth?.currentUser || !functions)
    throw new Error("Masuk ke akun terlebih dahulu untuk menyimpan data.");
  const ownerUid = options.expectedUid || auth.currentUser.uid;
  const assertOwner = () => {
    if (auth.currentUser?.uid !== ownerUid) {
      const error = new Error(
        "Sesi akun berubah. Muat ulang data sebelum menyimpan kembali.",
      );
      error.code = "app/session-changed";
      throw error;
    }
  };
  const key = JSON.stringify([
    ownerUid,
    action,
    canonical(payload),
    options.requestId,
  ]);
  if (inflight.has(key)) return inflight.get(key);
  // A retry must reuse its request ID if the server already committed the write.
  const requestId = options.requestId || retries.get(key) || newRecordId();
  retries.set(key, requestId);
  if (retries.size > 100) retries.delete(retries.keys().next().value);
  const pending = Promise.resolve().then(async () => {
    try {
      assertOwner();
      const call = useVercelBackend
        ? httpsCallableFromURL(
            functions,
            new URL("/api/cashflowyCommand", window.location.origin).href,
          )
        : httpsCallable(functions, "cashflowyCommand");
      const response = await call({
        requestId,
        action,
        payload,
        expectedUid: ownerUid,
      });
      assertOwner();
      retries.delete(key);
      return response.data;
    } catch (error) {
      if (
        ![
          "functions/unavailable",
          "functions/deadline-exceeded",
          "functions/internal",
          "functions/unknown",
          "app/session-changed",
        ].includes(error.code)
      )
        retries.delete(key);
      if (error.code === "functions/permission-denied")
        throw new Error(
          "Akun belum memiliki izin Cashflowy. Hubungi administrator TownHall.",
          { cause: error },
        );
      if (
        (useLocalBackend || useVercelBackend) &&
        (error.code === "functions/unavailable" ||
          (error.code === "functions/internal" && /\[0\]$/.test(error.message)))
      ) {
        const unavailable = new Error(
          useLocalBackend
            ? "Backend lokal Cashflowy belum bisa dihubungi. Jalankan backend, lalu muat ulang data."
            : "Layanan simpan Cashflowy belum bisa dihubungi. Coba sambungkan kembali.",
          { cause: error },
        );
        unavailable.code = "functions/unavailable";
        throw unavailable;
      }
      throw error;
    } finally {
      inflight.delete(key);
    }
  });
  inflight.set(key, pending);
  return pending;
}
