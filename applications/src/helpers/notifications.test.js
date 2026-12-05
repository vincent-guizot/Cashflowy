import { describe, expect, it } from "vitest";
import { deriveNotifications } from "./notifications";

const now = new Date("2026-12-04T12:00:00");
const budget = {
  id: "food",
  name: "Makan bulanan",
  categoryId: "food",
  amount: 100000,
  month: "2026-12",
  alertThreshold: 80,
  notifications: true,
};
const expense = {
  id: "lunch",
  date: "2026-12-02",
  type: "expense",
  amount: 80000,
  categoryId: "food",
};
const goal = { id: "trip", name: "Liburan", saved: 250000, target: 1000000 };

describe("pembaruan notifikasi", () => {
  it("muncul tepat pada ambang budget aktif dan mengabaikan bulan, kategori, serta tipe transaksi lain", () => {
    const updates = deriveNotifications(
      {
        budgets: [budget, { ...budget, id: "last-month", month: "2026-11" }],
        transactions: [
          expense,
          { ...expense, id: "old", date: "2026-11-30", amount: 999000 },
          { ...expense, id: "income", type: "income", amount: 999000 },
          { ...expense, id: "transfer", type: "transfer", amount: 999000 },
          { ...expense, id: "shop", categoryId: "shopping", amount: 999000 },
        ],
      },
      now,
    );
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({
      id: "budget:food",
      tone: "warning",
      title: "Makan bulanan mendekati batas",
      to: "/budgets/food/edit",
    });
    expect(updates[0].description).toContain("80%");
    expect(
      deriveNotifications(
        { budgets: [budget], transactions: [{ ...expense, amount: 79999 }] },
        now,
      ),
    ).toEqual([]);
  });

  it("membedakan pencapaian batas budget dengan penggunaan yang sudah melebihi batas", () => {
    const boundary = deriveNotifications(
      { budgets: [budget], transactions: [{ ...expense, amount: 100000 }] },
      now,
    );
    const exceeded = deriveNotifications(
      { budgets: [budget], transactions: [{ ...expense, amount: 125000 }] },
      now,
    );
    expect(boundary[0]).toMatchObject({
      tone: "danger",
      title: "Batas Makan bulanan tercapai",
    });
    expect(exceeded[0]).toMatchObject({
      tone: "danger",
      title: "Budget Makan bulanan terlewati",
    });
    expect(exceeded[0].description).toContain("125%");
  });

  it("menghormati pengaturan global, pengaturan budget, dan pengingat per budget", () => {
    const data = { budgets: [budget], transactions: [expense], goals: [goal] };
    expect(
      deriveNotifications({ ...data, profile: { notifications: false } }, now),
    ).toEqual([]);
    expect(
      deriveNotifications(
        { ...data, profile: { budgetNotifications: false } },
        now,
      ).map((update) => update.kind),
    ).toEqual(["goal"]);
    expect(
      deriveNotifications(
        { ...data, budgets: [{ ...budget, notifications: false }] },
        now,
      ).map((update) => update.kind),
    ).toEqual(["goal"]);
  });

  it("menampilkan progres dan pencapaian tujuan yang sudah terisi tanpa membuat timestamp atau status belum dibaca", () => {
    const updates = deriveNotifications(
      {
        goals: [
          goal,
          { ...goal, id: "done", name: "Laptop", saved: 1000000 },
          { ...goal, id: "empty", saved: 0 },
          { ...goal, id: "invalid", target: 0 },
        ],
      },
      now,
    );
    expect(updates).toHaveLength(2);
    expect(updates[0]).toMatchObject({
      kind: "goal",
      tone: "info",
      title: "Liburan semakin dekat",
      to: "/goals",
    });
    expect(updates[0].description).toContain("25%");
    expect(updates[1]).toMatchObject({
      tone: "success",
      title: "Target Laptop tercapai",
    });
    expect(updates[0]).not.toHaveProperty("timestamp");
    expect(updates[0]).not.toHaveProperty("unread");
  });
});
