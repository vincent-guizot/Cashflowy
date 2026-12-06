import { describe, expect, it } from "vitest";
import { dateForWrite, localDateTime, recordForUI } from "./adapters";

describe("canonical Firestore adapters", () => {
  it("preserves Jakarta calendar dates across the UTC date and month boundary", () => {
    const timestamp = { toDate: () => new Date("2026-11-30T17:15:00Z") };
    expect(localDateTime(timestamp)).toBe("2026-12-01T00:15:00");
    expect(
      recordForUI(
        "transactions",
        {
          title: "Catatan",
          transactionDate: timestamp,
          type: "expense",
          walletId: "cash",
          notes: "Makan",
        },
        "t",
      ).date,
    ).toBe("2026-12-01T00:15:00");
    expect(dateForWrite("2026-12-01T00:15")).toBe("2026-11-30T17:15:00.000Z");
  });
  it("rejects calendar normalization and invalid date input instead of shifting user data", () => {
    for (const date of [
      "2026-02-30",
      "2026-02-30T12:00",
      "not-a-date",
      "2026-13-01",
    ])
      expect(() => dateForWrite(date)).toThrow("Tanggal tidak valid");
    expect(dateForWrite("2028-02-29")).toBe("2028-02-29T05:00:00.000Z");
  });
  it("keeps server balances and contribution totals while exposing legacy UI aliases", () => {
    expect(
      recordForUI(
        "wallets",
        { initialBalance: 100, currentBalance: 125, type: "e_wallet" },
        "w",
      ),
    ).toMatchObject({
      openingBalance: 100,
      currentBalance: 125,
      kind: "ewallet",
    });
    expect(
      recordForUI(
        "goals",
        {
          targetAmount: 1000,
          currentAmount: 300,
          icon: "🎯",
          targetDate: null,
        },
        "g",
      ),
    ).toMatchObject({ target: 1000, saved: 300, deadline: "" });
  });
});
