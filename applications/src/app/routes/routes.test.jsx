import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { Provider } from "react-redux";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { store } from "@/app/store";
import { routes } from "./routes";
import { firebaseReady } from "@/firebase";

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
const routers = [];
function renderApp(path = "/") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  clients.push(client);
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  routers.push(router);
  return {
    router,
    ...render(
      <Provider store={store}>
        <QueryClientProvider client={client}>
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
        </QueryClientProvider>
      </Provider>,
    ),
  };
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
  for (const router of routers.splice(0)) router.dispose();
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
    ["/notifications", "Notifikasi"],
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
    ["/budget", "/budgets", "Budget bulanan"],
    ["/budget/settings", "/budgets/settings", "Pengaturan budget"],
    ["/reports/category", "/reports/categories", "Laporan kategori"],
  ])("redirects %s to %s", async (path, target, heading) => {
    const { router } = renderApp(path);
    expect(
      await screen.findByRole("heading", { name: heading, level: 1 }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(target);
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
    await screen.findByRole("heading", { name: /Halo, teman baru!/ });
    await user.click(
      within(
        screen.getByRole("navigation", { name: "Navigasi utama" }),
      ).getByRole("link", { name: "Activity" }),
    );
    await screen.findByRole("heading", { name: "Semua Transaksi" });
    await user.click(screen.getByRole("link", { name: "Cari transaksi" }));
    await screen.findByRole("heading", { name: "Cari Transaksi" });
    expect(screen.getByText("0 transaksi ditemukan")).toBeInTheDocument();
    await user.type(
      screen.getByRole("textbox", { name: "Cari nama atau catatan transaksi" }),
      "tidak-ada-transaksi",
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
    await screen.findByRole("heading", { name: /Halo, teman baru!/ });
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

  it("opens notifications from the shared header without sample notifications", async () => {
    const user = userEvent.setup();
    renderApp("/profile");
    await screen.findByRole("heading", { name: "Profil Saya", level: 1 });
    await user.click(
      screen.getByRole("link", { name: "Notifikasi", exact: true }),
    );
    await screen.findByRole("heading", { name: "Notifikasi", level: 1 });
    expect(screen.getByText("Belum ada pembaruan")).toBeInTheDocument();
  });

  it("opens the empty Wallet feature and its read-only creation form", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByRole("heading", { name: /Halo, teman baru!/ });
    await user.click(screen.getByRole("link", { name: "Wallet", exact: true }));
    await screen.findByRole("heading", { name: "Wallet Kamu" });
    expect(screen.getByText("Rumah pertama untuk uangmu")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Tambah", exact: true }),
    );
    expect(
      screen.getByRole("heading", { name: "Wallet Baru" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nama wallet")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Jenis wallet"), "ewallet");
    const providers = screen.getByLabelText("Penyedia e-wallet");
    expect(
      Array.from(providers.options)
        .slice(1)
        .map((option) => option.value),
    ).toEqual(["OVO", "GoPay", "DANA", "LinkAja", "ShopeePay"]);
    expect(
      screen.getByRole("button", { name: "Simpan Wallet" }),
    ).toBeDisabled();
  });

  it("shows the empty category distribution without sample data", async () => {
    renderApp("/reports/categories");
    expect(
      await screen.findByText("Belum ada distribusi kategori"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("img", {
        name: "Distribusi pengeluaran per kategori",
      }),
    ).not.toBeInTheDocument();
  });

  it.each([
    ["/budgets", "Budget bulanan"],
    ["/goals", "Tujuan Tabungan"],
  ])("does not invent progress at %s", async (path, heading) => {
    renderApp(path);
    await screen.findByRole("heading", { name: heading, level: 1 });
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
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
