import { createElement, useId, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  Table2,
  SlidersHorizontal,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { DatePicker, MonthPicker } from "@/components/ui/date-picker";
import { Card, CardContent } from "@/components/ui/card";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ContentSection } from "@/components/layout/ContentSection";
import { CategoryIcon } from "@/components/finance/CategoryIcon";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/forms/Field";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/finance/StatCard";
import { TransactionList } from "@/components/finance/TransactionList";
import { ASSETS } from "@/constants/assets";
import { CATEGORIES } from "@/constants/categories";
import { formatMoney } from "@/helpers/format";
import { getTotals, monthKey } from "@/helpers/finance";
import { useFinance } from "@/hooks/useFinance";
import { toast } from "sonner";
import {
  exportReportCsv,
  exportReportExcel,
  exportReportPdf,
} from "@/helpers/exportReport";

const COLORS = [
  "#FF913D",
  "#60B6DE",
  "#F8C851",
  "#A88CE3",
  "#72C69D",
  "#F48C9C",
];
const monthLabel = (month) =>
  new Intl.DateTimeFormat("id-ID", { month: "short", year: "numeric" }).format(
    new Date(`${month}-01T12:00:00`),
  );
const compact = (value) =>
  new Intl.NumberFormat("id-ID", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
const inMonth = (rows, month) =>
  rows.filter((row) => row.date?.slice(0, 7) === month);

function sixMonths(month, transactions) {
  const date = new Date(`${month}-01T12:00:00`);
  return Array.from({ length: 6 }, (_, index) => {
    const current = new Date(
      date.getFullYear(),
      date.getMonth() - 5 + index,
      1,
      12,
    );
    const key = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}`;
    const totals = getTotals(inMonth(transactions, key));
    return {
      month: key,
      label: new Intl.DateTimeFormat("id-ID", { month: "short" }).format(
        current,
      ),
      ...totals,
    };
  });
}

function categoriesOf(transactions, type = "expense") {
  const grouped = new Map();
  transactions
    .filter((row) => row.type === type)
    .forEach((row) => {
      const category =
        row.category || CATEGORIES.find((item) => item.id === row.categoryId);
      const id = category?.id || "other";
      const existing = grouped.get(id) || {
        id,
        name: category?.name || "Lainnya",
        value: 0,
      };
      grouped.set(id, {
        ...existing,
        value: existing.value + Number(row.amount || 0),
      });
    });
  return [...grouped.values()].sort((a, b) => b.value - a.value);
}

function Summary({ transactions }) {
  const totals = getTotals(transactions);
  return (
    <div className="grid grid-cols-3 gap-2">
      <StatCard
        label="Pemasukan"
        value={formatMoney(totals.income)}
        tone="green"
      />
      <StatCard
        label="Pengeluaran"
        value={formatMoney(totals.expense)}
        tone="red"
      />
      <StatCard
        label="Arus kas bersih"
        value={formatMoney(totals.net)}
        tone="blue"
      />
    </div>
  );
}

const downloadFormats = [
  {
    label: "PDF",
    detail: "Untuk dibaca, dibagikan, atau dicetak.",
    icon: FileText,
    download: exportReportPdf,
  },
  {
    label: "Excel",
    detail: "Untuk mengedit dan menghitung data di spreadsheet.",
    icon: FileSpreadsheet,
    download: exportReportExcel,
  },
  {
    label: "CSV",
    detail: "Untuk mengimpor data ke aplikasi lain.",
    icon: Table2,
    download: exportReportCsv,
  },
];

function ExportButton({ rows, name, title = "Laporan keuangan" }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const headingId = useId();
  const handleExport = async (download) => {
    if (!rows.length || busy) return;
    setOpen(false);
    setBusy(true);
    try {
      await download(rows, name, title);
    } catch (error) {
      toast.error(`Ekspor gagal: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="w-full justify-center rounded-sm min-[420px]:w-auto"
          disabled={!rows.length || busy}
          aria-busy={busy}
        >
          <Download className="size-4" aria-hidden="true" />
          {busy ? "Menyiapkan…" : "Unduh laporan"}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-labelledby={headingId}
        className="space-y-2 overflow-y-auto rounded-xl bg-white p-3"
      >
        <div className="px-1 pt-1">
          <p id={headingId} className="text-sm font-bold">
            Pilih format unduhan
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Berisi transaksi sesuai periode dan filter aktif.
          </p>
        </div>
        {downloadFormats.map(({ label, detail, icon: Icon, download }) => (
          <Button
            key={label}
            type="button"
            variant="ghost"
            aria-label={`Unduh ${label}`}
            aria-describedby={`${headingId}-${label}`}
            className="h-auto min-h-12 w-full justify-start gap-3 rounded-lg px-3 py-2 text-left whitespace-normal"
            onClick={() => handleExport(download)}
          >
            <Icon className="size-5 text-primary" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block font-semibold">{label}</span>
              <span
                id={`${headingId}-${label}`}
                className="block text-xs text-muted-foreground"
              >
                {detail}
              </span>
            </span>
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

function TrendChart({ transactions, month, type = "both", line = false }) {
  if (!transactions.length)
    return (
      <EmptyState
        title="Grafikmu dimulai di sini"
        description="Catat transaksi untuk melihat perjalanan keuanganmu."
      />
    );
  const Chart = line ? LineChart : BarChart;
  const Series = line ? Line : Bar;
  return (
    <Card>
      <CardContent className="px-3 pt-5">
        <div
          className="h-52 w-full"
          role="img"
          aria-label={`Tren ${type === "income" ? "pemasukan" : type === "expense" ? "pengeluaran" : "arus kas"} selama enam bulan hingga ${monthLabel(month)}`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <Chart
              data={sixMonths(month, transactions)}
              margin={{ left: -17, right: 8, top: 10 }}
            >
              <CartesianGrid
                strokeDasharray="4 4"
                vertical={false}
                stroke="#eee8df"
              />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
              />
              <YAxis
                tickFormatter={compact}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10 }}
              />
              <Tooltip
                formatter={(value) => formatMoney(value)}
                contentStyle={{ borderRadius: 14, border: "1px solid #f0e8df" }}
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
              {type !== "expense" && (
                <Series
                  dataKey="income"
                  name="Pemasukan"
                  fill="#79CE92"
                  stroke="#41A96A"
                  radius={[5, 5, 0, 0]}
                />
              )}
              {type !== "income" && (
                <Series
                  dataKey="expense"
                  name="Pengeluaran"
                  fill="#FF9186"
                  stroke="#EF766C"
                  radius={[5, 5, 0, 0]}
                />
              )}
              {line && (
                <Line
                  dataKey="net"
                  name="Arus kas bersih"
                  stroke="#4DAADB"
                  strokeWidth={2}
                />
              )}
            </Chart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

function CategoryBreakdown({ rows, type = "expense" }) {
  const categories = categoriesOf(rows, type);
  const total = categories.reduce((sum, item) => sum + item.value, 0);
  if (!total)
    return (
      <EmptyState
        title="Belum ada distribusi kategori"
        description="Laporan kategori akan muncul setelah kamu mencatat transaksi."
      />
    );
  return (
    <Card>
      <CardContent className="space-y-4 pt-4">
        <div
          className="relative h-44"
          role="img"
          aria-label={`Distribusi ${type === "income" ? "pemasukan" : "pengeluaran"} per kategori`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={categories}
                dataKey="value"
                nameKey="name"
                innerRadius={49}
                outerRadius={73}
                paddingAngle={3}
              >
                {categories.map((item, index) => (
                  <Cell key={item.id} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => formatMoney(value)} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xs text-slate-500">Total</span>
            <strong className="text-sm">{formatMoney(total)}</strong>
          </div>
        </div>
        <div className="space-y-3">
          {categories.map((item, index) => (
            <div key={item.id} className="flex items-center gap-3">
              <CategoryIcon categoryId={item.id} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate">{item.name}</span>
                  <strong>{Math.round((item.value / total) * 100)}%</strong>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${(item.value / total) * 100}%`,
                      backgroundColor: COLORS[index % COLORS.length],
                    }}
                  />
                </div>
              </div>
              <span className="text-xs font-semibold">
                {formatMoney(item.value)}
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function ReportsPage() {
  const { transactions } = useFinance();
  const [month, setMonth] = useState(monthKey(new Date()));
  const rows = inMonth(transactions, month);
  const tiles = [
    {
      title: "Laporan pemasukan",
      subtitle: "Sumber dan tren pemasukan",
      image: ASSETS.incomeReport,
      to: "/reports/income",
      color: "bg-emerald-50",
    },
    {
      title: "Laporan pengeluaran",
      subtitle: "Kenali kebiasaan belanjamu",
      image: ASSETS.expenseReport,
      to: "/reports/expense",
      color: "bg-rose-50",
    },
    {
      title: "Analisis kategori",
      subtitle: "Distribusi pengeluaranmu",
      image: ASSETS.categoryReport,
      to: "/reports/categories",
      color: "bg-amber-50",
    },
    {
      title: "Arus kas",
      subtitle: "Uang masuk dan keluar",
      image: ASSETS.cashFlowReport,
      to: "/reports/cash-flow",
      color: "bg-sky-50",
    },
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan keuangan"
        subtitle="Kenali keuanganmu, rencanakan lebih baik."
        illustration={ASSETS.reports}
        back={false}
      />
      <MonthPicker value={month} onChange={setMonth} />
      <Summary transactions={rows} />
      <ContentSection title="Ringkasan laporan">
        <div className="grid grid-cols-2 gap-3">
          {tiles.map((tile) => (
            <Link
              key={tile.to}
              to={tile.to}
              className={`relative min-h-44 overflow-hidden rounded-3xl border border-white p-4 shadow-sm transition hover:-translate-y-0.5 ${tile.color}`}
            >
              <h3 className="relative z-10 max-w-28 text-base leading-tight font-bold">
                {tile.title}
              </h3>
              <p className="relative z-10 mt-2 max-w-28 text-xs leading-relaxed text-slate-600">
                {tile.subtitle}
              </p>
              <img
                src={tile.image}
                alt=""
                className="absolute -right-4 -bottom-2 h-24 w-28 object-contain"
                loading="lazy"
              />
            </Link>
          ))}
        </div>
      </ContentSection>
      <ContentSection title="Tren enam bulan">
        <TrendChart transactions={transactions} month={month} />
      </ContentSection>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" asChild>
          <Link to="/reports/comparison">
            <BarChart3 className="size-4" />
            Perbandingan
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link to="/reports/custom">
            <SlidersHorizontal className="size-4" />
            Laporan kustom
          </Link>
        </Button>
      </div>
    </div>
  );
}

function TransactionReport({ type }) {
  const { transactions } = useFinance();
  const [month, setMonth] = useState(monthKey(new Date()));
  const rows = inMonth(transactions, month).filter((row) => row.type === type);
  const amount = rows.reduce((sum, row) => sum + row.amount, 0);
  const income = type === "income";
  return (
    <div className="space-y-5">
      <PageHeader
        title={income ? "Laporan pemasukan" : "Laporan pengeluaran"}
        subtitle={
          income
            ? "Lihat sumber dan pertumbuhan pemasukanmu."
            : "Pahami ke mana uangmu digunakan."
        }
        illustration={income ? ASSETS.incomeReport : ASSETS.expenseReport}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthPicker value={month} onChange={setMonth} />
        <ExportButton
          rows={rows}
          name={`${type}-${month}`}
          title={`${income ? "Pemasukan" : "Pengeluaran"} — ${monthLabel(month)}`}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          label={income ? "Total pemasukan" : "Total pengeluaran"}
          value={formatMoney(amount)}
          tone={income ? "green" : "red"}
        />
        <StatCard label="Jumlah transaksi" value={`${rows.length} transaksi`} />
      </div>
      <ContentSection title={income ? "Tren pemasukan" : "Tren pengeluaran"}>
        <TrendChart
          transactions={transactions.filter((row) => row.type === type)}
          month={month}
          type={type}
        />
      </ContentSection>
      <ContentSection title="Komposisi per kategori">
        <CategoryBreakdown rows={rows} type={type} />
      </ContentSection>
      <ContentSection title="Rincian transaksi">
        <TransactionList
          transactions={rows}
          emptyTitle="Belum ada transaksi pada periode ini"
        />
      </ContentSection>
    </div>
  );
}

export function IncomeReportPage() {
  return <TransactionReport type="income" />;
}
export function ExpenseReportPage() {
  return <TransactionReport type="expense" />;
}

export function CashFlowReportPage() {
  const { transactions } = useFinance();
  const [month, setMonth] = useState(monthKey(new Date()));
  const rows = inMonth(transactions, month);
  const history = sixMonths(month, transactions);
  return (
    <div className="space-y-5">
      <PageHeader
        title="Laporan arus kas"
        subtitle="Pantau keseimbangan uang masuk dan keluar."
        illustration={ASSETS.cashFlowReport}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthPicker value={month} onChange={setMonth} />
        <ExportButton
          rows={rows}
          name={`arus-kas-${month}`}
          title={`Arus kas — ${monthLabel(month)}`}
        />
      </div>
      <Summary transactions={rows} />
      <ContentSection title="Pergerakan arus kas">
        <TrendChart transactions={transactions} month={month} line />
      </ContentSection>
      <ContentSection title="Arus kas bulanan">
        <Card>
          <CardContent className="space-y-4 pt-5">
            {history.map((item) => (
              <div
                key={item.month}
                className="flex items-center justify-between border-b border-slate-100 pb-3 last:border-0 last:pb-0"
              >
                <span className="text-sm">{monthLabel(item.month)}</span>
                <span
                  className={`text-sm font-bold ${item.net < 0 ? "text-rose-600" : "text-emerald-600"}`}
                >
                  {formatMoney(item.net)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </ContentSection>
      <p className="text-xs leading-relaxed text-slate-500">
        Arus kas bersih adalah pemasukan dikurangi pengeluaran. Transfer
        antar-wallet tidak menambah pemasukan atau pengeluaran.
      </p>
    </div>
  );
}

export function ComparisonReportPage() {
  const { transactions } = useFinance();
  const current = new Date();
  const [first, setFirst] = useState(
    monthKey(new Date(current.getFullYear(), current.getMonth() - 1, 1)),
  );
  const [second, setSecond] = useState(monthKey(current));
  const before = getTotals(inMonth(transactions, first));
  const after = getTotals(inMonth(transactions, second));
  const data = [
    { label: monthLabel(first), ...before },
    { label: monthLabel(second), ...after },
  ];
  const change = (key) =>
    before[key]
      ? `${(((after[key] - before[key]) / Math.abs(before[key])) * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`
      : "Belum ada pembanding";
  return (
    <div className="space-y-5">
      <PageHeader
        title="Perbandingan bulanan"
        subtitle="Lihat perubahan dan temukan pola keuanganmu."
        illustration={ASSETS.comparisonReport}
      />
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <MonthPicker
          value={first}
          onChange={setFirst}
          aria-label="Bulan pertama"
        />
        <span className="text-xs text-slate-500">vs</span>
        <MonthPicker
          value={second}
          onChange={setSecond}
          aria-label="Bulan kedua"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          label="Perubahan pemasukan"
          value={change("income")}
          tone="green"
        />
        <StatCard
          label="Perubahan pengeluaran"
          value={change("expense")}
          tone="red"
        />
      </div>
      <ContentSection title="Perbandingan keuangan">
        <Card>
          <CardContent className="pt-5">
            <div
              className="h-56"
              role="img"
              aria-label={`Perbandingan pemasukan dan pengeluaran ${monthLabel(first)} dan ${monthLabel(second)}`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ left: -18 }}>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis tickFormatter={compact} tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(value) => formatMoney(value)} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="income"
                    name="Pemasukan"
                    fill="#79CE92"
                    radius={[5, 5, 0, 0]}
                  />
                  <Bar
                    dataKey="expense"
                    name="Pengeluaran"
                    fill="#FF9186"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </ContentSection>
      <Card>
        <CardContent className="space-y-4 pt-5">
          {[
            { label: "Pemasukan", key: "income", Icon: ArrowDownLeft },
            { label: "Pengeluaran", key: "expense", Icon: ArrowUpRight },
            { label: "Arus kas bersih", key: "net", Icon: BarChart3 },
          ].map(({ label, key, ...item }) => (
            <div key={key} className="flex items-center gap-3">
              {createElement(item.Icon, {
                className: "size-4 text-orange-500",
              })}
              <span className="flex-1 text-sm">{label}</span>
              <span className="text-right">
                <span className="block text-xs text-slate-400">
                  {formatMoney(before[key])}
                </span>
                <strong className="text-sm">{formatMoney(after[key])}</strong>
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function CategoryReportPage() {
  const { transactions } = useFinance();
  const [month, setMonth] = useState(monthKey(new Date()));
  const rows = inMonth(transactions, month).filter(
    (row) => row.type === "expense",
  );
  return (
    <div className="space-y-5">
      <PageHeader
        title="Laporan kategori"
        subtitle="Distribusi pengeluaran berdasarkan kebutuhanmu."
        illustration={ASSETS.categoryReport}
      />
      <MonthPicker value={month} onChange={setMonth} />
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          label="Total pengeluaran"
          value={formatMoney(getTotals(rows).expense)}
          tone="red"
        />
        <StatCard
          label="Kategori digunakan"
          value={`${categoriesOf(rows).length} kategori`}
        />
      </div>
      <ContentSection title="Distribusi pengeluaran">
        <CategoryBreakdown rows={rows} />
      </ContentSection>
      <ExportButton
        rows={rows}
        name={`kategori-${month}`}
        title={`Pengeluaran per kategori — ${monthLabel(month)}`}
      />
    </div>
  );
}

export function CustomReportPage() {
  const { transactions, wallets, categories } = useFinance();
  const [filters, setFilters] = useState({
    start: `${monthKey(new Date())}-01`,
    end: new Date().toLocaleDateString("en-CA"),
    type: "",
    categoryId: "",
    walletId: "",
  });
  const [applied, setApplied] = useState(filters);
  const [rangeError, setRangeError] = useState("");
  const rows = transactions.filter(
    (row) =>
      (!applied.start || row.date?.slice(0, 10) >= applied.start) &&
      (!applied.end || row.date?.slice(0, 10) <= applied.end) &&
      (!applied.type || row.type === applied.type) &&
      (!applied.categoryId || row.categoryId === applied.categoryId) &&
      (!applied.walletId ||
        row.walletId === applied.walletId ||
        row.toWalletId === applied.walletId),
  );
  const set = (key, value) =>
    setFilters((state) => ({ ...state, [key]: value }));
  return (
    <div className="space-y-5">
      <PageHeader
        title="Laporan kustom"
        subtitle="Pilih periode, kategori, dan wallet yang ingin dilihat."
        illustration={ASSETS.customReport}
      />
      <Card>
        <CardContent className="pt-5">
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (filters.start > filters.end) {
                setRangeError(
                  "Tanggal akhir harus sama atau setelah tanggal mulai.",
                );
                return;
              }
              setRangeError("");
              setApplied({ ...filters });
            }}
          >
            <div className="grid gap-3 min-[420px]:grid-cols-2">
              <Field label="Dari tanggal">
                <DatePicker
                  aria-label="Dari tanggal"
                  required
                  value={filters.start}
                  onChange={(value) => set("start", value)}
                />
              </Field>
              <Field label="Sampai tanggal">
                <DatePicker
                  aria-label="Sampai tanggal"
                  required
                  value={filters.end}
                  min={filters.start}
                  onChange={(value) => set("end", value)}
                />
              </Field>
            </div>
            <Field label="Jenis transaksi">
              <select
                className="form-select"
                value={filters.type}
                onChange={(event) => set("type", event.target.value)}
              >
                <option value="">Semua transaksi</option>
                <option value="income">Pemasukan</option>
                <option value="expense">Pengeluaran</option>
                <option value="transfer">Transfer</option>
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Kategori">
                <select
                  className="form-select"
                  value={filters.categoryId}
                  onChange={(event) => set("categoryId", event.target.value)}
                >
                  <option value="">Semua kategori</option>
                  {categories.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Wallet">
                <select
                  className="form-select"
                  value={filters.walletId}
                  onChange={(event) => set("walletId", event.target.value)}
                >
                  <option value="">Semua wallet</option>
                  {wallets.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {rangeError && (
              <p role="alert" className="text-sm text-rose-600">
                {rangeError}
              </p>
            )}
            <Button type="submit" className="w-full">
              <SlidersHorizontal className="size-4" />
              Tampilkan laporan
            </Button>
          </form>
        </CardContent>
      </Card>
      <Summary transactions={rows} />
      <ContentSection title="Analisis pengeluaran">
        <CategoryBreakdown rows={rows} />
      </ContentSection>
      <ContentSection title={`${rows.length} transaksi ditemukan`}>
        <TransactionList
          transactions={rows}
          emptyTitle="Tidak ada transaksi yang sesuai"
        />
      </ContentSection>
      <ExportButton
        rows={rows}
        name="laporan-cashflowy"
        title={`Laporan kustom ${applied.start} — ${applied.end}`}
      />
    </div>
  );
}
