import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext } from "@/contexts/auth-context";
import { useFinance } from "./useFinance";

const services = vi.hoisted(() =>
  Object.fromEntries(
    [
      "transactions",
      "wallets",
      "budgets",
      "goals",
      "profile",
      "categories",
      "budgetTemplates",
      "systemTemplates",
      "notifications",
      "monthlySummaries",
    ].map((name) => [name, { list: vi.fn(), save: vi.fn(), remove: vi.fn() }]),
  ),
);
const command = vi.hoisted(() => vi.fn());
const firebase = vi.hoisted(() => ({ auth: { currentUser: null } }));
vi.mock("@/firebase", () => firebase);
vi.mock("@/services/firestore/command", () => ({ cashflowyCommand: command }));
vi.mock("@/services/firestore/catalog.service", () => ({
  categoriesService: services.categories,
  budgetTemplatesService: {
    ...services.budgetTemplates,
    system: services.systemTemplates.list,
  },
  notificationsService: services.notifications,
  monthlySummariesService: services.monthlySummaries,
}));
vi.mock("@/services/firestore/transactions.service", () => ({
  transactionsService: services.transactions,
}));
vi.mock("@/services/firestore/wallets.service", () => ({
  walletsService: services.wallets,
}));
vi.mock("@/services/firestore/budgets.service", () => ({
  budgetsService: services.budgets,
}));
vi.mock("@/services/firestore/goals.service", () => ({
  goalsService: services.goals,
}));
vi.mock("@/services/firestore/profile.service", () => ({
  profileService: services.profile,
}));

let authState;
const clients = [];
function renderFinance() {
  firebase.auth.currentUser = authState.user;
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  clients.push(client);
  const result = renderHook(() => useFinance(), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>
        <AuthContext.Provider value={authState}>
          {children}
        </AuthContext.Provider>
      </QueryClientProvider>
    ),
  });
  return {
    ...result,
    client,
    rerender: (...args) => {
      firebase.auth.currentUser = authState.user;
      return result.rerender(...args);
    },
  };
}

beforeEach(() => {
  command.mockReset().mockResolvedValue({ id: "initialized" });
  authState = { user: null, ready: false, loading: false };
  firebase.auth.currentUser = null;
  for (const service of Object.values(services)) {
    service.list.mockReset().mockResolvedValue([]);
    service.save.mockReset().mockResolvedValue("saved-id");
    service.remove.mockReset().mockResolvedValue(undefined);
  }
});
afterEach(() => {
  cleanup();
  for (const client of clients.splice(0)) client.clear();
});

