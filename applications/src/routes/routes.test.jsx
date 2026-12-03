import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { Provider } from "react-redux";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { store } from "@/store";
import { AppRoutes } from "./index";
import { firebaseReady } from "@/lib/firebase";

vi.hoisted(() => {
  for (const key of [
    "VITE_FIREBASE_API_KEY",
    "VITE_FIREBASE_AUTH_DOMAIN",
    "VITE_FIREBASE_PROJECT_ID",
    "VITE_FIREBASE_STORAGE_BUCKET",
    "VITE_FIREBASE_MESSAGING_SENDER_ID",
    "VITE_FIREBASE_APP_ID",
  ]) {
    vi.stubEnv(key, "");
  }
});

vi.stubGlobal(
  "ResizeObserver",
  class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const clients = [];
function renderApp(path = "/") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  clients.push(client);
  return render(
    <Provider store={store}>
      <QueryClientProvider client={client}>
        <AuthProvider>
          <MemoryRouter initialEntries={[path]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    </Provider>,
  );
}

afterEach(() => {
  cleanup();
  for (const client of clients.splice(0)) client.clear();
});
afterAll(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("real route integration without Firebase configuration", () => {
  it("does not connect to an unconfigured Firebase project", () => {
    expect(firebaseReady).toBe(false);
  });

  it.each([
    ["/", /Halo, teman baru!/],
    ["/splash", /Uangmu, ceritamu/],
    ["/onboarding/1", "Kelola Keuangan Lebih Mudah"],
    ["/onboarding/2", "Pantau Setiap Pengeluaran"],
    ["/onboarding/3", "Capai Tujuan Finansialmu"],
    ["/login", "Masuk ke Akunmu"],
    ["/register", "Buat Akun Baru"],
    ["/forgot-password", "Lupa Password?"],
    ["/setup", "Atur Setup Awal"],
    ["/profile", "Profil Saya"],
    ["/transactions", "Semua Transaksi"],
    ["/transactions/new", "Tambah Transaksi"],
    ["/transactions/search", "Cari Transaksi"],
    ["/transactions/filter", "Filter Transaksi"],
    ["/wallets", "Wallet Kamu"],
    ["/goals", "Tujuan Tabungan"],
    ["/reports", "Laporan keuangan"],
    ["/reports/income", "Laporan pemasukan"],
    ["/reports/expense", "Laporan pengeluaran"],
    ["/reports/cash-flow", "Laporan arus kas"],
    ["/reports/comparison", "Perbandingan bulanan"],
    ["/reports/categories", "Laporan kategori"],
    ["/reports/custom", "Laporan kustom"],
    ["/budgets", "Budget bulanan"],
    ["/budgets/new", "Tambah budget"],
    ["/budgets/alerts", "Peringatan budget"],
    ["/budgets/history", "Riwayat budget"],
    ["/budgets/calendar", "Kalender budget"],
    ["/budgets/settings", "Pengaturan budget"],
    ["/budgets/templates", "Template budget"],
    ["/recent-transactions", "Transaksi terbaru"],
    ["/financial-summary", "Ringkasan keuangan"],
    ["/cash-flow", "Laporan arus kas"],
  ])("loads %s inside the mobile shell", async (path, heading) => {
    renderApp(path);
    const main = await screen.findByRole(
      "main",
      { name: "Aplikasi Cashflowy" },
      { timeout: 10_000 },
    );
    expect(
      await within(main).findByRole("heading", { name: heading, level: 1 }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Menyiapkan Cashflowy…")).not.toBeInTheDocument();
  });

  it.each([
    ["/transactions/missing", "Transaksi tidak ditemukan"],
    ["/transactions/missing/edit", "Transaksi tidak ditemukan"],
    ["/wallets/missing", "Wallet tidak ditemukan"],
    ["/budgets/missing/edit", "Budget tidak ditemukan"],
    ["/unknown-page", "Halaman tidak ditemukan"],
  ])("shows a real missing-record state at %s", async (path, heading) => {
    renderApp(path);
    expect(
      await screen.findByRole("heading", { name: heading }),
    ).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
  });

  it("navigates from Home through Activity to search and transaction entry", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByRole("heading", { name: /Halo, teman baru!/ });
    await user.click(
      within(
        screen.getByRole("navigation", { name: "Navigasi utama" }),
      ).getByRole("link", { name: "Activity" }),
    );
    await screen.findByRole("heading", { name: "Semua Transaksi" });
    await user.click(screen.getByRole("link", { name: "Cari transaksi" }));
    await screen.findByRole("heading", { name: "Cari Transaksi" });
    await user.type(
      screen.getByRole("textbox", { name: "Cari nama atau catatan transaksi" }),
      "makan",
    );
    expect(screen.getByText("0 transaksi ditemukan")).toBeInTheDocument();
    await user.click(
      within(
        screen.getByRole("navigation", { name: "Navigasi utama" }),
      ).getByRole("link", { name: "Tambah transaksi" }),
    );
    await screen.findByRole("heading", { name: "Tambah Transaksi" });
    expect(
      screen.getByRole("button", { name: "Simpan Transaksi" }),
    ).toBeDisabled();
  });

  it("opens the Wallet feature and its actual empty-state form", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByRole("heading", { name: /Halo, teman baru!/ });
    await user.click(screen.getByRole("link", { name: "Wallet", exact: true }));
    await screen.findByRole("heading", { name: "Wallet Kamu" });
    await user.click(screen.getByRole("button", { name: "Tambah Wallet" }));
    expect(
      screen.getByRole("heading", { name: "Wallet Baru" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nama wallet")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Simpan Wallet" }),
    ).toBeDisabled();
  });

  it("follows all onboarding steps to the real registration form", async () => {
    const user = userEvent.setup();
    renderApp("/splash");
    await user.click(
      await screen.findByRole("link", { name: "Mulai Sekarang" }),
    );
    await screen.findByRole("heading", { name: "Kelola Keuangan Lebih Mudah" });
    await user.click(screen.getByRole("link", { name: "Selanjutnya" }));
    await screen.findByRole("heading", { name: "Pantau Setiap Pengeluaran" });
    await user.click(screen.getByRole("link", { name: "Selanjutnya" }));
    await screen.findByRole("heading", { name: "Capai Tujuan Finansialmu" });
    await user.click(screen.getByRole("link", { name: "Mulai Sekarang" }));
    await screen.findByRole("heading", { name: "Buat Akun Baru" });
    expect(screen.getByLabelText("Nama lengkap")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });
});
