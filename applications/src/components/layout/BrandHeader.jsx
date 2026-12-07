import { Link, NavLink } from "react-router-dom";
import { Bell } from "lucide-react";
import { Brand } from "./Brand";
import { cn } from "@/lib/utils";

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
