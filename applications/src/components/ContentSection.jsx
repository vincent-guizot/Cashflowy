import { cn } from "@/lib/utils";

export function ContentSection({
  title,
  action,
  children,
  compactHeader = false,
}) {
  return (
    <section className="space-y-3">
      <div
        className={cn(
          "flex items-center justify-between",
          compactHeader ? "gap-2" : "flex-wrap gap-3",
        )}
      >
        <h2
          className={cn(
            "border-l-4 border-orange-400 pl-2.5 text-base font-bold",
            !compactHeader && "text-slate-800",
          )}
        >
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
