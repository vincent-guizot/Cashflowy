import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  Bell,
  Eye,
  EyeOff,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { motion as Motion } from "motion/react";
import {
  Brand,
  PageHeader,
  MonthPicker,
  StatCard,
  TransactionList,
  EmptyState,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import { ASSETS } from "@/constants/assets";
import { useFinance } from "@/hooks/useFinance";
import { useAuth } from "@/hooks/useAuth";
import { formatMoney } from "@/helpers/format";
import {
  filterTransactions,
  getTotals,
  walletBalance,
} from "@/helpers/finance";
import { toggleBalance, setMonth } from "@/store";
import { lazy } from "react";
const CashFlowReportPage = lazy(() =>
  import("@/pages/reports/ReportPages").then((m) => ({
    default: m.CashFlowReportPage,
  })),
);
const FinancialSummary = lazy(() => import("./FinancialSummaryPage"));

const features = [
  {
    name: "Wallet",
    to: "/wallets",
    image: ASSETS.wallet,
    color: "from-sky-50 to-blue-100/70",
  },
  {
    name: "Budget",
    to: "/budgets",
    image: ASSETS.budget,
    color: "from-orange-50 to-amber-100/70",
  },
  {
    name: "Goals",
    to: "/goals",
    image: ASSETS.goals,
    color: "from-amber-50 to-yellow-100/70",
  },
  {
    name: "Laporan",
    to: "/reports",
    image: ASSETS.reports,
    color: "from-indigo-50 to-sky-100/70",
  },
  {
    name: "Transaksi",
    to: "/transactions",
    image: ASSETS.transactions,
    color: "from-emerald-50 to-teal-100/70",
  },
  {
    name: "Arus Kas",
    to: "/cash-flow",
    image: ASSETS.cashFlowReport,
    color: "from-sky-50 to-cyan-100/70",
  },
  {
    name: "Kategori",
    to: "/reports/categories",
    image: ASSETS.categoryReport,
    color: "from-violet-50 to-purple-100/70",
  },
  {
    name: "Kalender",
    to: "/budgets/calendar",
    image: ASSETS.budgetCalendar,
    color: "from-rose-50 to-orange-100/70",
  },
  {
    name: "Template",
    to: "/budgets/templates",
    image: ASSETS.budgetTemplates,
    color: "from-purple-50 to-indigo-100/70",
  },
  {
    name: "Pengingat",
    to: "/budgets/alerts",
    image: ASSETS.budgetAlerts,
    color: "from-yellow-50 to-amber-100/70",
  },
];
export function HomePage() {
  const { transactions, wallets, profile, canWrite } = useFinance();
  const { user } = useAuth();
  const dispatch = useDispatch();
  const { hideBalance, selectedMonth } = useSelector(
    (state) => state.preferences,
  );
  const totals = getTotals(
    filterTransactions(transactions, { month: selectedMonth }),
  );
  const balance = wallets.reduce(
    (sum, wallet) => sum + walletBalance(wallet, transactions),
    0,
  );
  const displayName = profile.name || user?.displayName;
  return (
    <div className="space-y-6 pb-3">
      <header className="flex items-center justify-between pt-4 pb-1">
        <Brand className="w-32" />
        <Link
          to="/budgets/alerts"
          aria-label="Peringatan budget"
          className="relative rounded-full border border-stone-100 bg-white p-2.5 text-slate-600"
        >
          <Bell className="size-5" />
        </Link>
      </header>
      <section className="flex items-center gap-3">
        <img
          src={ASSETS.person}
          alt=""
          className="size-12 rounded-full bg-orange-100 object-cover object-top"
        />
        <div>
          <p className="text-[11px] font-bold tracking-[.14em] text-stone-400 uppercase">
            A little better, every day
          </p>
          <h1 className="mt-1 text-[1.35rem] font-extrabold tracking-tight">
            {displayName
              ? `Halo, ${displayName.split(" ")[0]}!`
              : "Halo, teman baru!"}{" "}
            <span aria-hidden="true">👋</span>
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Yuk, buat keuanganmu lebih terarah.
          </p>
        </div>
      </section>
      <section className="relative overflow-hidden rounded-sm bg-linear-to-br from-[#52b6dc] via-[#359bc9] to-[#2578b4] p-5 text-white shadow-lg shadow-sky-200/40">
        <span className="absolute -top-14 -right-12 size-52 rounded-full border-[25px] border-white/8" />
        <div className="relative z-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-white/85">
            Total saldo{" "}
            <button
              aria-label={hideBalance ? "Tampilkan saldo" : "Sembunyikan saldo"}
              onClick={() => dispatch(toggleBalance())}
            >
              {hideBalance ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </button>
          </div>
          <p className="mt-2 text-[1.85rem] font-extrabold tracking-tight">
            {hideBalance ? "Rp •••••••" : formatMoney(balance)}
          </p>
          <div className="mt-6 flex items-center gap-1.5 text-[11px] font-semibold text-white/80">
            <span className="size-1.5 rounded-full bg-amber-200" />
            {wallets.length} wallet · seluruh akunmu
          </div>
        </div>
        <img
          src={ASSETS.wallet}
          alt=""
          className="absolute -right-2 -bottom-5 h-20 w-20 object-contain min-[420px]:-bottom-1 min-[420px]:h-32 min-[420px]:w-34"
        />
      </section>
      <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-3">
        {[
          {
            name: "Pemasukan",
            type: "income",
            icon: ArrowDownLeft,
            color: "bg-emerald-100 text-emerald-600",
            hover:
              "hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 focus-visible:border-emerald-200 focus-visible:bg-emerald-50 focus-visible:text-emerald-700",
          },
          {
            name: "Pengeluaran",
            type: "expense",
            icon: ArrowUpRight,
            color: "bg-rose-100 text-rose-500",
            hover:
              "hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus-visible:border-rose-200 focus-visible:bg-rose-50 focus-visible:text-rose-700",
          },
          {
            name: "Transfer",
            type: "transfer",
            icon: ArrowLeftRight,
            color: "bg-sky-100 text-sky-600",
            hover:
              "hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700 focus-visible:border-sky-200 focus-visible:bg-sky-50 focus-visible:text-sky-700",
          },
        ].map(({ name, type, icon: Icon, color, hover }) => (
          <Link
            key={type}
            to={`/transactions/new?type=${type}`}
            className={`flex min-h-12 items-center justify-center gap-1.5 rounded-sm border border-stone-100 bg-white px-1.5 py-3 shadow-xs transition hover:-translate-y-0.5 ${hover}`}
          >
            <span
              className={`flex size-6 shrink-0 items-center justify-center rounded-sm ${color}`}
            >
              <Icon className="size-4" />
            </span>
            <span className="text-xs font-extrabold whitespace-nowrap">
              {name}
            </span>
          </Link>
        ))}
      </div>
      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="section-title">Ringkasan bulan ini</h2>
          <MonthPicker
            value={selectedMonth}
            onChange={(value) => dispatch(setMonth(value))}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <StatCard
            label="↙ Pemasukan"
            value={totals.income}
            tone="green"
            className="rounded-sm"
          />
          <StatCard
            label="↗ Pengeluaran"
            value={totals.expense}
            tone="red"
            className="rounded-sm"
          />
        </div>
        <Link
          to="/financial-summary"
          className="mt-3 flex items-center justify-between rounded-sm bg-[#f6efe5] px-3.5 py-2.5 text-xs font-bold"
        >
          <span>
            Arus kas bersih{" "}
            <span className="ml-2 text-sky-700">{formatMoney(totals.net)}</span>
          </span>
          <ChevronRight className="size-4 text-stone-400" />
        </Link>
      </section>
      <section aria-labelledby="home-shortcuts-heading">
        <h2 id="home-shortcuts-heading" className="section-title mb-4">
          Ruang keuanganmu
        </h2>
        <div className="grid grid-cols-5 gap-x-2 gap-y-4">
          {features.map(({ name, to, image, color }) => (
            <Link
              key={to}
              to={to}
              className="group flex min-w-0 flex-col items-center gap-2 rounded-sm outline-offset-4"
            >
              <span
                className={`relative flex h-14 w-full items-center justify-center rounded-sm bg-linear-to-br ${color} shadow-[0_3px_8px_-5px_#80552650] transition duration-200 group-hover:-translate-y-1 group-hover:shadow-md group-focus-visible:-translate-y-1 min-[380px]:h-16`}
              >
                <img
                  src={image}
                  alt=""
                  loading="lazy"
                  className="relative h-12 w-full object-contain p-0.5 drop-shadow-[0_3px_2px_#72543424] transition-transform duration-200 group-hover:scale-110 group-focus-visible:scale-110 min-[380px]:h-14"
                />
              </span>
              <span className="flex min-h-7 items-start justify-center text-center text-[11px] leading-tight font-extrabold text-slate-600 group-hover:text-orange-700 group-focus-visible:text-orange-700">
                {name}
              </span>
            </Link>
          ))}
        </div>
      </section>
      {!canWrite && (
        <Motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="relative flex items-center gap-3 overflow-hidden rounded-sm border border-orange-100 bg-[#fff0da] p-4"
        >
          <div className="min-w-0 flex-1">
            <p className="mb-1 flex items-center gap-1.5 text-[10px] font-extrabold tracking-widest text-orange-600 uppercase">
              <Sparkles className="size-3" />
              Mulai langkah kecil
            </p>
            <h2 className="text-sm font-extrabold">
              Uangmu punya cerita.
              <br />
              Yuk, mulai catat hari ini.
            </h2>
            <Link
              to="/login"
              className="mt-2 inline-flex items-center gap-1 text-xs font-extrabold text-orange-700"
            >
              Masuk atau buat akun <ChevronRight className="size-3" />
            </Link>
          </div>
          <img
            src={ASSETS.goals}
            alt=""
            className="h-24 w-24 object-contain mix-blend-multiply"
          />
        </Motion.div>
      )}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="section-title">Transaksi terbaru</h2>
          <Link to="/transactions" className="section-link">
            Lihat semua
          </Link>
        </div>
        <TransactionList
          transactions={filterTransactions(transactions).slice(0, 4)}
          emptyTitle="Cerita keuanganmu dimulai di sini"
          className="rounded-sm"
        />
      </section>
    </div>
  );
}
export function RecentTransactionsPage() {
  const { transactions } = useFinance();
  return (
    <div className="space-y-5">
      <PageHeader
        title="Transaksi terbaru"
        subtitle="Catatan kecil untuk gambaran yang lebih besar."
      />
      <TransactionList transactions={filterTransactions(transactions)} />
      <Button asChild className="w-full">
        <Link to="/transactions/new">Catat transaksi</Link>
      </Button>
    </div>
  );
}
export function FinancialSummaryPage() {
  return <FinancialSummary />;
}
export function CashFlowOverviewPage() {
  return <CashFlowReportPage />;
}
export function NotFoundPage() {
  return (
    <div className="pt-10">
      <EmptyState
        title="Halaman tidak ditemukan"
        description="Kembali ke beranda dan lanjutkan perjalananmu."
        action={
          <Button asChild>
            <Link to="/">Ke beranda</Link>
          </Button>
        }
      />
    </div>
  );
}
