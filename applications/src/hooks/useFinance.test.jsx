import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext } from "@/lib/auth-context";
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
vi.mock("@/lib/firebase", () => firebase);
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

describe("batas data contoh dan data akun", () => {
  it.each([false, true])(
    "menampilkan data contoh tanpa pembacaan Firebase ketika belum login (ready=%s)",
    (ready) => {
      authState.ready = ready;
      const { result } = renderFinance();
      expect(result.current.isDemo).toBe(true);
      expect(result.current.canWrite).toBe(false);
      for (const name of ["transactions", "wallets", "budgets", "goals"])
        expect(result.current[name].length).toBeGreaterThanOrEqual(2);
      expect(result.current.profile.name).toBe("Vincent SG");
      expect(result.current.isLoading).toBe(false);
      for (const service of Object.values(services))
        expect(service.list).not.toHaveBeenCalled();
    },
  );

  it("menunggu pemulihan sesi tanpa memperlihatkan data contoh", () => {
    authState = { user: null, ready: true, loading: true };
    const { result, rerender } = renderFinance();
    expect(result.current.isDemo).toBe(false);
    expect(result.current.transactions).toEqual([]);
    authState = { ...authState, loading: false };
    rerender();
    expect(result.current.isDemo).toBe(true);
  });

  it("menolak tulis dan hapus demo sebelum memanggil service", async () => {
    const { result } = renderFinance();
    await act(async () => {
      await expect(
        result.current.saveRecord("wallets", { name: "Contoh" }),
      ).rejects.toThrow("Masuk");
      await expect(
        result.current.removeRecord("wallets", "demo-wallet"),
      ).rejects.toThrow("Masuk");
    });
    expect(services.wallets.save).not.toHaveBeenCalled();
    expect(services.wallets.remove).not.toHaveBeenCalled();
    expect(result.current.wallets.length).toBeGreaterThanOrEqual(2);
  });

  it("mempertahankan akun kosong sebagai kosong", async () => {
    authState = { user: { uid: "user-empty" }, ready: true, loading: false };
    const { result } = renderFinance();
    await waitFor(() => expect(services.profile.list).toHaveBeenCalledOnce());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isDemo).toBe(false);
    expect(result.current.canWrite).toBe(true);
    for (const name of ["transactions", "wallets", "budgets", "goals"])
      expect(result.current[name]).toEqual([]);
    expect(result.current.profile).toEqual({});
  });

  it("memunculkan kesalahan akun tanpa menggantinya dengan demo", async () => {
    const failure = new Error("Koneksi gagal");
    services.transactions.list.mockRejectedValue(failure);
    authState = { user: { uid: "user-error" }, ready: true, loading: false };
    const { result } = renderFinance();
    await waitFor(() => expect(result.current.error).toBe(failure), {
      timeout: 3000,
    });
    expect(result.current.isDemo).toBe(false);
    expect(result.current.transactions).toEqual([]);
  });

  it("mengganti demo dengan data pemilik akun lalu mengembalikan demo saat keluar", async () => {
    const accountRows = [{ id: "owned", name: "Catatan akun", amount: 10000 }];
    services.transactions.list.mockResolvedValue(accountRows);
    const { result, rerender } = renderFinance();
    expect(result.current.isDemo).toBe(true);
    authState = { user: { uid: "owner" }, ready: true, loading: false };
    rerender();
    await waitFor(() =>
      expect(result.current.transactions).toEqual(accountRows),
    );
    expect(result.current.isDemo).toBe(false);
    await act(async () => {
      await result.current.saveRecord("wallets", { name: "Wallet akun" });
    });
    expect(services.wallets.save).toHaveBeenCalledWith({ name: "Wallet akun" });
    authState = { user: null, ready: true, loading: false };
    rerender();
    expect(result.current.isDemo).toBe(true);
    expect(result.current.transactions).not.toContainEqual(accountRows[0]);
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
    expect(result.current.isDemo).toBe(false);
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
      client.getQueryData(["finance", "old-owner", "transactions"]),
    ).toBeUndefined();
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
