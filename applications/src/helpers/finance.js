import { today } from "./format";
import { budgetPeriodRange } from "./budget-period";
export function monthKey(value = today()) {
  return value instanceof Date
    ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}`
    : String(value).slice(0, 7);
}
export function getTotals(transactions = []) {
  return transactions.reduce(
    (totals, item) => {
      const amount = Number(item.amount) || 0;
      if (item.type === "income") {
        totals.income += amount;
        totals.net += amount;
      }
      if (item.type === "expense") {
        totals.expense += amount;
        totals.net -= amount;
      }
      if (item.type === "transfer") totals.transfer += amount;
      return totals;
    },
    { income: 0, expense: 0, transfer: 0, net: 0 },
  );
}
export function walletBalance(wallet, transactions = []) {
  if (!wallet) return 0;
  if (Number.isSafeInteger(wallet.currentBalance)) return wallet.currentBalance;
  return transactions.reduce(
    (balance, item) => {
      if (item.walletId === wallet.id)
        return balance + (item.type === "income" ? item.amount : -item.amount);
      if (item.type === "transfer" && item.toWalletId === wallet.id)
        return balance + item.amount;
      return balance;
    },
    Number(wallet.openingBalance) || 0,
  );
}
export function filterTransactions(items = [], filters = {}) {
  return items
    .filter((item) => {
      const {
        type,
        search,
        month,
        categoryId,
        walletId,
        start,
        end,
        min,
        max,
      } = filters;
      return (
        (!type || type === "all" || type === "semua" || item.type === type) &&
        (!search ||
          [item.name, item.note, item.category?.name, item.categoryId].some(
            (v) =>
              String(v || "")
                .toLowerCase()
                .includes(search.toLowerCase()),
          )) &&
        (!month || monthKey(item.date) === month) &&
        (!categoryId ||
          categoryId === "all" ||
          item.categoryId === categoryId) &&
        (!walletId ||
          walletId === "all" ||
          item.walletId === walletId ||
          item.toWalletId === walletId) &&
        (!start || String(item.date).slice(0, 10) >= start) &&
        (!end || String(item.date).slice(0, 10) <= end) &&
        (min === undefined || min === "" || item.amount >= Number(min)) &&
        (max === undefined || max === "" || item.amount <= Number(max))
      );
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}
export function budgetSpent(budget, transactions = []) {
  if (Number.isSafeInteger(budget.spentAmount) && budget.spentAmount >= 0)
    return budget.spentAmount;
  const period = budgetPeriodRange(
    budget.periodType || "monthly",
    budget.periodKey || budget.month,
  );
  if (!period || !budget.categoryId) return 0;
  return transactions
    .filter(
      (item) =>
        item.type === "expense" &&
        item.categoryId === budget.categoryId &&
        item.date?.slice(0, 10) >= period.start &&
        item.date.slice(0, 10) < period.end,
    )
    .reduce((sum, item) => sum + item.amount, 0);
}

export function ledgerFromTransactions(wallets, budgets, transactions) {
  const byMonth = new Map();
  for (const record of transactions) {
    const month = monthKey(record.date);
    if (!byMonth.has(month)) byMonth.set(month, []);
    byMonth.get(month).push(record);
  }
  return {
    wallets: wallets.map((wallet) => ({
      ...wallet,
      currentBalance: walletBalance(
        { id: wallet.id, openingBalance: wallet.openingBalance },
        transactions,
      ),
    })),
    budgets: budgets.map((budget) => ({
      ...budget,
      spentAmount: budgetSpent(
        { ...budget, spentAmount: undefined },
        transactions,
      ),
    })),
    monthlySummaries: [...byMonth]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([periodKey, rows]) => {
        const { income, expense, net } = getTotals(rows);
        return {
          id: periodKey,
          periodKey,
          totalIncome: income,
          totalExpense: expense,
          netCashFlow: net,
          transactionCount: rows.length,
        };
      }),
  };
}
