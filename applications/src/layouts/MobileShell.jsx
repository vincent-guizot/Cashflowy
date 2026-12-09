import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Home,
  ArrowLeftRight,
  Plus,
  ChartNoAxesCombined,
  UserRound,
} from "lucide-react";
import { useFinance } from "@/hooks/useFinance";
import { toast } from "sonner";
import { m } from "framer-motion";
import { MotionProvider } from "@/components/providers/MotionProvider";
import { PageTransition } from "@/components/layout/PageTransition";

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
    <MotionProvider>
      <div className="mobile-stage">
        <main className="mobile-shell" aria-label="Aplikasi Cashflowy">
          <a
            href="#page-content"
            className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3"
          >
            Lewati ke konten
          </a>
          <div className="mobile-content" ref={scroll}>
            <div
              id="page-content"
              tabIndex={-1}
              className={immersive ? "immersive-page" : "page"}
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
                      {retrying ? "Memuat ulang…" : "Muat ulang data"}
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
              <PageTransition pageKey={`${pathname}:${user?.uid || "guest"}`}>
                <Outlet />
              </PageTransition>
            </div>
          </div>
          {!immersive && (
            <nav
              aria-label="Navigasi utama"
              className="mobile-navigation relative shrink-0"
            >
              <div className="bottom-wave" />
              <div className="mobile-navigation-items grid h-16 grid-cols-5 items-center rounded-md border border-orange-100/50 bg-white/95 px-1 py-2 shadow-sm">
                {links.map(({ to, label, icon: Icon, add }) =>
                  add ? (
                    <Link
                      key={to}
                      to={to}
                      aria-label={label}
                      className="orange-button interaction-press relative z-10 mx-auto flex size-14 -translate-y-5 items-center justify-center rounded-full text-white shadow-lg ring-6 shadow-orange-200/70 ring-background transition-[filter] hover:brightness-105"
                    >
                      <Icon className="size-7" />
                    </Link>
                  ) : (
                    <NavLink
                      key={to}
                      to={to}
                      end={to === "/"}
                      className={({ isActive }) =>
                        `interaction-press relative mx-auto flex size-12 flex-col items-center justify-center gap-1 rounded-sm text-[10px] font-bold transition-colors ${isActive ? "text-orange-600" : "text-slate-400 hover:bg-orange-50/50 hover:text-orange-500"}`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <m.span
                              aria-hidden="true"
                              className="absolute inset-0 rounded-sm bg-orange-50"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ duration: 0.12 }}
                            />
                          )}
                          <Icon className="relative size-5" strokeWidth={1.8} />
                          <span className="relative">{label}</span>
                        </>
                      )}
                    </NavLink>
                  ),
                )}
              </div>
            </nav>
          )}
        </main>
      </div>
    </MotionProvider>
  );
}
