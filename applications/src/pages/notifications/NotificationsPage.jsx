import { useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CircleAlert, Flag, PartyPopper, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/shared";
import { ASSETS } from "@/constants/assets";
import { deriveNotifications } from "@/helpers/notifications";
import { useFinance } from "@/hooks/useFinance";
import { formatDate } from "@/helpers/format";

const styles = {
  warning: {
    Icon: Bell,
    icon: "bg-orange-100 text-orange-600",
    badge: "bg-orange-50 text-orange-700",
    label: "Perhatikan budget",
  },
  danger: {
    Icon: CircleAlert,
    icon: "bg-rose-100 text-rose-600",
    badge: "bg-rose-50 text-rose-700",
    label: "Batas budget",
  },
  success: {
    Icon: PartyPopper,
    icon: "bg-emerald-100 text-emerald-600",
    badge: "bg-emerald-50 text-emerald-700",
    label: "Target tercapai",
  },
  info: {
    Icon: Flag,
    icon: "bg-sky-100 text-sky-600",
    badge: "bg-sky-50 text-sky-700",
    label: "Progres tabungan",
  },
};

function NotificationCard({ notification, onRead, busy, canWrite }) {
  const { Icon, icon, badge, label } = styles[notification.tone] || styles.info;
  return (
    <li>
      <Link
        to={notification.to}
        aria-label={notification.title}
        className="block rounded-sm transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-400"
      >
        <Card className="overflow-hidden rounded-sm border-orange-100/60 py-0 shadow-xs">
          <CardContent className="flex items-start gap-3 p-4">
            <span
              className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${icon}`}
            >
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <span
                className={`inline-block rounded-full px-2 py-1 text-[10px] font-bold ${badge}`}
              >
                {label}
              </span>
              {typeof notification.isRead === "boolean" && (
                <span className="ml-2 text-[10px] font-semibold text-slate-400">
                  {notification.isRead ? "Sudah dibaca" : "Belum dibaca"}
                </span>
              )}
              <h3 className="mt-2 text-sm leading-relaxed font-extrabold">
                {notification.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                {notification.description}
              </p>
              {notification.createdAt && (
                <p className="mt-1 text-[10px] text-slate-400">
                  {formatDate(notification.createdAt)}
                </p>
              )}
              <span className="mt-3 inline-block text-xs font-bold text-orange-600">
                {notification.kind === "budget"
                  ? "Lihat budget"
                  : "Lihat tujuan tabungan"}
              </span>
            </div>
          </CardContent>
        </Card>
      </Link>
      {notification.isRead === false && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-1 text-xs"
          disabled={!canWrite || busy}
          onClick={() => onRead(notification.id)}
          aria-label={`Tandai ${notification.title} sudah dibaca`}
        >
          {busy ? "Menyimpan…" : "Tandai sudah dibaca"}
        </Button>
      )}
    </li>
  );
}

export function NotificationsPage() {
  const finance = useFinance();
  const [pending, setPending] = useState(null);
  const [failure, setFailure] = useState("");
  const notifications = finance.isDemo
    ? deriveNotifications(finance)
    : (finance.notifications || []).map((item) => {
        const [kind, ...identifier] = String(item.type || "").split(":");
        const target = identifier.join(":");
        return {
          ...item,
          kind,
          description: item.message,
          tone:
            kind === "budget"
              ? "warning"
              : kind === "goal"
                ? "success"
                : "info",
          to:
            kind === "budget" && target
              ? `/budgets/${encodeURIComponent(target)}/edit`
              : kind === "goal"
                ? "/goals"
                : "/financial-summary",
        };
      });
  const disabled = finance.profile.notifications === false;
  async function markRead(id) {
    setPending(id);
    setFailure("");
    try {
      await finance.markNotificationRead(id, true);
    } catch (error) {
      setFailure(error.message || "Status notifikasi belum berhasil disimpan.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifikasi"
        subtitle="Pembaruan budget dan progres tabungan, dalam satu tempat."
        illustration={ASSETS.budgetAlerts}
      />
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold">Pembaruan keuangan</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {disabled
              ? "Notifikasi baru dinonaktifkan"
              : `${notifications.length} pembaruan dari catatanmu`}
          </p>
        </div>
        <Button asChild variant="outline" size="icon">
          <Link to="/profile" aria-label="Atur notifikasi">
            <Settings2 className="size-4" />
          </Link>
        </Button>
      </div>
      {finance.error && (
        <p
          role="alert"
          className="rounded-sm bg-rose-50 p-4 text-sm text-rose-700"
        >
          Pembaruan belum dapat dimuat. Coba buka kembali halaman ini.
        </p>
      )}
      {failure && (
        <p
          role="alert"
          className="rounded-sm bg-rose-50 p-3 text-sm text-rose-700"
        >
          {failure}
        </p>
      )}
      {finance.isLoading ? (
        <p
          role="status"
          className="rounded-sm border border-orange-100 bg-white p-5 text-center text-sm text-muted-foreground"
        >
          Memuat notifikasi…
        </p>
      ) : notifications.length ? (
        <ul className="space-y-3">
          {notifications.map((notification) => (
            <NotificationCard
              key={notification.id}
              notification={notification}
              onRead={markRead}
              busy={pending === notification.id}
              canWrite={finance.canWrite && pending === null}
            />
          ))}
        </ul>
      ) : (
        <EmptyState
          title={
            disabled ? "Notifikasi sedang dinonaktifkan" : "Belum ada pembaruan"
          }
          description={
            disabled
              ? "Aktifkan notifikasi di profil untuk melihat status budget dan progres tujuan tabunganmu."
              : "Pembaruan muncul saat budget mendekati batas atau tujuan tabungan mulai terisi."
          }
          action={
            <Button asChild variant="outline">
              <Link to={disabled ? "/profile" : "/budgets"}>
                {disabled ? "Buka pengaturan profil" : "Lihat budget"}
              </Link>
            </Button>
          }
        />
      )}
    </div>
  );
}
