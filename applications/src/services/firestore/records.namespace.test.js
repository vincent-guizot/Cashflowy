import { beforeEach, describe, expect, it, vi } from "vitest";
import { getRecords, removeRecord, saveRecord } from "./records";
const firebase = vi.hoisted(() => ({
  db: {},
  auth: { currentUser: { uid: "alice" } },
}));
const command = vi.hoisted(() => vi.fn());
const sdk = vi.hoisted(() => ({
  collection: vi.fn((_database, ...segments) => ({ path: segments.join("/") })),
  doc: vi.fn((_database, ...segments) => ({
    id: segments.at(-1),
    path: segments.join("/"),
  })),
  query: vi.fn((ref, ...constraints) => ({ ...ref, constraints })),
  orderBy: vi.fn((field, direction) => ({ orderBy: field, direction })),
  where: vi.fn((field, operator, value) => ({ field, operator, value })),
  Timestamp: { fromDate: vi.fn((date) => ({ date })) },
  getDocs: vi.fn(),
  getDoc: vi.fn(),
  setDoc: vi.fn(),
  deleteDoc: vi.fn(),
}));
vi.mock("@/firebase", () => firebase);
vi.mock("firebase/firestore", () => sdk);
vi.mock("./command", () => ({ cashflowyCommand: command }));
const snapshot = (id, data) => ({ id, data: () => data });
beforeEach(() => {
  vi.clearAllMocks();
  firebase.auth.currentUser = { uid: "alice" };
  sdk.getDocs.mockResolvedValue({ docs: [] });
  sdk.getDoc.mockResolvedValue({ exists: () => false });
  command.mockResolvedValue({ id: "saved-id" });
});
describe("Cashflowy V1 namespace and trusted commands", () => {
  it("reads only the signed-in namespace and merges canonical profile/preferences", async () => {
    await getRecords("transactions");
    expect(sdk.getDocs).toHaveBeenCalledWith(
      expect.objectContaining({
        path: "apps/cashflowy/users/alice/transactions",
      }),
    );
    firebase.auth.currentUser = { uid: "bob" };
    sdk.getDoc.mockImplementation(async (ref) => {
      const data = ref.path.endsWith("settings/general")
        ? { notificationEnabled: false }
        : ref.path.endsWith("budgetSettings/default")
          ? { warningThreshold: 75, budgetReminderEnabled: false }
          : { fullName: "Bob", currency: "IDR" };
      return { id: ref.id, exists: () => true, data: () => data };
    });
    expect(await getRecords("profile")).toEqual([
      expect.objectContaining({
        id: "settings",
        name: "Bob",
        notifications: false,
        budgetAlertThreshold: 75,
        budgetNotifications: false,
      }),
    ]);
    expect(sdk.getDoc.mock.calls.map(([ref]) => ref.path)).toEqual([
      "apps/cashflowy/users/bob",
      "apps/cashflowy/users/bob/settings/general",
      "apps/cashflowy/users/bob/budgetSettings/default",
    ]);
  });
  it("sends financial writes to the callable and cannot write cached balances directly", async () => {
    await saveRecord("wallets", {
      id: "cash",
      name: "Tunai",
      kind: "ewallet",
      provider: "GoPay",
      openingBalance: 0,
      currentBalance: 999999,
    });
    expect(command).toHaveBeenCalledWith(
      "saveWallet",
      expect.objectContaining({
        id: "cash",
        type: "e_wallet",
        provider: "GoPay",
        initialBalance: 0,
      }),
      { expectedUid: "alice" },
    );
    expect(command.mock.calls[0][1]).not.toHaveProperty("currentBalance");
    await removeRecord("goals", "goal-1");
    expect(command).toHaveBeenLastCalledWith(
      "deleteGoal",
      { id: "goal-1" },
      { expectedUid: "alice" },
    );
    expect(sdk.setDoc).not.toHaveBeenCalled();
    expect(sdk.deleteDoc).not.toHaveBeenCalled();
  });
  it("maps transfers and stable new goal IDs without losing initial contribution history", async () => {
    await saveRecord("transactions", {
      id: "transfer",
      name: "Pindah",
      type: "transfer",
      amount: 100,
      walletId: "bank",
      toWalletId: "cash",
      categoryId: "transfer",
      date: "2026-12-05T00:15",
      note: "",
    });
    expect(command).toHaveBeenLastCalledWith(
      "saveTransaction",
      expect.objectContaining({
        walletId: null,
        fromWalletId: "bank",
        toWalletId: "cash",
        categoryId: null,
        transactionDate: "2026-12-04T17:15:00.000Z",
      }),
      { expectedUid: "alice" },
    );
    await saveRecord("goals", {
      id: "stable-new-goal",
      name: "Liburan",
      target: 1000,
      saved: 100,
      initialContribution: 100,
      emoji: "🎯",
    });
    expect(command).toHaveBeenLastCalledWith(
      "saveGoal",
      expect.objectContaining({
        id: "stable-new-goal",
        initialContribution: 100,
      }),
      { expectedUid: "alice" },
    );
    await saveRecord("goals", {
      id: "existing-goal",
      name: "Liburan",
      target: 2000,
      saved: 999999,
      emoji: "🎯",
    });
    expect(command.mock.calls.at(-1)[1]).not.toHaveProperty("currentAmount");
    expect(command.mock.calls.at(-1)[1]).not.toHaveProperty(
      "initialContribution",
    );
  });
  it("keeps income, outgoing and incoming transfers when filtering one wallet", async () => {
    const shared = {
      transactionDate: "2026-12-05T00:00:00Z",
      amount: 100,
      notes: "",
    };
    sdk.getDocs.mockImplementation(async (ref) => {
      const field = ref.constraints.find((item) => item.field)?.field;
      const rows =
        field === "walletId"
          ? [
              snapshot("income", {
                ...shared,
                type: "income",
                title: "Gaji",
                walletId: "cash",
                categoryId: "salary",
              }),
            ]
          : field === "fromWalletId"
            ? [
                snapshot("out", {
                  ...shared,
                  type: "transfer",
                  title: "Keluar",
                  fromWalletId: "cash",
                  toWalletId: "bank",
                }),
              ]
            : [
                snapshot("in", {
                  ...shared,
                  type: "transfer",
                  title: "Masuk",
                  fromWalletId: "bank",
                  toWalletId: "cash",
                }),
              ];
      return { docs: rows };
    });
    expect(
      (await getRecords("transactions", { walletId: "cash", type: "all" }))
        .map((item) => item.id)
        .sort(),
    ).toEqual(["in", "income", "out"]);
    expect(sdk.getDocs).toHaveBeenCalledTimes(3);
  });
  it("normalizes all filters, applies combined dimensions, and validates period pairs", async () => {
    await getRecords("transactions", {
      type: "all",
      categoryId: "semua",
      walletId: "all",
    });
    expect(sdk.where).not.toHaveBeenCalled();
    sdk.getDocs.mockResolvedValue({
      docs: [
        snapshot("owned", {
          type: "expense",
          title: "Makan",
          amount: 50,
          walletId: "cash",
          categoryId: "food",
          transactionDate: "2026-12-05T00:00:00Z",
        }),
        snapshot("other-wallet", {
          type: "expense",
          title: "Makan",
          amount: 50,
          walletId: "bank",
          categoryId: "food",
          transactionDate: "2026-12-05T00:00:00Z",
        }),
      ],
    });
    expect(
      (
        await getRecords("transactions", {
          type: "expense",
          categoryId: "food",
          walletId: "cash",
        })
      ).map((item) => item.id),
    ).toEqual(["owned"]);
    await expect(
      getRecords("budgets", { periodType: "monthly" }),
    ).rejects.toThrow("bersama");
  });
  it("pins one owner across the profile and preference commands when the SDK session changes between them", async () => {
    command.mockImplementation(async (_action, _payload, options) => {
      if (options.expectedUid !== firebase.auth.currentUser.uid)
        throw new Error("Sesi akun berubah");
      firebase.auth.currentUser = { uid: "bob" };
      return { id: "profile" };
    });
    await expect(
      saveRecord("profile", { name: "Alice", notifications: false }),
    ).rejects.toThrow("Sesi akun berubah");
    expect(
      command.mock.calls.map(([, , options]) => options.expectedUid),
    ).toEqual(["alice", "alice"]);
  });

  it("rejects unknown collections, unsupported preferences, and missing sessions before writing", async () => {
    await expect(getRecords("mouthjournal")).rejects.toThrow(
      "Koleksi tidak dikenal",
    );
    await expect(
      saveRecord("profile", { name: "Alice", arbitrary: true }),
    ).rejects.toThrow("Preferensi tidak didukung");
    expect(command).not.toHaveBeenCalled();
    firebase.auth.currentUser = null;
    await expect(getRecords("wallets")).rejects.toThrow("Masuk");
    await expect(saveRecord("wallets", { name: "Tunai" })).rejects.toThrow(
      "Masuk",
    );
    expect(sdk.collection).not.toHaveBeenCalled();
  });
});
