import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Home,
  ArrowLeftRight,
  Plus,
  ChartNoAxesCombined,
  UserRound,
  Wifi,
  Signal,
  BatteryFull,
} from "lucide-react";
import { motion as Motion } from "motion/react";
import { useFinance } from "@/hooks/useFinance";
import { toast } from "sonner";

const links = [
  { to: "/", label: "Home", icon: Home },
  { to: "/transactions", label: "Activity", icon: ArrowLeftRight },
  { to: "/transactions/new", label: "Tambah transaksi", icon: Plus, add: true },
  { to: "/reports", label: "Reports", icon: ChartNoAxesCombined },
  { to: "/profile", label: "Profile", icon: UserRound },
];
export default function MobileShell() {
  const { pathname } = useLocation();
  const scroll = useRef(null);
  const { user, error, writeError, isLoading, refresh } = useFinance();
  const [retrying, setRetrying] = useState(false);
  async function retry() {
    setRetrying(true);
    try {
      await refresh();
    } catch (failure) {
      toast.error(failure.message || "Data belum dapat dimuat ulang.");
    } finally {
      setRetrying(false);
    }
  }
  const immersive =
    /^\/(splash|onboarding|login|register|forgot-password|setup)/.test(
      pathname,
    );
  useEffect(() => {
    scroll.current?.scrollTo({ top: 0 });
  }, [pathname]);
  return (
    <div className="mobile-stage">
      <main className="mobile-shell" aria-label="Aplikasi Cashflowy">
        <a
          href="#page-content"
          className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3"
        >
          Lewati ke konten
        </a>
        <div
          className="flex shrink-0 items-center justify-between px-7 pt-3 pb-1 text-[11px] font-extrabold"
          aria-hidden="true"
        >
          <span>9:41</span>
          <div className="flex items-center gap-1">
            <Signal className="size-3" />
            <Wifi className="size-3" />
            <BatteryFull className="size-4" />
          </div>
        </div>
        <div className="mobile-content" ref={scroll}>
          <div
            id="page-content"
            tabIndex={-1}
            className={immersive ? "" : "page"}
          >
            {(error || writeError) && (
              <div
                role={error ? "alert" : "status"}
                className={`mt-3 rounded-xl p-3 text-sm ${error ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-900"}`}
              >
                <p>
                  {error
                    ? error.message ||
                      "Data belum dapat dimuat. Periksa koneksi dan coba lagi."
                    : writeError.code === "firestore/direct-rules-pending"
                      ? writeError.message
                      : "Mode baca. Penyimpanan perubahan belum tersedia."}
                </p>
                {error && (
                  <Link to="/profile" className="mr-3 underline">
                    Lihat akun
                  </Link>
                )}
                {refresh && (
                  <button
                    type="button"
                    className="font-bold underline disabled:opacity-50"
                    onClick={retry}
                    disabled={retrying}
                  >
                    {retrying
                      ? "Memuat ulang…"
                      : "Muat ulang data"}
                  </button>
                )}
              </div>
            )}
            {isLoading && (
              <div
                role="status"
                className="py-2 text-center text-xs text-muted-foreground"
              >
                Memuat catatanmu…
              </div>
            )}
            <Motion.div
              key={`${pathname}:${user?.uid || "guest"}`}
              initial={{ opacity: 0, y: 7 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
            >
              <Outlet />
            </Motion.div>
          </div>
        </div>
        {!immersive && (
          <nav
            aria-label="Navigasi utama"
            className="relative shrink-0 px-2 pt-2 pb-[max(12px,env(safe-area-inset-bottom))]"
          >
            <div className="bottom-wave" />
            <div className="grid h-16 grid-cols-5 items-center rounded-md border border-orange-100/50 bg-white/95 px-1 py-2 shadow-sm">
              {links.map(({ to, label, icon: Icon, add }) =>
                add ? (
                  <Link
                    key={to}
                    to={to}
                    aria-label={label}
                    className="orange-button relative z-10 mx-auto flex size-14 -translate-y-5 items-center justify-center rounded-full text-white shadow-lg ring-6 shadow-orange-200/70 ring-background transition hover:-translate-y-6"
                  >
                    <Icon className="size-7" />
                  </Link>
                ) : (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === "/"}
                    className={({ isActive }) =>
                      `mx-auto flex size-12 flex-col items-center justify-center gap-1 rounded-sm text-[10px] font-bold transition-colors ${isActive ? "bg-orange-50 text-orange-600" : "text-slate-400 hover:bg-orange-50/50 hover:text-orange-500"}`
                    }
                  >
                    <Icon className="size-5" strokeWidth={1.8} />
                    {label}
                  </NavLink>
                ),
              )}
            </div>
          </nav>
        )}
      </main>
    </div>
  );
}
