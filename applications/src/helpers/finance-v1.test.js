import { describe, expect, it } from "vitest";
import { budgetSpent, walletBalance } from "./finance";
const records = [
  {
    type: "expense",
    categoryId: "food",
    amount: 100,
    date: "2026-12-01T12:00",
  },
  {
    type: "expense",
    categoryId: "food",
    amount: 200,
    date: "2026-12-06T12:00",
  },
  {
    type: "expense",
    categoryId: "food",
    amount: 400,
    date: "2026-12-07T12:00",
  },
  {
    type: "expense",
    categoryId: "food",
    amount: 800,
    date: "2027-01-01T12:00",
  },
  { type: "income", categoryId: "food", amount: 9999, date: "2026-12-06" },
  {
    type: "expense",
    categoryId: "other-expense",
    amount: 9999,
    date: "2026-12-06",
  },
];
describe("server-managed finance values", () => {
  it("uses authoritative server caches even when only part of the ledger is loaded", () => {
    expect(
      budgetSpent(
        {
          categoryId: "food",
          periodType: "monthly",
          periodKey: "2026-12",
          spentAmount: 1750,
        },
        records.slice(0, 1),
      ),
    ).toBe(1750);
    expect(budgetSpent({ categoryId: "food", spentAmount: 0 }, records)).toBe(
      0,
    );
    expect(
      walletBalance(
        { id: "cash", openingBalance: 100, currentBalance: -200 },
        [],
      ),
    ).toBe(-200);
  });
  it.each([
    ["daily", "2026-12-06", 200],
    ["weekly", "2026-W49", 300],
    ["monthly", "2026-12", 700],
    ["yearly", "2026", 700],
  ])(
    "calculates demo %s budgets using period boundaries",
    (periodType, periodKey, expected) => {
      expect(
        budgetSpent({ categoryId: "food", periodType, periodKey }, records),
      ).toBe(expected);
    },
  );
  it("does not treat malformed or absent periods as all-time expense budgets", () => {
    expect(
      budgetSpent(
        { categoryId: "food", periodType: "weekly", periodKey: "2025-W53" },
        records,
      ),
    ).toBe(0);
    expect(budgetSpent({ categoryId: "food" }, records)).toBe(0);
  });
});
