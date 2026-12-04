import { useEffect, useRef } from "react";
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
  Sparkles,
} from "lucide-react";
import { motion as Motion } from "motion/react";
import { useFinance } from "@/hooks/useFinance";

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
  const { error, isLoading, isDemo } = useFinance();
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
            {isDemo && !immersive && (
              <aside
                aria-label="Mode demo"
                className="mb-3 flex items-start gap-2 rounded-xl border border-orange-100 bg-orange-50/70 px-3 py-2.5 text-xs text-orange-900"
              >
                <Sparkles className="mt-0.5 size-4 shrink-0 text-orange-500" />
                <div>
                  <p className="font-extrabold">Mode demo</p>
                  <p className="mt-0.5 leading-relaxed text-stone-600">
                    Jelajahi data contoh.{" "}
                    <Link
                      to="/login"
                      className="font-bold text-orange-700 underline underline-offset-2"
                    >
                      Masuk ke akun
                    </Link>{" "}
                    untuk menyimpan catatanmu.
                  </p>
                </div>
              </aside>
            )}
            {error && (
              <div
                role="alert"
                className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700"
              >
                Data belum dapat dimuat. Periksa koneksi dan coba lagi.{" "}
                <Link to="/profile" className="underline">
                  Lihat akun
                </Link>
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
              key={pathname}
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
                      `flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-bold transition ${isActive ? "text-orange-600" : "text-slate-400 hover:text-orange-500"}`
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
