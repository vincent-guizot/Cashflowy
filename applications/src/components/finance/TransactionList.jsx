import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { CategoryIcon } from "./CategoryIcon";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate, formatMoney } from "@/helpers/format";
import { cn } from "@/lib/utils";

export function TransactionList({
  transactions = [],
  emptyTitle = "Belum ada transaksi",
  className,
}) {
  if (!transactions.length)
    return (
      <EmptyState
        title={emptyTitle}
        className={className}
        description="Catatan keuanganmu akan tersusun rapi di sini."
      />
    );
  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-stone-100 bg-white",
        className,
      )}
    >
      {transactions.map((item) => (
        <Link
          key={item.id}
          to={`/transactions/${item.id}`}
          className="flex items-center gap-3 border-b border-stone-100 px-3.5 py-3.5 transition-colors duration-150 last:border-0 hover:bg-orange-50/40 focus-visible:bg-orange-50/40 active:bg-orange-100/60"
        >
          <CategoryIcon categoryId={item.categoryId} category={item.category} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{item.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatDate(item.date)}
            </p>
          </div>
          <span
            className={cn(
              "max-w-35 text-right text-xs font-extrabold",
              item.type === "income"
                ? "text-emerald-600"
                : item.type === "expense"
                  ? "text-rose-500"
                  : "text-sky-600",
            )}
          >
            {item.type === "income" ? "+" : item.type === "expense" ? "−" : ""}
            {formatMoney(item.amount)}
          </span>
          <ChevronRight className="size-3.5 shrink-0 text-stone-300" />
        </Link>
      ))}
    </div>
  );
}
