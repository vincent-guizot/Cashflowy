import { orderBy, where } from "firebase/firestore";
import { COLLECTIONS } from "@/constants/collections";
import { filterTransactions } from "@/helpers/finance";
import { dateForWrite, transactionForWrite } from "./adapters";
import { settingsService } from "./catalog.service";
import { cashflowyCommand } from "./command";
import {
  hasTransactionFilter,
  readCollection,
  readDocument,
  transactionConstraints,
  userRoot,
} from "./queries";

function ownerForCollection(name) {
  const owner = userRoot().at(-1);
  if (!COLLECTIONS.includes(name)) throw new Error("Koleksi tidak dikenal.");
  return owner;
}

export async function getRecords(name, filters = {}) {
  ownerForCollection(name);
  if (name === "profile") {
    const [user, settings, budget] = await Promise.all([
      readDocument(),
      settingsService.get(),
      settingsService.getBudget(),
    ]);
    if (!user && !settings && !budget) return [];
    return [
      {
        ...user,
        id: "settings",
        name: user?.fullName || "",
        currency: user?.currency || "IDR",
        notifications: settings?.notificationEnabled ?? true,
        budgetPeriod: budget?.defaultPeriod,
        budgetAlertThreshold: budget?.warningThreshold,
        budgetNotifications: budget?.budgetReminderEnabled,
        budgetMonthlySummary: budget?.monthlySummaryEnabled,
        budgetTolerance: budget?.overBudgetTolerance,
      },
    ];
  }
  if (name === "transactions") {
    const specific = (field) => hasTransactionFilter(filters[field]);
    const otherDimension = [
      "type",
      "categoryId",
      "fromWalletId",
      "toWalletId",
    ].some(specific);
    const plans =
      specific("walletId") && !otherDimension
        ? ["walletId", "fromWalletId", "toWalletId"].map((field) => ({
            ...filters,
            walletId: undefined,
            [field]: filters.walletId,
          }))
        : [filters];
    const pages = await Promise.all(
      plans.map((plan) => readCollection(name, transactionConstraints(plan))),
    );
    const rows = [
      ...new Map(pages.flat().map((item) => [item.id, item])).values(),
    ];
    const { start: _start, end: _end, ...localFilters } = filters;
    for (const field of ["categoryId", "walletId"])
      if (!specific(field)) delete localFilters[field];
    return filterTransactions(rows, localFilters).filter(
      (item) =>
        (!specific("fromWalletId") ||
          item.fromWalletId === filters.fromWalletId) &&
        (!specific("toWalletId") || item.toWalletId === filters.toWalletId),
    );
  }
  if (name === "goals")
    return readCollection(
      "savingGoals",
      [
        ...(filters.status ? [where("status", "==", filters.status)] : []),
        orderBy("createdAt", "desc"),
      ],
      "goals",
    );
  if (
    name === "budgets" &&
    Boolean(filters.periodType) !== Boolean(filters.periodKey)
  )
    throw new Error("Jenis periode dan kunci periode harus dipilih bersama.");
  if (name === "budgets")
    return readCollection(name, [
      ...(filters.periodType
        ? [where("periodType", "==", filters.periodType)]
        : []),
      ...(filters.periodKey
        ? [where("periodKey", "==", filters.periodKey)]
        : []),
      ...(filters.categoryId
        ? [where("categoryId", "==", filters.categoryId)]
        : []),
      orderBy("categoryId", "asc"),
    ]);
  return readCollection(name, [orderBy("createdAt", "desc")]);
}
export async function saveRecord(name, record) {
  const expectedUid = ownerForCollection(name);
  const invokeCommand = (action, payload) =>
    cashflowyCommand(action, payload, { expectedUid });
  const id = record.id ? { id: record.id } : {};
  let result;
  if (name === "transactions")
    result = await invokeCommand(
      "saveTransaction",
      transactionForWrite(record),
    );
  else if (name === "wallets")
    result = await invokeCommand("saveWallet", {
      ...id,
      name: record.name,
      type: record.kind === "ewallet" ? "e_wallet" : record.kind,
      initialBalance: Number(record.openingBalance),
      color: record.color || "#40ace3",
      ...(record.provider !== undefined ? { provider: record.provider } : {}),
      ...(record.isActive !== undefined ? { isActive: record.isActive } : {}),
    });
  else if (name === "budgets")
    result = await invokeCommand("saveBudget", {
      ...id,
      name: record.name,
      categoryId: record.categoryId,
      amount: Number(record.amount),
      periodType: record.periodType || "monthly",
      periodKey: record.periodKey || record.month,
      alertThreshold: Number(record.alertThreshold ?? 80),
      isActive: record.isActive ?? true,
      notifications: record.notifications ?? true,
    });
  else if (name === "goals")
    result = await invokeCommand("saveGoal", {
      ...id,
      name: record.name,
      targetAmount: Number(record.target),
      targetDate: dateForWrite(record.deadline),
      icon: record.emoji || "🎯",
      color: record.color || "#40ace3",
      ...(record.status ? { status: record.status } : {}),
      ...(record.initialContribution !== undefined
        ? { initialContribution: Number(record.initialContribution) }
        : !record.id && Number(record.saved) > 0
          ? { initialContribution: Number(record.saved) }
          : {}),
    });
  else if (name === "profile") {
    const supported = [
      "id",
      "name",
      "currency",
      "notifications",
      "budgetPeriod",
      "budgetAlertThreshold",
      "budgetNotifications",
      "budgetMonthlySummary",
      "budgetTolerance",
    ];
    if (Object.keys(record).some((key) => !supported.includes(key)))
      throw new Error("Preferensi tidak didukung.");
    const operations = [];
    if (record.name !== undefined || record.currency !== undefined)
      operations.push([
        "saveProfile",
        {
          ...(record.name !== undefined ? { fullName: record.name } : {}),
          ...(record.currency !== undefined
            ? { currency: record.currency }
            : {}),
        },
      ]);
    if (record.notifications !== undefined)
      operations.push([
        "saveSettings",
        { notificationEnabled: record.notifications },
      ]);
    const mapping = {
      budgetPeriod: "defaultPeriod",
      budgetAlertThreshold: "warningThreshold",
      budgetNotifications: "budgetReminderEnabled",
      budgetMonthlySummary: "monthlySummaryEnabled",
      budgetTolerance: "overBudgetTolerance",
    };
    const budget = Object.fromEntries(
      Object.entries(mapping)
        .filter(([key]) => record[key] !== undefined)
        .map(([key, target]) => [target, record[key]]),
    );
    if (Object.keys(budget).length)
      operations.push(["saveBudgetSettings", budget]);
    for (const [action, payload] of operations)
      await invokeCommand(action, payload);
    return "settings";
  }
  return result?.id;
}
export async function removeRecord(name, id) {
  const expectedUid = ownerForCollection(name);
  if (!id || typeof id !== "string" || id.includes("/"))
    throw new Error("ID data tidak valid.");
  const action = {
    transactions: "deleteTransaction",
    wallets: "deleteWallet",
    budgets: "deleteBudget",
    goals: "deleteGoal",
  }[name];
  if (!action) throw new Error("Data ini tidak dapat dihapus.");
  return cashflowyCommand(action, { id }, { expectedUid });
}
