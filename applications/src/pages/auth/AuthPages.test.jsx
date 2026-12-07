import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Routes, Route } from "react-router-dom";
import { LoginPage, SetupPage } from "./AuthPages";

const auth = vi.hoisted(() => ({
  ready: false,
  signIn: vi.fn(),
  signInWithGoogle: vi.fn(),
}));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ ...auth, user: null, loading: false }),
}));
const finance = vi.hoisted(() => ({
  wallets: [],
  canWrite: false,
  saveRecord: vi.fn(),
}));
vi.mock("@/hooks/useFinance", () => ({ useFinance: () => finance }));
vi.mock("@/components/layout/BrandHeader", () => ({
  BrandHeader: ({ action, className }) => (
    <header className={className}>
      <Link to="/" aria-label="Beranda Cashflowy">
        Cashflowy
      </Link>
      {action}
    </header>
  ),
}));
vi.mock("@/constants/assets", () => ({
  ASSETS: { auth: "/illustration.png" },
}));

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={["/login"]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<h1>Dashboard Cashflowy</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  auth.ready = false;
  finance.wallets = [];
  finance.canWrite = false;
  finance.saveRecord.mockReset();
  auth.signIn.mockReset();
  auth.signInWithGoogle.mockReset();
});
afterEach(cleanup);

describe("LoginPage", () => {
  it("keeps Google and shows an unavailable phone sign-in button with its badge", async () => {
    auth.ready = true;
    const user = userEvent.setup();
    renderLogin();

    expect(
      screen.queryByRole("button", { name: "Apple" }),
    ).not.toBeInTheDocument();
    const phone = screen.getByRole("button", { name: "Nomor Telepon" });
    expect(phone).toBeDisabled();
    expect(phone).toHaveAccessibleDescription("Coming Soon");
    expect(screen.getByText("Coming Soon")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Google" }));
    expect(auth.signInWithGoogle).toHaveBeenCalledOnce();
    expect(
      await screen.findByRole("heading", { name: "Dashboard Cashflowy" }),
    ).toBeVisible();
  });

  it("keeps browsing available while account actions are disabled without Firebase", async () => {
    const user = userEvent.setup();
    renderLogin();
    expect(screen.getByRole("button", { name: /^Masuk$/ })).toBeDisabled();
    expect(
      screen.getByRole("link", { name: "menjelajahi aplikasi" }),
    ).toHaveAttribute("href", "/");
    await user.click(screen.getByRole("button", { name: /^Masuk$/ }));
    expect(auth.signIn).not.toHaveBeenCalled();
  });

  it("validates account inputs before calling Firebase", async () => {
    auth.ready = true;
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByLabelText("Email"), "bukan-email");
    await user.click(screen.getByRole("button", { name: /^Masuk$/ }));
    expect(
      await screen.findByText("Masukkan alamat email yang valid."),
    ).toBeVisible();
    expect(screen.getByText("Masukkan password Anda.")).toBeVisible();
    expect(auth.signIn).not.toHaveBeenCalled();
  });

  it("shows a failed sign-in without navigating or reporting success", async () => {
    auth.ready = true;
    auth.signIn.mockRejectedValue(
      new Error("Email atau password belum sesuai."),
    );
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByLabelText("Email"), "teman@example.com");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: /^Masuk$/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email atau password belum sesuai.",
    );
    expect(auth.signIn).toHaveBeenCalledExactlyOnceWith(
      "teman@example.com",
      "password123",
    );
    expect(
      screen.getByRole("heading", { name: "Masuk ke Akunmu" }),
    ).toBeVisible();
  });
});

describe("SetupPage", () => {
  it("keeps a partially saved wallet setup visible and retries with stable IDs", async () => {
    finance.canWrite = true;
    finance.saveRecord
      .mockImplementationOnce(async (_collection, record) => {
        finance.wallets = [record];
        return record.id;
      })
      .mockRejectedValueOnce(
        new Error("Koneksi terputus saat menyimpan wallet kedua."),
      )
      .mockImplementation(async (_collection, record) => record.id);
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/setup"]}>
        <Routes>
          <Route path="/setup" element={<SetupPage />} />
          <Route path="/" element={<h1>Dashboard tersimpan</h1>} />
        </Routes>
      </MemoryRouter>,
    );
    await user.click(screen.getByRole("button", { name: "Tambah Wallet" }));
    await user.type(screen.getAllByLabelText("Nama wallet")[1], "GoPay harian");
    await user.selectOptions(screen.getAllByLabelText("Jenis")[1], "ewallet");
    await user.selectOptions(
      screen.getByLabelText("Penyedia e-wallet"),
      "GoPay",
    );
    await user.click(screen.getByRole("button", { name: "Simpan & Mulai" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("wallet kedua");
    expect(screen.getAllByLabelText("Nama wallet")).toHaveLength(2);
    expect(screen.getByLabelText("Penyedia e-wallet")).toHaveValue("GoPay");
    expect(
      screen.getByRole("button", { name: "Simpan & Mulai" }),
    ).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Simpan & Mulai" }));
    expect(
      await screen.findByRole("heading", { name: "Dashboard tersimpan" }),
    ).toBeInTheDocument();
    expect(finance.saveRecord.mock.calls.map((call) => call[1].id)).toEqual([
      "setup-wallet-0",
      "setup-wallet-1",
      "setup-wallet-0",
      "setup-wallet-1",
    ]);
    expect(finance.saveRecord).toHaveBeenLastCalledWith(
      "wallets",
      expect.objectContaining({ kind: "ewallet", provider: "GoPay" }),
    );
  });
});
