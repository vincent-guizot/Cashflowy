import { getTotals, monthKey } from "@/helpers/finance";
import { getRecords } from "./records";
export const reportsService = {
  async summary(filters = {}) {
    const transactions = await getRecords("transactions", filters);
    return {
      ...getTotals(transactions),
      transactionCount: transactions.length,
    };
  },
  async monthlyComparison() {
    const groups = new Map();
    for (const record of await getRecords("transactions")) {
      const month = monthKey(record.date);
      if (!groups.has(month)) groups.set(month, []);
      groups.get(month).push(record);
    }
    return [...groups]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([periodKey, records]) => ({
        periodKey,
        ...getTotals(records),
        transactionCount: records.length,
      }));
  },
  async categories(filters = {}) {
    const groups = new Map();
    for (const record of await getRecords("transactions", filters)) {
      if (record.type === "transfer") continue;
      const key = record.categoryId;
      groups.set(key, (groups.get(key) || 0) + record.amount);
    }
    return [...groups].map(([categoryId, amount]) => ({ categoryId, amount }));
  },
};
