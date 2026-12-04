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
    ["/", /Halo, Vincent!/],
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
    await screen.findByRole("heading", { name: /Halo, Vincent!/ });
    await user.click(
      within(
        screen.getByRole("navigation", { name: "Navigasi utama" }),
      ).getByRole("link", { name: "Activity" }),
    );
    await screen.findByRole("heading", { name: "Semua Transaksi" });
    await user.click(screen.getByRole("link", { name: "Cari transaksi" }));
    await screen.findByRole("heading", { name: "Cari Transaksi" });
    expect(screen.queryByText("0 transaksi ditemukan")).not.toBeInTheDocument();
    await user.type(
      screen.getByRole("textbox", { name: "Cari nama atau catatan transaksi" }),
      "tidak-ada-demo-xyz",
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

  it("opens the populated Wallet feature and its read-only creation form", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByRole("heading", { name: /Halo, Vincent!/ });
    await user.click(screen.getByRole("link", { name: "Wallet", exact: true }));
    await screen.findByRole("heading", { name: "Wallet Kamu" });
    expect(
      screen.queryByText("Rumah pertama untuk uangmu"),
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Tambah", exact: true }),
    );
    expect(
      screen.getByRole("heading", { name: "Wallet Baru" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nama wallet")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Simpan Wallet" }),
    ).toBeDisabled();
  });

  it("opens a demo transfer with its source and destination wallets", async () => {
    const user = userEvent.setup();
    renderApp("/transactions");
    await user.click(
      await screen.findByRole("link", { name: /Isi uang tunai/ }),
    );
    await screen.findByRole("heading", { name: "Detail Transaksi", level: 1 });
    expect(
      screen.getByRole("heading", { name: "Isi uang tunai", level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByText("Rekening Utama")).toBeInTheDocument();
    expect(screen.getByText("Dompet Tunai")).toBeInTheDocument();
    expect(screen.getByText("Wallet tujuan")).toBeInTheDocument();
    expect(screen.getByText(/Mode demo/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Hapus", exact: true }),
    ).toBeDisabled();
    await user.click(screen.getByRole("link", { name: "Edit Transaksi" }));
    await screen.findByRole("heading", { name: "Edit Transaksi", level: 1 });
    expect(
      screen.getByRole("button", { name: "Simpan Perubahan" }),
    ).toBeDisabled();
  });

  it("opens a demo wallet and its current-month transaction history", async () => {
    const user = userEvent.setup();
    renderApp("/wallets");
    await user.click(
      await screen.findByRole("link", { name: /Rekening Utama/ }),
    );
    await screen.findByRole("heading", { name: "Detail Wallet", level: 1 });
    expect(
      screen.getByRole("heading", { name: "Rekening Utama", level: 2 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Gaji bulanan/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hapus Wallet" })).toBeDisabled();
    expect(
      screen.queryByText("Belum ada aktivitas wallet bulan ini"),
    ).not.toBeInTheDocument();
  });

  it("shows a populated category report with an available export", async () => {
    renderApp("/reports/categories");
    expect(
      await screen.findByRole("img", {
        name: "Distribusi pengeluaran per kategori",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Makanan & Minuman")).toBeInTheDocument();
    expect(screen.getByText("Transportasi")).toBeInTheDocument();
    expect(
      screen.queryByText("Belum ada distribusi kategori"),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ekspor CSV" })).toBeEnabled();
  });

  it.each([
    ["/budgets", "Budget bulanan"],
    ["/goals", "Tujuan Tabungan"],
  ])(
    "shows at least two meaningful progress examples at %s",
    async (path, heading) => {
      renderApp(path);
      await screen.findByRole("heading", { name: heading, level: 1 });
      const progress = screen.getAllByRole("progressbar");
      expect(progress.length).toBeGreaterThanOrEqual(2);
      for (const bar of progress) {
        const value = Number(bar.getAttribute("aria-valuenow"));
        expect(value).toBeGreaterThan(0);
        expect(value).toBeLessThanOrEqual(100);
      }
      expect(screen.getByText(/Mode demo/i)).toBeInTheDocument();
    },
  );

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
