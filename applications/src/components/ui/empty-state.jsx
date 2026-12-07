import { NotebookPen } from "lucide-react";
import { cn } from "@/lib/utils";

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