describe("isolasi data akun", () => {
  it.each([false, true])(
    "menampilkan keadaan kosong tanpa pembacaan Firebase ketika belum login (ready=%s)",
    (ready) => {
      authState.ready = ready;
      const { result } = renderFinance();
      expect(result.current.canWrite).toBe(false);
      for (const name of [
        "transactions",
        "wallets",
        "budgets",
        "goals",
        "categories",
        "systemTemplates",
        "notifications",
      ])
        expect(result.current[name]).toEqual([]);
      expect(result.current.profile).toEqual({});
      expect(result.current.isLoading).toBe(false);
      for (const service of Object.values(services))
        expect(service.list).not.toHaveBeenCalled();
    },
  );

  it("menunggu pemulihan sesi dengan keadaan kosong", () => {
    authState = { user: null, ready: true, loading: true };
    const { result, rerender } = renderFinance();
    expect(result.current.transactions).toEqual([]);
    authState = { ...authState, loading: false };
    rerender();
    expect(result.current.transactions).toEqual([]);
  });

  it("menolak tulis dan hapus tanpa login sebelum memanggil service", async () => {
    const { result } = renderFinance();
    await act(async () => {
      await expect(
        result.current.saveRecord("wallets", { name: "Contoh" }),
      ).rejects.toThrow("Masuk");
      await expect(
        result.current.removeRecord("wallets", "wallet-id"),
      ).rejects.toThrow("Masuk");
    });
    expect(services.wallets.save).not.toHaveBeenCalled();
    expect(services.wallets.remove).not.toHaveBeenCalled();
    expect(result.current.wallets).toEqual([]);
  });

  it("mempertahankan akun kosong sebagai kosong", async () => {
    authState = { user: { uid: "user-empty" }, ready: true, loading: false };
    const { result } = renderFinance();
    await waitFor(() => expect(services.profile.list).toHaveBeenCalledOnce());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.canWrite).toBe(true);
    for (const name of ["transactions", "wallets", "budgets", "goals"])
      expect(result.current[name]).toEqual([]);
    expect(result.current.profile).toEqual({});
  });

  it("mengaktifkan transaksi langsung dan menghitung ulang saldo serta budget dari catatan", async () => {
    command.mockResolvedValue({ directTransactions: true });
    authState = { user: { uid: "direct-owner" }, ready: true, loading: false };
    services.wallets.list.mockResolvedValue([
      { id: "bank", openingBalance: 5000000, currentBalance: 5000000 },
      { id: "cash", openingBalance: 200000, currentBalance: 200000 },
    ]);
    services.transactions.list.mockResolvedValue([
      {
        id: "income",
        type: "income",
        amount: 1000000,
        walletId: "bank",
        date: "2026-12-05",
      },
      {
        id: "expense",
        type: "expense",
        amount: 250000,
        walletId: "bank",
        categoryId: "food",
        date: "2026-12-06",
      },
      {
        id: "transfer",
        type: "transfer",
        amount: 300000,
        walletId: "bank",
        toWalletId: "cash",
        date: "2026-12-06",
      },
    ]);
    services.budgets.list.mockResolvedValue([
      {
        id: "food-dec",
        categoryId: "food",
        periodType: "monthly",
        periodKey: "2026-12",
        spentAmount: 0,
      },
    ]);

    const { result } = renderFinance();
    await waitFor(() =>
      expect(
        result.current.wallets.map((wallet) => wallet.currentBalance),
      ).toEqual([5450000, 500000]),
    );
    expect(result.current.canRead).toBe(true);
    expect(result.current.canWriteTransactions).toBe(true);
    expect(result.current.canWrite).toBe(false);
    expect(result.current.budgets[0].spentAmount).toBe(250000);
    expect(result.current.monthlySummaries).toEqual([
      {
        id: "2026-12",
        periodKey: "2026-12",
        totalIncome: 1000000,
        totalExpense: 250000,
        netCashFlow: 750000,
        transactionCount: 3,
      },
    ]);
    expect(services.monthlySummaries.list).not.toHaveBeenCalled();

    await act(async () => {
      await expect(
        result.current.saveRecord("transactions", { id: "expense" }),
      ).resolves.toBe("saved-id");
      await expect(
        result.current.saveRecord("wallets", { id: "bank" }),
      ).rejects.toThrow("tersedia untuk transaksi");
    });
    expect(services.transactions.save).toHaveBeenCalledWith({ id: "expense" });
    expect(services.wallets.save).not.toHaveBeenCalled();
  });

  it("memunculkan kesalahan akun tanpa membuat transaksi pengganti", async () => {
    const failure = new Error("Koneksi gagal");
    services.transactions.list.mockRejectedValue(failure);
    authState = { user: { uid: "user-error" }, ready: true, loading: false };
    const { result } = renderFinance();
    await waitFor(() => expect(result.current.error).toBe(failure), {
      timeout: 3000,
    });
    expect(result.current.transactions).toEqual([]);
  });

  it("memuat transaksi milik akun dan mengosongkan tampilan saat keluar", async () => {
    const accountRows = [{ id: "owned", name: "Catatan akun", amount: 10000 }];
    services.transactions.list.mockResolvedValue(accountRows);
    const { result, rerender } = renderFinance();
    authState = { user: { uid: "owner" }, ready: true, loading: false };
    rerender();
    await waitFor(() =>
      expect(result.current.transactions).toEqual(accountRows),
    );
    await act(async () => {
      await result.current.saveRecord("wallets", { name: "Wallet akun" });
    });
    expect(services.wallets.save).toHaveBeenCalledWith({ name: "Wallet akun" });
    authState = { user: null, ready: true, loading: false };
    rerender();
    expect(result.current.transactions).toEqual([]);
    expect(result.current.canWrite).toBe(false);
  });

  it("mengisolasi cache antar pengguna", async () => {
    services.transactions.list.mockResolvedValueOnce([{ id: "account-a" }]);
    authState = { user: { uid: "account-a" }, ready: true, loading: false };
    const { result, rerender } = renderFinance();
    await waitFor(() =>
      expect(result.current.transactions).toEqual([{ id: "account-a" }]),
    );
    services.transactions.list.mockResolvedValueOnce([{ id: "account-b" }]);
    authState = { user: { uid: "account-b" }, ready: true, loading: false };
    rerender();
    expect(result.current.transactions).not.toContainEqual({ id: "account-a" });
    await waitFor(() =>
      expect(result.current.transactions).toEqual([{ id: "account-b" }]),
    );
  });

  it("menolak pembacaan dan penulisan ketika inisialisasi berizin gagal", async () => {
    const failure = new Error("Izin Cashflowy belum tersedia");
    command.mockRejectedValue(failure);
    authState = { user: { uid: "unapproved" }, ready: true, loading: false };
    const { result } = renderFinance();
    await waitFor(() => expect(result.current.error).toBe(failure));
    expect(result.current.canWrite).toBe(false);
    expect(result.current.transactions).toEqual([]);
    expect(result.current.profile).toEqual({});
    for (const service of Object.values(services))
      expect(service.list).not.toHaveBeenCalled();
    await act(async () => {
      await expect(
        result.current.saveRecord("wallets", { name: "Tunai" }),
      ).rejects.toThrow("Masuk");
    });
    expect(services.wallets.save).not.toHaveBeenCalled();
  });

  it("tetap membaca data Firestore untuk akun berizin saat backend tulis tidak tersedia", async () => {
    const failure = Object.assign(new Error("Backend lokal tidak tersedia"), {
      code: "functions/unavailable",
    });
    const getIdTokenResult = vi.fn().mockResolvedValue({
      claims: { privatestackApps: { cashflowy: true } },
    });
    command.mockRejectedValue(failure);
    authState = {
      user: { uid: "owner", getIdTokenResult },
      ready: true,
      loading: false,
    };
    services.transactions.list.mockResolvedValue([
      { id: "stored-transaction" },
    ]);
    services.wallets.list.mockResolvedValue([{ id: "stored-wallet" }]);
    const { result } = renderFinance();

    await waitFor(
      () =>
        expect(result.current.transactions).toEqual([
          { id: "stored-transaction" },
        ]),
      {
        timeout: 3500,
      },
    );
    expect(result.current.wallets).toEqual([{ id: "stored-wallet" }]);
    expect(result.current.error).toBeFalsy();
    expect(result.current.writeError).toBe(failure);
    expect(result.current.canWrite).toBe(false);
    await act(async () => {
      await expect(
        result.current.saveRecord("wallets", { name: "Tunai" }),
      ).rejects.toBe(failure);
    });
    expect(services.wallets.save).not.toHaveBeenCalled();

    command.mockResolvedValue({ id: "initialized" });
    await act(() => result.current.refresh());
    await waitFor(() => expect(result.current.canWrite).toBe(true));
    expect(result.current.writeError).toBeFalsy();
  });

  it("tidak membaca data saat backend mati dan token akun tidak memberi izin Cashflowy", async () => {
    command.mockRejectedValue(
      Object.assign(new Error("Backend lokal tidak tersedia"), {
        code: "functions/deadline-exceeded",
      }),
    );
    const getIdTokenResult = vi.fn().mockResolvedValue({
      claims: { privatestackApps: { mouthjournal: true } },
    });
    authState = {
      user: { uid: "unapproved", getIdTokenResult },
      ready: true,
      loading: false,
    };
    const { result } = renderFinance();

    await waitFor(
      () => expect(result.current.error?.code).toBe("permission-denied"),
      {
        timeout: 3500,
      },
    );
    expect(getIdTokenResult).toHaveBeenCalledOnce();
    expect(result.current.canWrite).toBe(false);
    expect(result.current.transactions).toEqual([]);
    expect(services.transactions.list).not.toHaveBeenCalled();
  });

  it("memeriksa ulang izin saat token berubah dan menyembunyikan cache sebelum disetujui", async () => {
    authState = {
      user: { uid: "same-user" },
      ready: true,
      loading: false,
      sessionVersion: 1,
    };
    services.transactions.list.mockResolvedValue([{ id: "private-data" }]);
    const { result, rerender } = renderFinance();
    await waitFor(() =>
      expect(result.current.transactions).toEqual([{ id: "private-data" }]),
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const failure = new Error("Izin dicabut");
    command.mockRejectedValue(failure);
    authState = { ...authState, sessionVersion: 2 };
    rerender();
    expect(result.current.canWrite).toBe(false);
    expect(result.current.transactions).toEqual([]);
    await waitFor(() => expect(result.current.error).toBe(failure));
    expect(services.transactions.list).toHaveBeenCalledOnce();
  });

  it("memperbarui token dan memulihkan inisialisasi setelah akses diberikan administrator", async () => {
    const getIdToken = vi.fn().mockResolvedValue("local-test-token");
    authState = {
      user: { uid: "awaiting-access", getIdToken },
      ready: true,
      loading: false,
    };
    command.mockRejectedValueOnce(new Error("Izin belum diberikan"));
    const { result } = renderFinance();
    await waitFor(() => expect(result.current.canWrite).toBe(false));
    await waitFor(() =>
      expect(result.current.error?.message).toBe("Izin belum diberikan"),
    );
    command.mockResolvedValue({ id: "initialized" });
    await act(async () => {
      await result.current.refresh();
    });
    await waitFor(() => expect(result.current.canWrite).toBe(true));
    expect(getIdToken).toHaveBeenCalledWith(true);
    expect(services.wallets.list).toHaveBeenCalled();
  });

  it("tidak menyimpan hasil kueri ke cache pemilik lama ketika sesi SDK berganti di tengah pembacaan", async () => {
    let resolve;
    services.transactions.list.mockReturnValue(
      new Promise((done) => {
        resolve = done;
      }),
    );
    authState = { user: { uid: "old-owner" }, ready: true, loading: false };
    const { result, client } = renderFinance();
    await waitFor(() =>
      expect(services.transactions.list).toHaveBeenCalledOnce(),
    );
    firebase.auth.currentUser = { uid: "new-owner" };
    resolve([{ id: "private-result" }]);
    await waitFor(() =>
      expect(result.current.error?.message).toContain("Sesi akun berubah"),
    );
    expect(
      client.getQueriesData({
        queryKey: ["finance", "old-owner", "transactions"],
      }),
    ).toEqual([[expect.any(Array), undefined]]);
    expect(result.current.transactions).toEqual([]);
    expect(result.current.canWrite).toBe(false);
  });

  it("menolak mutasi milik render lama sebelum mencapai service akun baru", async () => {
    authState = { user: { uid: "old-owner" }, ready: true, loading: false };
    const { result } = renderFinance();
    await waitFor(() => expect(result.current.canWrite).toBe(true));
    firebase.auth.currentUser = { uid: "new-owner" };
    await act(async () => {
      await expect(
        result.current.saveRecord("wallets", { name: "Draft lama" }),
      ).rejects.toThrow("Sesi akun berubah");
    });
    expect(services.wallets.save).not.toHaveBeenCalled();
  });
});
