import { useId } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  NotebookPen,
  Bell,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ASSETS } from "@/constants/assets";
import { CATEGORIES } from "@/constants/finance";
import { formatMoney, formatDate } from "@/helpers/format";
import { cn } from "@/lib/utils";

export function Brand({ className }) {
  return (
    <img
      src={ASSETS.logo}
      alt="Cashflowy"
      className={cn("brand-image w-32", className)}
    />
  );
}
export function BrandHeader({ action, className }) {
  return (
    <div
      className={cn(
        "flex min-h-11 items-center justify-between gap-3",
        className,
      )}
    >
      <Link to="/" aria-label="Beranda Cashflowy" className="shrink-0">
        <Brand />
      </Link>
      <div className="flex min-w-0 items-center gap-2">
        {action}
        <NavLink
          to="/notifications"
          aria-label="Notifikasi"
          className={({ isActive }) =>
            cn(
              "grid size-10 shrink-0 place-items-center rounded-xl border transition-colors focus-visible:bg-orange-50",
              isActive
                ? "border-orange-200 bg-orange-50 text-orange-600"
                : "border-stone-100 bg-white text-slate-500 hover:border-orange-100 hover:bg-orange-50/60 hover:text-orange-600",
            )
          }
        >
          <Bell className="size-5" />
        </NavLink>
      </div>
    </div>
  );
}
export function PageHeader({
  title,
  subtitle,
  illustration,
  action,
  back = true,
}) {
  const navigate = useNavigate();
  return (
    <header className="relative pt-2">
      <BrandHeader className="mb-4" action={action} />
      <div className="flex min-h-28 items-center gap-2">
        <div className="relative z-1 min-w-0 flex-1">
          {back && (
            <Button
              variant="ghost"
              size="sm"
              aria-label="Kembali"
              className="mb-1 -ml-2 h-7 gap-1 px-2 text-xs text-stone-500"
              onClick={() => {
                if (window.history.state?.idx > 0) navigate(-1);
                else navigate("/");
              }}
            >
              <ArrowLeft className="size-3.5" />
              Kembali
            </Button>
          )}
          <h1 className="text-[1.55rem] leading-tight font-extrabold tracking-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-2 max-w-58 text-sm leading-relaxed text-muted-foreground">
              {subtitle}
            </p>
          )}
        </div>
        {illustration && (
          <img
            src={illustration}
            alt=""
            className="hero-art h-28 w-28 shrink-0"
          />
        )}
      </div>
    </header>
  );
}
export function EmptyState({
  title = "Belum ada catatan",
  description,
  action,
  className,
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-dashed border-orange-200/80 bg-white/60 px-5 py-7 text-center",
        className,
      )}
    >
      <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-2xl bg-orange-50 text-orange-400">
        <NotebookPen className="size-5" />
      </div>
      <h3 className="text-sm font-extrabold">{title}</h3>
      {description && (
        <p className="mx-auto mt-1.5 max-w-65 text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
export function Field({ label, error, children }) {
  const id = useId();
  return (
    <div className="space-y-2">
      <label className="block space-y-2 text-sm font-bold">
        <span>{label}</span>
        {children}
      </label>
      {error && (
        <p id={id} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
export function StatCard({ label, value, tone = "blue", className }) {
  const tones = {
    green: "bg-emerald-50 text-emerald-700",
    red: "bg-rose-50 text-rose-600",
    blue: "bg-sky-50 text-sky-700",
    orange: "bg-orange-50 text-orange-700",
  };
  return (
    <div
      className={cn(
        "min-w-0 rounded-2xl border border-white p-3",
        tones[tone] || tones.blue,
        className,
      )}
    >
      <span className="block text-[11px] leading-snug font-semibold">
        {label}
      </span>
      <strong className="mt-1.5 block text-sm leading-snug font-extrabold break-words">
        {typeof value === "number" ? formatMoney(value) : value}
      </strong>
    </div>
  );
}
export function CategoryIcon({
  categoryId,
  category: suppliedCategory,
  className,
}) {
  const category =
    suppliedCategory ||
    CATEGORIES.find((item) => item.id === categoryId) ||
    CATEGORIES.at(-1);
  const Icon =
    typeof category.icon === "string"
      ? CATEGORIES.find((item) => item.id === categoryId)?.icon || NotebookPen
      : category.icon;
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-xl",
        className,
      )}
      style={{ backgroundColor: category.color + "1c", color: category.color }}
    >
      <Icon aria-hidden="true" className="size-5" />
    </span>
  );
}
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
          className="flex items-center gap-3 border-b border-stone-100 px-3.5 py-3.5 last:border-0 hover:bg-orange-50/40"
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
export { MonthPicker } from "@/components/ui/date-picker";
export function Money({ value }) {
  return <span>{formatMoney(value)}</span>;
}
export function DirectionIcon({ type }) {
  const Icon = type === "income" ? ArrowDownLeft : ArrowUpRight;
  return <Icon className="size-4" />;
}
