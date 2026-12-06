import { collection, getDocs, orderBy, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { cashflowyCommand } from "./command";
import { readCollection, readDocument, userRoot } from "./queries";

export const categoriesService = {
  list: () => readCollection("categories", [orderBy("sortOrder", "asc")]),
  save: async (record) => (await cashflowyCommand("saveCategory", record)).id,
  remove: (id) => cashflowyCommand("deleteCategory", { id }),
};
export const budgetTemplatesService = {
  list: () => readCollection("budgetTemplates", [orderBy("name", "asc")]),
  async system() {
    userRoot();
    const snapshot = await getDocs(
      query(
        collection(db, "apps", "cashflowy", "systemBudgetTemplates"),
        orderBy("name", "asc"),
      ),
    );
    return snapshot.docs.map((item) => ({ ...item.data(), id: item.id }));
  },
  save: async (record) => (await cashflowyCommand("saveTemplate", record)).id,
  remove: (id) => cashflowyCommand("deleteTemplate", { id }),
  copySystem: async (templateId, id) =>
    (
      await cashflowyCommand("copySystemTemplate", {
        templateId,
        ...(id ? { id } : {}),
      })
    ).id,
};
export const notificationsService = {
  list: (filters = {}) =>
    readCollection("notifications", [
      ...(typeof filters.isRead === "boolean"
        ? [where("isRead", "==", filters.isRead)]
        : []),
      orderBy("createdAt", "desc"),
    ]),
  markRead: (id, isRead = true) =>
    cashflowyCommand("markNotificationRead", { id, isRead }),
  remove: (id) => cashflowyCommand("deleteNotification", { id }),
};
export const settingsService = {
  get: () => readDocument("settings", "general"),
  save: (record) => cashflowyCommand("saveSettings", record),
  getBudget: () => readDocument("budgetSettings", "default"),
  saveBudget: (record) => cashflowyCommand("saveBudgetSettings", record),
};
export const monthlySummariesService = {
  list: () =>
    readCollection("monthlySummaries", [orderBy("periodKey", "desc")]),
  get: (periodKey) => readDocument("monthlySummaries", periodKey),
};
