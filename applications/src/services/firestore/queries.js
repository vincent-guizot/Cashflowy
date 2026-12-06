import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  where,
  Timestamp,
} from "firebase/firestore";
import { auth, db } from "@/firebase";
import { recordForUI, dateForWrite } from "./adapters";

const transactionFields = [
  "categoryId",
  "fromWalletId",
  "toWalletId",
  "type",
  "walletId",
];
const dayMilliseconds = 24 * 60 * 60 * 1000;

export function userRoot() {
  if (!db || !auth?.currentUser)
    throw new Error("Masuk ke akun terlebih dahulu untuk membaca data.");
  return ["apps", "cashflowy", "users", auth.currentUser.uid];
}

export async function readDocument(...segments) {
  const item = await getDoc(doc(db, ...userRoot(), ...segments));
  return item.exists() ? { ...item.data(), id: item.id } : null;
}
export async function readCollection(name, constraints = [], alias = name) {
  const ref = collection(db, ...userRoot(), name);
  const snapshot = await getDocs(query(ref, ...constraints));
  return snapshot.docs.map((item) => recordForUI(alias, item.data(), item.id));
}

export const hasTransactionFilter = (value) =>
  Boolean(value) && value !== "all" && value !== "semua";

function transactionBoundary(value, wholeDay) {
  return new Date(dateForWrite(wholeDay ? `${value}T00:00:00` : value));
}

export function transactionConstraints(filters = {}) {
  const constraints = [];
  const dimension = transactionFields.find((field) =>
    hasTransactionFilter(filters[field]),
  );
  if (dimension) constraints.push(where(dimension, "==", filters[dimension]));
  if (filters.start) {
    const start = transactionBoundary(
      filters.start,
      filters.start.length === 10,
    );
    constraints.push(where("transactionDate", ">=", Timestamp.fromDate(start)));
  }
  if (filters.end) {
    const wholeDay = filters.end.length === 10;
    const end = transactionBoundary(filters.end, wholeDay);
    if (wholeDay) end.setTime(end.getTime() + dayMilliseconds);
    constraints.push(
      where("transactionDate", wholeDay ? "<" : "<=", Timestamp.fromDate(end)),
    );
  }
  return [...constraints, orderBy("transactionDate", "desc")];
}
