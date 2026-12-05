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

function expectPageBrand() {
  expect(
    screen.getAllByRole("img", { name: "Cashflowy", exact: true }),
  ).toHaveLength(1);
  const homeLinks = screen.getAllByRole("link", {
    name: "Beranda Cashflowy",
    exact: true,
  });
  expect(homeLinks).toHaveLength(1);
  expect(homeLinks[0]).toHaveAttribute("href", "/");
  const notificationLinks = screen.getAllByRole("link", {
    name: "Notifikasi",
    exact: true,
  });
  expect(notificationLinks).toHaveLength(1);
  expect(notificationLinks[0]).toHaveAttribute("href", "/notifications");
  expect(
    screen.queryByRole("complementary", { name: "Mode demo" }),
  ).not.toBeInTheDocument();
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
    ["/notifications", "Notifikasi"],
    ["/transactions", "Semua Transaksi"],
    ["/transactions/new", "Tambah Transaksi"],
    ["/transactions/search", "Cari Transaksi"],
    ["/transactions/filter", "Filter Transaksi"],
    ["/transactions/demo-transfer-cash", "Detail Transaksi"],
    ["/transactions/demo-transfer-cash/edit", "Edit Transaksi"],
    ["/wallets", "Wallet Kamu"],
    ["/wallets/demo-wallet-bank", "Detail Wallet"],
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
    ["/budgets/demo-budget-food/edit", "Edit budget"],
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
    expectPageBrand();
    if (path === "/transactions" || path === "/profile") {
      expect(
        screen.queryByRole("button", { name: "Kembali", exact: true }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("link", { name: "Kembali", exact: true }),
      ).not.toBeInTheDocument();
    }
    if (path === "/transactions") {
      expect(
        screen.getByRole("link", { name: "Cari transaksi", exact: true }),
      ).toHaveAttribute("href", "/transactions/search");
      expect(
        screen.getByRole("link", { name: "Filter transaksi", exact: true }),
      ).toHaveAttribute(
        "href",
        expect.stringMatching(/^\/transactions\/filter(?:\?|$)/),
      );
    }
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
    expectPageBrand();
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

  it("keeps exactly one bottom navigation item current after Profile and nested Reports navigation", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByRole("heading", { name: /Halo, Vincent!/ });
    const expectCurrent = (name) => {
      const navigation = screen.getByRole("navigation", {
        name: "Navigasi utama",
      });
      const current = within(navigation).getAllByRole("link", {
        current: "page",
      });
      expect(current).toHaveLength(1);
      expect(current[0]).toHaveAccessibleName(name);
    };
    expectCurrent("Home");
    await user.click(
      within(
        screen.getByRole("navigation", { name: "Navigasi utama" }),
      ).getByRole("link", { name: "Profile", exact: true }),
    );
    await screen.findByRole("heading", { name: "Profil Saya", level: 1 });
    expectCurrent("Profile");
    await user.click(
      within(
        screen.getByRole("navigation", { name: "Navigasi utama" }),
      ).getByRole("link", { name: "Reports", exact: true }),
    );
    await screen.findByRole("heading", { name: "Laporan keuangan", level: 1 });
    await user.click(screen.getByRole("link", { name: /^Analisis kategori/ }));
    await screen.findByRole("heading", { name: "Laporan kategori", level: 1 });
    expectCurrent("Reports");
  });

  it("opens notifications from the shared header and follows actual budget and goal updates", async () => {
    const user = userEvent.setup();
    renderApp("/profile");
    await screen.findByRole("heading", { name: "Profil Saya", level: 1 });
    await user.click(
      screen.getByRole("link", { name: "Notifikasi", exact: true }),
    );
    await screen.findByRole("heading", { name: "Notifikasi", level: 1 });
    await user.click(
      screen.getByRole("link", {
        name: "Makanan & Minuman mendekati batas",
        exact: true,
      }),
    );
    await screen.findByRole("heading", { name: "Edit budget", level: 1 });
    expect(screen.getByRole("textbox", { name: "Nama budget" })).toHaveValue(
      "Makanan & Minuman",
    );
    expect(
      screen.getByRole("button", { name: "Simpan budget" }),
    ).toBeDisabled();
    await user.click(
      screen.getByRole("link", { name: "Notifikasi", exact: true }),
    );
    await screen.findByRole("heading", { name: "Notifikasi", level: 1 });
    await user.click(
      screen.getByRole("link", {
        name: "Dana Darurat semakin dekat",
        exact: true,
      }),
    );
    await screen.findByRole("heading", { name: "Tujuan Tabungan", level: 1 });
    expect(
      screen.getByRole("progressbar", { name: "Kemajuan Dana Darurat" }),
    ).toHaveAttribute("aria-valuenow", "40");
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
    expect(
      screen.queryByRole("complementary", { name: "Mode demo" }),
    ).not.toBeInTheDocument();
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
      expect(
        screen.queryByRole("complementary", { name: "Mode demo" }),
      ).not.toBeInTheDocument();
      if (path === "/goals") {
        for (const button of screen.getAllByRole("button", {
          name: /^Hapus /,
        })) {
          expect(button).toBeDisabled();
        }
      } else {
        const user = userEvent.setup();
        await user.click(
          screen.getByRole("link", { name: /^Makanan & Minuman/ }),
        );
        await screen.findByRole("heading", { name: "Edit budget", level: 1 });
        expect(
          screen.getByRole("button", { name: "Simpan budget" }),
        ).toBeDisabled();
      }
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
