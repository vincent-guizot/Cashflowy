import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import userEvent from "@testing-library/user-event";
import { TransactionFormPage } from "./TransactionPages";
import { transactionFormSchema } from "./transactionFormSchema";

const { finance } = vi.hoisted(() => ({
  finance: {
    transactions: [],
    wallets: [],
    budgets: [],
    goals: [],
    profile: {},
    isLoading: false,
    error: null,
    canWrite: false,
    firebaseReady: false,
    saveRecord: vi.fn(),
    removeRecord: vi.fn(),
  },
}));
vi.mock("@/hooks/useFinance", () => ({ useFinance: () => finance }));
afterEach(() => {
  cleanup();
  finance.canWrite = false;
  finance.firebaseReady = false;
  finance.wallets = [];
  vi.clearAllMocks();
});

describe("transaction entry safeguards", () => {
  it("shows why saving is unavailable and disables writes without Firebase configuration", () => {
    render(
      <MemoryRouter initialEntries={["/transactions/new"]}>
        <TransactionFormPage />
      </MemoryRouter>,
    );
    expect(
      screen.getByText(/Konfigurasi Firebase diperlukan/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Simpan Transaksi/ }),
    ).toBeDisabled();
    expect(finance.saveRecord).not.toHaveBeenCalled();
  });

  it("requires an existing wallet even when the user can write", () => {
    finance.canWrite = true;
    finance.firebaseReady = true;
    render(
      <MemoryRouter initialEntries={["/transactions/new"]}>
        <TransactionFormPage />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("link", { name: /Tambahkan wallet terlebih dahulu/ }),
    ).toHaveAttribute("href", "/wallets");
    expect(
      screen.getByRole("button", { name: /Simpan Transaksi/ }),
    ).toBeDisabled();
  });

  it("shows the Wallet category description without filling the transaction note", () => {
    render(
      <MemoryRouter initialEntries={["/transactions/new"]}>
        <TransactionFormPage />
      </MemoryRouter>,
    );
    const category = screen.getByLabelText("Kategori");
    fireEvent.change(category, { target: { value: "wallet" } });
    expect(category).toHaveAccessibleDescription(/OVO, GoPay/);
    expect(screen.getByLabelText("Catatan (opsional)")).toHaveValue("");
  });

  it("rejects a transfer to the same wallet and accepts a distinct destination", () => {
    const transfer = {
      name: "Transfer tabungan",
      type: "transfer",
      amount: "250000",
      date: "2026-12-03",
      time: "09:30",
      categoryId: "",
      walletId: "cash",
      toWalletId: "cash",
      note: "",
    };
    const invalid = transactionFormSchema.safeParse(transfer);
    expect(invalid.success).toBe(false);
    expect(invalid.error.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: ["toWalletId"] }),
      ]),
    );
    const valid = transactionFormSchema.safeParse({
      ...transfer,
      toWalletId: "savings",
    });
    expect(valid.success).toBe(true);
    expect(valid.data.amount).toBe(250000);
  });

  it("rejects zero, negative, fractional and unsafe rupiah amounts", () => {
    const expense = {
      name: "Makan siang",
      type: "expense",
      date: "2026-12-03",
      time: "12:30",
      categoryId: "food",
      walletId: "cash",
      note: "",
    };
    for (const amount of [0, -1, 12.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(
        transactionFormSchema.safeParse({ ...expense, amount }).success,
      ).toBe(false);
    }
  });

  it("preserves the entered calendar date and time when saving an early-morning transaction", async () => {
    finance.canWrite = true;
    finance.firebaseReady = true;
    finance.wallets = [{ id: "cash", name: "Uang tunai" }];
    finance.saveRecord.mockResolvedValue("new-transaction");
    render(
      <MemoryRouter initialEntries={["/transactions/new"]}>
        <TransactionFormPage />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("Nama transaksi"), {
      target: { value: "Sarapan" },
    });
    const user = userEvent.setup();
    await user.click(
      screen.getByRole("button", { name: "Tanggal", exact: true }),
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Tahun kalender" }),
      "2026",
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Bulan kalender" }),
      "11",
    );
    await user.click(
      screen.getByRole("button", { name: "1 Desember 2026", exact: true }),
    );
    fireEvent.change(screen.getByLabelText("Waktu"), {
      target: { value: "00:30" },
    });
    fireEvent.change(screen.getByLabelText("Wallet / metode pembayaran"), {
      target: { value: "cash" },
    });
    fireEvent.change(screen.getByLabelText("Kategori"), {
      target: { value: "food" },
    });
    fireEvent.change(screen.getByLabelText("Jumlah (Rp)"), {
      target: { value: "25000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Simpan Transaksi" }));
    await waitFor(() =>
      expect(finance.saveRecord).toHaveBeenCalledWith(
        "transactions",
        expect.objectContaining({
          date: "2026-12-01T00:30:00",
          amount: 25000,
          walletId: "cash",
        }),
      ),
    );
  });
});
