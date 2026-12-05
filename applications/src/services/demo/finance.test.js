import { describe, expect, it } from "vitest";
import { format } from "date-fns";
import { recordSchemas } from "@/constants/schemas";
import {
  budgetSpent,
  filterTransactions,
  getTotals,
  walletBalance,
} from "@/helpers/finance";
import { createDemoFinance } from "./finance";

const now = new Date(2026, 11, 4, 9);

describe("demo finance data", () => {
  it("satisfies the same record contracts as saved finance data", () => {
    const data = createDemoFinance(now);
    for (const [name, schema] of Object.entries(recordSchemas)) {
      const records = name === "profile" ? [data.profile] : data[name];
      const ids = new Set();
      for (const { id, ...record } of records) {
        expect(schema.safeParse(record).success, `${name}/${id}`).toBe(true);
        expect(ids.has(id)).toBe(false);
        ids.add(id);
      }
    }
  });

  it("populates each finance section and all current-month transaction types", () => {
    const data = createDemoFinance(now);
    expect(data.wallets.length).toBeGreaterThanOrEqual(2);
    expect(data.goals.length).toBeGreaterThanOrEqual(2);
    expect(
      data.budgets.filter((budget) => budget.month === "2026-12"),
    ).toHaveLength(2);
    expect(
      data.budgets.filter((budget) => budget.month === "2026-11"),
    ).toHaveLength(2);
    for (const type of ["income", "expense", "transfer"]) {
      expect(
        filterTransactions(data.transactions, { month: "2026-12", type })
          .length,
      ).toBeGreaterThanOrEqual(2);
    }
    expect(data.profile.name).toBe("Vincent SG");
  });

  it("links transactions to existing wallets with distinct transfer destinations", () => {
    const data = createDemoFinance(now);
    const wallets = new Set(data.wallets.map((wallet) => wallet.id));
    for (const transaction of data.transactions) {
      expect(wallets.has(transaction.walletId)).toBe(true);
      if (transaction.type === "transfer") {
        expect(wallets.has(transaction.toWalletId)).toBe(true);
        expect(transaction.toWalletId).not.toBe(transaction.walletId);
      }
    }
  });

  it.each([new Date(2027, 0, 1, 0, 1), new Date(2028, 2, 1, 23, 59)])(
    "keeps transaction dates in six real local months without future dates at %s",
    (date) => {
      const data = createDemoFinance(date);
      const today = format(date, "yyyy-MM-dd");
      expect(
        new Set(
          data.transactions.map((transaction) => transaction.date.slice(0, 7)),
        ).size,
      ).toBe(6);
      for (const transaction of data.transactions) {
        expect(transaction.date <= today).toBe(true);
        expect(recordSchemas.transactions.safeParse(transaction).success).toBe(
          true,
        );
      }
      const current = filterTransactions(data.transactions, {
        month: today.slice(0, 7),
      });
      expect(current).toHaveLength(6);
      expect(current.every((transaction) => transaction.date === today)).toBe(
        true,
      );
      if (date.getMonth() === 0) {
        expect(data.budgets.some((budget) => budget.month === "2026-12")).toBe(
          true,
        );
      }
    },
  );

  it("shows both a budget alert and healthy progress with coherent balances", () => {
    const data = createDemoFinance(now);
    const current = data.budgets.filter((budget) => budget.month === "2026-12");
    expect(budgetSpent(current[0], data.transactions)).toBe(420_000);
    expect(
      (budgetSpent(current[0], data.transactions) / current[0].amount) * 100,
    ).toBeGreaterThanOrEqual(current[0].alertThreshold);
    expect(budgetSpent(current[1], data.transactions)).toBe(85_000);
    expect(
      (budgetSpent(current[1], data.transactions) / current[1].amount) * 100,
    ).toBeLessThan(current[1].alertThreshold);
    const balances = data.wallets.map((wallet) =>
      walletBalance(wallet, data.transactions),
    );
    expect(balances.every((balance) => balance > 0)).toBe(true);
    const opening = data.wallets.reduce(
      (total, wallet) => total + wallet.openingBalance,
      0,
    );
    expect(balances.reduce((total, balance) => total + balance, 0)).toBe(
      opening + getTotals(data.transactions).net,
    );
    expect(balances.reduce((total, balance) => total + balance, 0)).toBe(
      1_000_000_000_000,
    );
    for (const goal of data.goals) {
      expect(goal.saved).toBeGreaterThan(0);
      expect(goal.saved).toBeLessThan(goal.target);
      expect(goal.deadline > format(now, "yyyy-MM-dd")).toBe(true);
    }
  });

  it("creates fresh records so one preview cannot mutate another", () => {
    const first = createDemoFinance(now);
    const second = createDemoFinance(now);
    expect(first).toEqual(second);
    first.wallets[0].name = "Changed";
    first.transactions.pop();
    first.profile.name = "Changed";
    expect(second.wallets[0].name).toBe("Rekening Utama");
    expect(second.transactions).toHaveLength(26);
    expect(second.profile.name).toBe("Vincent SG");
  });
});
