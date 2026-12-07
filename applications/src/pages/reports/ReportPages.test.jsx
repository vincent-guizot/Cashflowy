import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { CategoryReportPage, CustomReportPage } from "./ReportPages";

const finance = vi.hoisted(() => ({ current: {} }));
vi.mock("@/hooks/useFinance", () => ({ useFinance: () => finance.current }));
vi.mock("@/components/layout/PageHeader", () => ({
  PageHeader: ({ title }) => <h1>{title}</h1>,
}));
vi.mock("@/components/ui/empty-state", () => ({
  EmptyState: ({ title }) => <p>{title}</p>,
}));
vi.mock("@/components/forms/Field", () => ({
  Field: ({ label, children }) => (
    <label>
      {label}
      {children}
    </label>
  ),
}));
vi.mock("@/components/ui/date-picker", async (importOriginal) => ({
  ...(await importOriginal()),
  MonthPicker: ({ value, onChange }) => (
    <input
      aria-label="Periode laporan"
      type="month"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  ),
}));
vi.mock("@/components/finance/StatCard", () => ({
  StatCard: ({ label, value }) => (
    <div>
      {label}: {value}
    </div>
  ),
}));
vi.mock("@/components/finance/CategoryIcon", () => ({
  CategoryIcon: () => null,
}));
vi.mock("@/components/finance/TransactionList", () => ({
  TransactionList: ({ transactions }) => (
    <ul>
      {transactions.map((row) => (
        <li key={row.id}>{row.name}</li>
      ))}
    </ul>
  ),
}));

beforeEach(() => {
  finance.current = { transactions: [], wallets: [], categories: [] };
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("rapor berdasarkan transaksi nyata", () => {
  it("membatasi laporan kategori ke pengeluaran pada bulan terpilih", () => {
    finance.current.transactions = [
      {
        id: "income",
        type: "income",
        amount: 500000,
        date: "2020-01-31",
        categoryId: "salary",
      },
      {
        id: "expense",
        type: "expense",
        amount: 30000,
        date: "2020-01-31",
        categoryId: "food",
      },
      {
        id: "transfer",
        type: "transfer",
        amount: 750000,
        date: "2020-01-31",
        categoryId: "transfer",
      },
    ];
    render(
      <MemoryRouter>
        <CategoryReportPage />
      </MemoryRouter>,
    );
    expect(screen.getByText("Total pengeluaran: Rp 0")).toBeInTheDocument();
    expect(
      screen.getByText("Belum ada distribusi kategori"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Unduh laporan" }),
    ).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Periode laporan"), {
      target: { value: "2020-01" },
    });
    expect(
      screen.getByText("Total pengeluaran: Rp 30.000"),
    ).toBeInTheDocument();
  });

  it("mengekspor hasil filter saja dan menetralkan formula dari nama transaksi", async () => {
    const user = userEvent.setup();
    finance.current.categories = [{ id: "food", name: "Makan Kantor" }];
    finance.current.transactions = [
      {
        id: "one",
        name: '=HYPERLINK("bad")',
        type: "expense",
        amount: 42000,
        date: "2024-01-10",
        categoryId: "food",
        note: "Makan",
      },
      {
        id: "two",
        name: "Di luar periode",
        type: "expense",
        amount: 9000,
        date: "2023-12-31",
        categoryId: "food",
      },
    ];
    const create = vi.fn(() => "blob:report");
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: create,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(
      <MemoryRouter>
        <CustomReportPage />
      </MemoryRouter>,
    );
    await user.selectOptions(screen.getByLabelText("Kategori"), "Makan Kantor");
    await user.click(
      screen.getByRole("button", { name: "Dari tanggal", exact: true }),
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Tahun kalender" }),
      "2024",
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Bulan kalender" }),
      "0",
    );
    await user.click(
      screen.getByRole("button", { name: "1 Januari 2024", exact: true }),
    );
    await user.click(
      screen.getByRole("button", { name: "Sampai tanggal", exact: true }),
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Tahun kalender" }),
      "2024",
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Bulan kalender" }),
      "0",
    );
    await user.click(
      screen.getByRole("button", { name: "31 Januari 2024", exact: true }),
    );
    await user.click(screen.getByRole("button", { name: "Tampilkan laporan" }));
    await user.click(screen.getByRole("button", { name: "Unduh laporan" }));
    expect(
      screen.getByRole("button", { name: "Unduh PDF" }),
    ).toHaveAccessibleDescription(/dibaca, dibagikan, atau dicetak/);
    expect(
      screen.getByRole("button", { name: "Unduh Excel" }),
    ).toHaveAccessibleDescription(/mengedit dan menghitung/);
    await user.click(screen.getByRole("button", { name: "Unduh CSV" }));
    expect(create).toHaveBeenCalledTimes(1);
    const csv = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsText(create.mock.calls[0][0]);
    });
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).toContain("42000");
    expect(csv).not.toContain("Di luar periode");
  });
});
