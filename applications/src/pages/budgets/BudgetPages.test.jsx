import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { BudgetFormPage } from "./BudgetPages";

const finance = vi.hoisted(() => ({ current: {} }));
vi.mock("@/hooks/useFinance", () => ({ useFinance: () => finance.current }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/shared", () => ({
  PageHeader: ({ title }) => <h1>{title}</h1>,
  EmptyState: ({ title }) => <p>{title}</p>,
  Field: ({ label, children, error }) => (
    <label>
      {label}
      {children}
      {error && <span role="alert">{error}</span>}
    </label>
  ),
  MonthPicker: () => null,
  StatCard: () => null,
  CategoryIcon: () => null,
  TransactionList: () => null,
}));

beforeEach(() => {
  finance.current = {
    budgets: [],
    transactions: [],
    profile: {},
    canWrite: true,
    isLoading: false,
    saveRecord: vi.fn(),
    removeRecord: vi.fn(),
  };
});
afterEach(cleanup);

describe("validasi budget", () => {
  it("menolak nominal di atas batas penyimpanan dan menerima batas tepatnya", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <BudgetFormPage />
      </MemoryRouter>,
    );
    await user.type(screen.getByLabelText("Nama budget"), "Budget makanan");
    await user.selectOptions(screen.getByLabelText("Kategori"), "food");
    const amount = screen.getByLabelText("Nominal budget (Rp)");
    await user.type(amount, "9000000000001");
    await user.click(screen.getByRole("button", { name: "Simpan budget" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Nominal terlalu besar.",
    );
    expect(finance.current.saveRecord).not.toHaveBeenCalled();

    await user.clear(amount);
    await user.type(amount, "9000000000000");
    await user.click(screen.getByRole("button", { name: "Simpan budget" }));
    expect(finance.current.saveRecord).toHaveBeenCalledWith(
      "budgets",
      expect.objectContaining({ amount: 9_000_000_000_000 }),
    );
  });

  it("mencegah duplikasi kategori pada bulan yang sama", async () => {
    const user = userEvent.setup();
    const month = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
    finance.current.budgets = [
      {
        id: "food-budget",
        name: "Budget makanan",
        categoryId: "food",
        month,
        amount: 100000,
      },
    ];
    render(
      <MemoryRouter>
        <BudgetFormPage />
      </MemoryRouter>,
    );
    await user.type(screen.getByLabelText("Nama budget"), "Makan bersama");
    await user.selectOptions(screen.getByLabelText("Kategori"), "food");
    await user.type(screen.getByLabelText("Nominal budget (Rp)"), "200000");
    await user.click(screen.getByRole("button", { name: "Simpan budget" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Kategori ini sudah memiliki budget pada bulan tersebut.",
    );
    expect(finance.current.saveRecord).not.toHaveBeenCalled();
  });

  it("mencegah penyimpanan ketika Firebase atau akun belum tersedia", () => {
    finance.current.canWrite = false;
    render(
      <MemoryRouter>
        <BudgetFormPage />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("button", { name: "Simpan budget" }),
    ).toBeDisabled();
    expect(finance.current.saveRecord).not.toHaveBeenCalled();
    expect(
      screen.getByText(/Firebase yang sudah dikonfigurasi/),
    ).toBeInTheDocument();
  });
});
