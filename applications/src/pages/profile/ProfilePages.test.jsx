import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ProfilePage } from "./ProfilePages";

const mocks = vi.hoisted(() => ({
  auth: {},
  finance: {},
  saveRecord: vi.fn(),
  signOut: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => mocks.auth }));
vi.mock("@/hooks/useFinance", () => ({ useFinance: () => mocks.finance }));
vi.mock("sonner", () => ({
  toast: { success: mocks.success, error: mocks.error },
}));

function renderProfile() {
  return render(
    <MemoryRouter initialEntries={["/profile"]}>
      <Routes>
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/login" element={<h1>Halaman masuk</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

function signedIn() {
  mocks.auth.user = {
    uid: "vincent",
    displayName: "Nama akun",
    email: "vincent@example.com",
  };
  mocks.auth.ready = true;
  mocks.finance.canWrite = true;
  mocks.finance.isDemo = false;
}

beforeEach(() => {
  mocks.saveRecord.mockReset().mockResolvedValue("settings");
  mocks.signOut.mockReset().mockResolvedValue(undefined);
  mocks.success.mockReset();
  mocks.error.mockReset();
  mocks.auth = { user: null, ready: false, signOut: mocks.signOut };
  mocks.finance = {
    profile: { name: "Vincent SG", notifications: true },
    wallets: [{ id: "wallet-a" }, { id: "wallet-b" }],
    transactions: [{ id: "transaction-a" }, { id: "transaction-b" }],
    canWrite: false,
    isDemo: true,
    saveRecord: mocks.saveRecord,
  };
});

describe("halaman profil", () => {
  it("keeps the demo identity and navigation clear without editable account actions", () => {
    renderProfile();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(
      screen.getByRole("heading", { name: "Profil Saya", level: 1 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Vincent SG", level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByText("Mode demo")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Masuk atau Daftar" }),
    ).toHaveAttribute("href", "/login");
    for (const [name, href] of [
      [/Wallet Saya/, "/wallets"],
      [/Tujuan Tabungan/, "/goals"],
      [/Pengaturan Budget/, "/budgets/settings"],
      [/Kenali Cashflowy/, "/onboarding/1"],
      [/2 Transaksi/, "/transactions"],
    ]) {
      expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    }
    expect(
      screen.queryByRole("textbox", { name: "Nama panggilan" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Simpan Preferensi" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Keluar dari Akun" }),
    ).not.toBeInTheDocument();
  });

  it("validates the signed-in name and associates its error with the field", async () => {
    signedIn();
    const user = userEvent.setup();
    renderProfile();
    const input = screen.getByRole("textbox", { name: "Nama panggilan" });
    expect(input).toHaveValue("Vincent SG");
    expect(
      screen.getByRole("checkbox", { name: "Preferensi pengingat" }),
    ).toBeChecked();
    expect(screen.getByText("vincent@example.com")).toBeInTheDocument();
    await user.clear(input);
    await user.type(input, "V");
    await user.click(screen.getByRole("button", { name: "Simpan Preferensi" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Nama minimal 2 karakter.",
    );
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Nama minimal 2 karakter.");
    expect(mocks.saveRecord).not.toHaveBeenCalled();
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it("saves the trimmed name and notification preference under the account settings record", async () => {
    signedIn();
    const user = userEvent.setup();
    renderProfile();
    const input = screen.getByRole("textbox", { name: "Nama panggilan" });
    await user.clear(input);
    await user.type(input, "  Vincent Baru  ");
    await user.click(
      screen.getByRole("checkbox", { name: "Preferensi pengingat" }),
    );
    await user.click(screen.getByRole("button", { name: "Simpan Preferensi" }));
    await waitFor(() =>
      expect(mocks.saveRecord).toHaveBeenCalledExactlyOnceWith("profile", {
        id: "settings",
        name: "Vincent Baru",
        notifications: false,
        currency: "IDR",
      }),
    );
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith(
      "Preferensi profil berhasil disimpan.",
    );
    expect(mocks.error).not.toHaveBeenCalled();
  });

  it("keeps entered preferences available for retry after a failed save", async () => {
    signedIn();
    mocks.saveRecord.mockRejectedValueOnce(new Error("Koneksi terputus."));
    const user = userEvent.setup();
    renderProfile();
    const input = screen.getByRole("textbox", { name: "Nama panggilan" });
    await user.clear(input);
    await user.type(input, "Vincent Baru");
    await user.click(screen.getByRole("button", { name: "Simpan Preferensi" }));
    await waitFor(() =>
      expect(mocks.error).toHaveBeenCalledExactlyOnceWith("Koneksi terputus."),
    );
    expect(mocks.success).not.toHaveBeenCalled();
    expect(input).toHaveValue("Vincent Baru");
    const retry = screen.getByRole("button", { name: "Simpan Preferensi" });
    await waitFor(() => expect(retry).toBeEnabled());
    await user.click(retry);
    await waitFor(() => expect(mocks.success).toHaveBeenCalledOnce());
    expect(mocks.saveRecord).toHaveBeenCalledTimes(2);
  });

  it("returns to the login page after a successful sign-out", async () => {
    signedIn();
    const user = userEvent.setup();
    renderProfile();
    await user.click(screen.getByRole("button", { name: "Keluar dari Akun" }));
    expect(
      await screen.findByRole("heading", { name: "Halaman masuk" }),
    ).toBeInTheDocument();
    expect(mocks.signOut).toHaveBeenCalledOnce();
    expect(mocks.error).not.toHaveBeenCalled();
  });

  it("stays on the profile and permits another sign-out attempt when sign-out fails", async () => {
    signedIn();
    mocks.signOut.mockRejectedValueOnce(new Error("Belum dapat keluar."));
    const user = userEvent.setup();
    renderProfile();
    await user.click(screen.getByRole("button", { name: "Keluar dari Akun" }));
    await waitFor(() =>
      expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
        "Belum dapat keluar.",
      ),
    );
    expect(
      screen.getByRole("heading", { name: "Profil Saya", level: 1 }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Halaman masuk" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Keluar dari Akun" }),
    ).toBeEnabled();
  });
});
