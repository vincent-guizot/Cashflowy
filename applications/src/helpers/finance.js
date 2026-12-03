import { today } from "./format";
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
          [item.name, item.note, item.categoryId].some((v) =>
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
  return filterTransactions(transactions, {
    type: "expense",
    month: budget.month,
    categoryId: budget.categoryId,
  }).reduce((sum, item) => sum + item.amount, 0);
}
