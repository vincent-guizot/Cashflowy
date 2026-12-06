import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { cashflowyCommand } from "./command";
import { dateForWrite, recordForUI } from "./adapters";
import { userRoot } from "./queries";
export const contributionsService = {
  async list(goalId, options = {}) {
    if (!goalId || goalId.includes("/"))
      throw new Error("ID tujuan tidak valid.");
    const ownerUid = options.expectedUid || auth?.currentUser?.uid;
    const sameSession = () => ownerUid && auth?.currentUser?.uid === ownerUid;
    if (!sameSession())
      throw new Error("Sesi akun berubah. Muat ulang riwayat setoran.");
    const ref = collection(
      db,
      ...userRoot(),
      "savingGoals",
      goalId,
      "goalContributions",
    );
    const snapshot = await getDocs(
      query(ref, orderBy("contributionDate", "desc")),
    );
    if (!sameSession())
      throw new Error("Sesi akun berubah. Muat ulang riwayat setoran.");
    return snapshot.docs.map((item) =>
      recordForUI("contributions", item.data(), item.id),
    );
  },
  save: async (goalId, record, options = {}) =>
    (
      await cashflowyCommand(
        "saveContribution",
        {
          goalId,
          ...(record.id ? { id: record.id } : {}),
          amount: Number(record.amount),
          contributionDate: dateForWrite(record.contributionDate),
          walletId: record.walletId || null,
          notes: record.notes || "",
        },
        options,
      )
    ).id,
  remove: (goalId, id, options = {}) =>
    cashflowyCommand("deleteContribution", { goalId, id }, options),
};
