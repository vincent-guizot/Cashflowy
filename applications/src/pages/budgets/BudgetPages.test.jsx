import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import {
  BudgetFormPage,
  BudgetOverviewPage,
  BudgetTemplatesPage,
} from "./BudgetPages";

const finance = vi.hoisted(() => ({ current: {} }));
vi.mock("@/hooks/useFinance", () => ({ useFinance: () => finance.current }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/layout/PageHeader", () => ({
  PageHeader: ({ title }) => <h1>{title}</h1>,
}));
vi.mock("@/components/ui/empty-state", () => ({
  EmptyState: ({ title }) => <p>{title}</p>,
}));
vi.mock("@/components/forms/Field", () => ({
  Field: ({ label, children, error }) => (
    <label>
      {label}
      {children}
      {error && <span role="alert">{error}</span>}
    </label>
  ),
}));
vi.mock("@/components/ui/date-picker", async (importOriginal) => ({
  ...(await importOriginal()),
  MonthPicker: () => null,
}));
vi.mock("@/components/finance/StatCard", () => ({ StatCard: () => null }));
vi.mock("@/components/finance/CategoryIcon", () => ({
  CategoryIcon: () => null,
}));
vi.mock("@/components/finance/TransactionList", () => ({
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
    categories: [{ id: "food", name: "Makanan", type: "expense" }],
    systemTemplates: [],
    budgetTemplates: [],
    copyTemplate: vi.fn(),
  };
});
afterEach(cleanup);

describe("validasi budget", () => {
  it("memisahkan ringkasan periode yang saling mencakup agar pengeluaran tidak dijumlahkan dua kali", async () => {
    const user = userEvent.setup();
    const month = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
    finance.current.budgets = [
      {
        id: "month",
        name: "Makan bulanan",
        categoryId: "food",
        periodType: "monthly",
        periodKey: month,
        amount: 100000,
        spentAmount: 10000,
      },
      {
        id: "year",
        name: "Makan tahunan",
        categoryId: "food",
        periodType: "yearly",
        periodKey: month.slice(0, 4),
        amount: 1200000,
        spentAmount: 90000,
      },
    ];
    render(
      <MemoryRouter>
        <BudgetOverviewPage />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("link", { name: /Makan bulanan/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Makan tahunan/ }),
    ).not.toBeInTheDocument();
    await user.selectOptions(
      screen.getByLabelText("Jenis periode budget"),
      "yearly",
    );
    expect(
      screen.getByRole("link", { name: /Makan tahunan/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Makan bulanan/ }),
    ).not.toBeInTheDocument();
  });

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
      "Kategori ini sudah memiliki budget pada periode tersebut.",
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

  it("menyimpan periode tahunan dan mempertahankan ID budget saat penyimpanan dicoba lagi", async () => {
    const user = userEvent.setup();
    finance.current.saveRecord.mockRejectedValueOnce(
      new Error("Koneksi terputus"),
    );
    render(
      <MemoryRouter>
        <BudgetFormPage />
      </MemoryRouter>,
    );
    await user.type(screen.getByLabelText("Nama budget"), "Makan tahunan");
    await user.selectOptions(screen.getByLabelText("Kategori"), "food");
    await user.type(screen.getByLabelText("Nominal budget (Rp)"), "1200000");
    await user.selectOptions(screen.getByLabelText("Jenis periode"), "yearly");
    await user.clear(screen.getByLabelText("Periode", { exact: true }));
    await user.type(screen.getByLabelText("Periode", { exact: true }), "2027");
    await user.click(screen.getByRole("button", { name: "Simpan budget" }));
    await waitFor(() =>
      expect(finance.current.saveRecord).toHaveBeenCalledTimes(1),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Simpan budget" }),
      ).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: "Simpan budget" }));
    await waitFor(() =>
      expect(finance.current.saveRecord).toHaveBeenCalledTimes(2),
    );
    const first = finance.current.saveRecord.mock.calls[0][1];
    expect(first).toMatchObject({
      periodType: "yearly",
      periodKey: "2027",
      categoryId: "food",
      amount: 1200000,
    });
    expect(first.id).toEqual(expect.any(String));
    expect(finance.current.saveRecord.mock.calls[1][1].id).toBe(first.id);
  });
});

describe("template budget tersimpan", () => {
  it("menyalin template sistem lewat layanan dan menampilkan kegagalan tanpa mengaku berhasil", async () => {
    const user = userEvent.setup();
    finance.current.systemTemplates = [
      {
        id: "personal",
        name: "Personal Budget",
        description: "Kebutuhan harian",
        categories: [{ categoryId: "food", percentage: 100 }],
      },
    ];
    finance.current.copyTemplate.mockRejectedValueOnce(
      new Error("Izin belum tersedia"),
    );
    render(
      <MemoryRouter>
        <BudgetTemplatesPage />
      </MemoryRouter>,
    );
    await user.click(
      screen.getByRole("button", { name: "Salin Personal Budget" }),
    );
    expect(finance.current.copyTemplate).toHaveBeenCalledWith("personal");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Izin belum tersedia",
    );
  });

  it("membuat template pribadi dengan alokasi kategori, bukan saldo keuangan", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <BudgetTemplatesPage />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole("button", { name: "Baru" }));
    const form = screen.getByRole("form", { name: "Editor template budget" });
    await user.type(
      within(form).getByLabelText("Nama template"),
      "Rencana keluarga",
    );
    await user.click(
      within(form).getByRole("button", { name: "Simpan template" }),
    );
    await waitFor(() =>
      expect(finance.current.saveRecord).toHaveBeenCalledWith(
        "budgetTemplates",
        expect.objectContaining({
          name: "Rencana keluarga",
          categories: [{ categoryId: "food", percentage: 100 }],
        }),
      ),
    );
  });

  it("menolak template yang alokasinya tidak tepat 100 persen", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <BudgetTemplatesPage />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole("button", { name: "Baru" }));
    await user.type(screen.getByLabelText("Nama template"), "Rencana makan");
    await user.clear(screen.getByLabelText("Persen 1"));
    await user.type(screen.getByLabelText("Persen 1"), "50");
    await user.click(screen.getByRole("button", { name: "Simpan template" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "total alokasi tepat 100%",
    );
    expect(finance.current.saveRecord).not.toHaveBeenCalled();
  });
});
