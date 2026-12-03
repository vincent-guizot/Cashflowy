import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  deleteDoc,
  serverTimestamp,
  waitForPendingWrites,
} from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { COLLECTIONS } from "@/constants/finance";
import { recordSchemas } from "@/constants/schemas";
function scope(name) {
  if (!db || !auth?.currentUser)
    throw new Error("Masuk ke akun terlebih dahulu untuk menyimpan data.");
  if (!COLLECTIONS.includes(name)) throw new Error("Koleksi tidak dikenal.");
  return collection(db, "users", auth.currentUser.uid, name);
}
export async function getRecords(name) {
  if (name === "profile") {
    const item = await getDoc(doc(scope(name), "settings"));
    return item.exists() ? [{ ...item.data(), id: item.id }] : [];
  }
  const snapshot = await getDocs(scope(name));
  return snapshot.docs.map((item) => ({ ...item.data(), id: item.id }));
}
export async function saveRecord(name, record) {
  const base = scope(name);
  const { id, ...payload } = record;
  if (id && (typeof id !== "string" || id.includes("/")))
    throw new Error("ID data tidak valid.");
  const parsed = recordSchemas[name].parse(payload);
  if (name === "transactions") {
    const refs = [
      parsed.walletId,
      ...(parsed.type === "transfer" ? [parsed.toWalletId] : []),
    ];
    const wallets = await Promise.all(
      refs.map((value) => getDoc(doc(scope("wallets"), value))),
    );
    if (wallets.some((wallet) => !wallet.exists()))
      throw new Error("Wallet tidak ditemukan. Pilih wallet yang tersedia.");
  }
  const target = id ? doc(base, id) : doc(base);
  await setDoc(
    target,
    { ...parsed, updatedAt: serverTimestamp() },
    { merge: true },
  );
  return target.id;
}
export async function removeRecord(name, id) {
  if (!id || id.includes("/")) throw new Error("ID data tidak valid.");
  if (name === "wallets") {
    const records = await getRecords("transactions");
    if (records.some((item) => item.walletId === id || item.toWalletId === id))
      throw new Error(
        "Wallet masih memiliki riwayat transaksi dan tidak dapat dihapus.",
      );
  }
  await deleteDoc(doc(scope(name), id));
}
export const waitForSync = () =>
  db ? waitForPendingWrites(db) : Promise.resolve();
