import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Sparkles } from "lucide-react";
import { CategoryIcon } from "@/components/finance/CategoryIcon";
import { EmptyState } from "@/components/ui/empty-state";
import { MonthPicker } from "@/components/ui/date-picker";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/finance/StatCard";
import { ASSETS } from "@/constants/assets";
import { useFinance } from "@/hooks/useFinance";
import { filterTransactions, getTotals, monthKey } from "@/helpers/finance";
import { formatMoney } from "@/helpers/format";

export default function FinancialSummaryPage() {
  const { transactions, categories } = useFinance();
  const [month, setMonth] = useState(monthKey());
  const rows = filterTransactions(transactions, { month });
  const totals = getTotals(rows);
  const groups = categories
    .map((category) => ({
      ...category,
      amount: rows
        .filter(
          (row) => row.type === "expense" && row.categoryId === category.id,
        )
        .reduce((sum, row) => sum + row.amount, 0),
    }))
    .filter((category) => category.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  let angle = 0;
  const stops = groups
    .map((category) => {
      const start = angle;
      angle += (category.amount / totals.expense) * 360;
      return `${category.color} ${start}deg ${angle}deg`;
    })
    .join(",");
  return (
    <div className="space-y-5">
      <PageHeader
        title="Ringkasan keuangan"
        subtitle="Gambaran sederhana untuk langkah yang lebih terarah."
        illustration={ASSETS.analytics}
      />
      <MonthPicker value={month} onChange={setMonth} />
      <div className="grid grid-cols-2 gap-3">
        <StatCard label="Pemasukan" value={totals.income} tone="green" />
        <StatCard label="Pengeluaran" value={totals.expense} tone="red" />
      </div>
      <StatCard label="Arus kas bersih" value={totals.net} tone="blue" />
      <section className="rounded-2xl border bg-white p-5">
        <h2 className="section-title">Komposisi pengeluaran</h2>
        {groups.length ? (
          <>
            <div
              role="img"
              aria-label={`Total pengeluaran ${formatMoney(totals.expense)} dalam ${groups.length} kategori`}
              className="mx-auto my-6 grid size-44 place-items-center rounded-full"
              style={{ background: `conic-gradient(${stops})` }}
            >
              <div className="grid size-31 place-content-center rounded-full bg-white text-center">
                <span className="text-xs text-muted-foreground">Total</span>
                <strong className="mt-1 text-sm">
                  {formatMoney(totals.expense)}
                </strong>
              </div>
            </div>
            <div className="space-y-3">
              {groups.map((category) => (
                <div key={category.id} className="flex items-center gap-2">
                  <CategoryIcon categoryId={category.id} />
                  <span className="flex-1 text-sm font-semibold">
                    {category.name}
                  </span>
                  <strong className="text-sm">
                    {Math.round((category.amount / totals.expense) * 100)}%
                  </strong>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="mt-4">
            <EmptyState
              title="Belum ada pengeluaran"
              description="Komposisi kategorimu akan terlihat setelah transaksi pertama dicatat."
            />
          </div>
        )}
      </section>
      <Link
        to="/reports/categories"
        className="flex items-center gap-3 rounded-2xl bg-amber-50 p-4"
      >
        <Sparkles className="size-5 shrink-0 text-amber-500" />
        <div className="flex-1">
          <h2 className="text-sm font-extrabold">Cerita bulan ini</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {groups.length
              ? `Pengeluaran terbesar ada di ${groups[0].name.toLowerCase()}: ${formatMoney(groups[0].amount)}.`
              : "Catat secara rutin untuk mengenali kebiasaan belanjamu."}
          </p>
        </div>
        <ChevronRight className="size-4" />
      </Link>
    </div>
  );
}
