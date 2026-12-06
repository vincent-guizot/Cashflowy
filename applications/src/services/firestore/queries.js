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
import { auth, db } from "@/lib/firebase";
import { recordForUI, dateForWrite } from "./adapters";
export function userRoot() {
  if (!db || !auth?.currentUser)
    throw new Error("Masuk ke akun terlebih dahulu untuk membaca data.");
  return ["apps", "cashflowy", "users", auth.currentUser.uid];
}
export const userCollection = (name) => collection(db, ...userRoot(), name);
export const userDocument = (...segments) =>
  doc(db, ...userRoot(), ...segments);
export async function readDocument(...segments) {
  const item = await getDoc(userDocument(...segments));
  return item.exists() ? { ...item.data(), id: item.id } : null;
}
export async function readCollection(name, constraints = [], alias = name) {
  const snapshot = await getDocs(query(userCollection(name), ...constraints));
  return snapshot.docs.map((item) => recordForUI(alias, item.data(), item.id));
}
export function transactionConstraints(filters = {}) {
  const result = [];
  const dimensions = [
    "categoryId",
    "fromWalletId",
    "toWalletId",
    "type",
    "walletId",
  ].filter(
    (field) => filters[field] && !["all", "semua"].includes(filters[field]),
  );
  if (dimensions.length)
    result.push(where(dimensions[0], "==", filters[dimensions[0]]));
  if (filters.start)
    result.push(
      where(
        "transactionDate",
        ">=",
        Timestamp.fromDate(
          new Date(
            dateForWrite(
              filters.start.length === 10
                ? filters.start + "T00:00:00"
                : filters.start,
            ),
          ),
        ),
      ),
    );
  if (filters.end) {
    const wholeDay = filters.end.length === 10;
    const end = new Date(
      dateForWrite(wholeDay ? filters.end + "T00:00:00" : filters.end),
    );
    if (wholeDay) end.setTime(end.getTime() + 86400000);
    result.push(
      where("transactionDate", wholeDay ? "<" : "<=", Timestamp.fromDate(end)),
    );
  }
  result.push(orderBy("transactionDate", "desc"));
  return result;
}
