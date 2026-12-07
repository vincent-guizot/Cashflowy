import { formatMoney } from "@/helpers/format";
import { cn } from "@/lib/utils";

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
