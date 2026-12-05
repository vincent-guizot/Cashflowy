import { Link } from "react-router-dom";
import { Bell, CircleAlert, Flag, PartyPopper, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/shared";
import { ASSETS } from "@/constants/assets";
import { deriveNotifications } from "@/helpers/notifications";
import { useFinance } from "@/hooks/useFinance";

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

function NotificationCard({ notification }) {
  const { Icon, icon, badge, label } = styles[notification.tone];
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
              <h3 className="mt-2 text-sm leading-relaxed font-extrabold">
                {notification.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                {notification.description}
              </p>
              <span className="mt-3 inline-block text-xs font-bold text-orange-600">
                {notification.kind === "budget"
                  ? "Lihat budget"
                  : "Lihat tujuan tabungan"}
              </span>
            </div>
          </CardContent>
        </Card>
      </Link>
    </li>
  );
}

export function NotificationsPage() {
  const finance = useFinance();
  const notifications = deriveNotifications(finance);
  const disabled = finance.profile.notifications === false;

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
              ? "Notifikasi dinonaktifkan"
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
