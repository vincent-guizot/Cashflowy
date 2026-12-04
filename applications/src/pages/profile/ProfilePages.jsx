import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Bell,
  ArrowLeftRight,
  ChevronRight,
  CircleHelp,
  LogIn,
  LogOut,
  Mail,
  Settings2,
  ShieldCheck,
  Target,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Brand } from "@/components/shared";
import { useAuth } from "@/hooks/useAuth";
import { useFinance } from "@/hooks/useFinance";

const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter.")
    .max(100, "Nama maksimal 100 karakter."),
  notifications: z.boolean(),
});

function ProfileEditor({ profile, user, canWrite, saveRecord }) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: profile?.name || user?.displayName || "",
      notifications: profile?.notifications ?? true,
    },
  });
  async function save(values) {
    try {
      await saveRecord("profile", {
        ...values,
        id: "settings",
        currency: "IDR",
      });
      toast.success("Preferensi profil berhasil disimpan.");
    } catch (error) {
      toast.error(error.message || "Profil belum berhasil disimpan.");
    }
  }
  return (
    <form
      onSubmit={handleSubmit(save)}
      className="space-y-4 rounded-sm border border-stone-100 bg-white p-4 shadow-xs"
      noValidate
    >
      <h2 className="flex items-center gap-2 font-bold text-slate-800">
        <Settings2 className="size-4 text-orange-500" />
        Preferensi Akun
      </h2>
      <div className="space-y-2">
        <label
          htmlFor="profile-name"
          className="text-sm font-semibold text-slate-700"
        >
          Nama panggilan
        </label>
        <Input
          id="profile-name"
          autoComplete="name"
          placeholder="Nama kamu"
          {...register("name")}
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? "profile-name-error" : undefined}
        />
        {errors.name && (
          <p
            id="profile-name-error"
            role="alert"
            className="text-sm text-red-600"
          >
            {errors.name.message}
          </p>
        )}
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-stone-100 pt-4">
        <div className="flex min-w-0 items-center gap-2">
          <Bell className="size-4 shrink-0 text-orange-500" />
          <label
            htmlFor="profile-notifications"
            className="text-sm font-medium text-slate-700"
          >
            Preferensi pengingat
          </label>
        </div>
        <span className="relative inline-flex shrink-0">
          <input
            id="profile-notifications"
            type="checkbox"
            {...register("notifications")}
            className="peer sr-only"
          />
          <label
            htmlFor="profile-notifications"
            className="h-6 w-10 cursor-pointer rounded-full bg-stone-200 transition-colors peer-checked:bg-orange-400 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-orange-400 peer-checked:[&>span]:translate-x-4"
          >
            <span className="m-0.5 block size-5 rounded-full bg-white shadow-sm transition-transform" />
          </label>
        </span>
      </div>
      <p className="text-xs leading-relaxed text-stone-500">
        Pilihan ini menyimpan preferensi akun. Pengiriman notifikasi memerlukan
        layanan pengingat yang diaktifkan.
      </p>
      <Button
        className="w-full rounded-md"
        disabled={!canWrite || isSubmitting}
      >
        {isSubmitting ? "Menyimpan…" : "Simpan Preferensi"}
      </Button>
    </form>
  );
}

export function ProfilePage() {
  const { user, signOut, ready } = useAuth();
  const { profile, wallets, transactions, canWrite, saveRecord } = useFinance();
  const [signingOut, setSigningOut] = useState(false);
  const navigate = useNavigate();
  const name = profile?.name || user?.displayName || "Teman Cashflowy";
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  async function leave() {
    setSigningOut(true);
    try {
      await signOut();
      navigate("/login");
    } catch (error) {
      toast.error(error.message || "Belum berhasil keluar.");
    } finally {
      setSigningOut(false);
    }
  }
  const links = [
    {
      to: "/wallets",
      label: "Wallet Saya",
      description: "Kelola akun dan saldo",
      icon: Wallet,
      color: "bg-sky-50 text-sky-500",
    },
    {
      to: "/goals",
      label: "Tujuan Tabungan",
      description: "Satu langkah lebih dekat ke impian",
      icon: Target,
      color: "bg-amber-50 text-amber-500",
    },
    {
      to: "/budgets/settings",
      label: "Pengaturan Budget",
      description: "Atur periode dan batas anggaran",
      icon: Settings2,
      color: "bg-violet-50 text-violet-500",
    },
  ];
  return (
    <div className="space-y-5 pb-3">
      <header className="flex items-center justify-between gap-3 pt-3 pb-1">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight">
            Profil Saya
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Ruang kecil untuk mengatur akunmu.
          </p>
        </div>
        <Link to="/" aria-label="Beranda Cashflowy" className="shrink-0">
          <Brand className="w-24" />
        </Link>
      </header>
      <section
        aria-label="Profil pengguna"
        className="overflow-hidden rounded-sm border border-orange-100 bg-linear-to-br from-orange-50 via-white to-amber-50/70 shadow-xs"
      >
        <div className="flex items-center gap-3 p-4">
          <div
            aria-hidden="true"
            className="grid size-16 shrink-0 place-items-center rounded-2xl border-4 border-white bg-linear-to-br from-orange-200 to-amber-100 text-xl font-extrabold text-orange-800 shadow-sm"
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2 py-1 text-[10px] font-bold text-stone-600">
              <span
                className={`size-1.5 rounded-full ${user ? "bg-emerald-400" : "bg-orange-400"}`}
              />
              {user ? "Akun pribadi" : "Mode demo"}
            </span>
            <h2 className="mt-1.5 text-xl leading-tight font-extrabold break-words">
              {name}
            </h2>
            {user?.email ? (
              <p className="mt-1.5 flex items-start gap-1 text-xs text-stone-500">
                <Mail className="mt-0.5 size-3 shrink-0" />
                <span className="min-w-0 break-all">{user.email}</span>
              </p>
            ) : (
              <p className="mt-1.5 text-xs leading-relaxed text-stone-500">
                {user
                  ? "Satu tempat untuk catatan keuanganmu."
                  : "Kenali keuanganmu lewat data contoh."}
              </p>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 divide-x divide-orange-100 border-t border-orange-100 bg-white/65">
          {[
            {
              to: "/wallets",
              label: "Wallet",
              value: wallets.length,
              icon: Wallet,
              color: "bg-sky-50 text-sky-600",
            },
            {
              to: "/transactions",
              label: "Transaksi",
              value: transactions.length,
              icon: ArrowLeftRight,
              color: "bg-violet-50 text-violet-500",
            },
          ].map(({ to, label, value, icon: Icon, color }) => (
            <Link
              key={to}
              to={to}
              aria-label={`${value} ${label}`}
              className="flex min-w-0 items-center gap-2.5 px-4 py-3 transition-colors hover:bg-orange-50/50 focus-visible:bg-orange-50/50"
            >
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-lg ${color}`}
              >
                <Icon className="size-4" />
              </span>
              <span className="min-w-0">
                <strong className="block text-lg leading-tight font-extrabold">
                  {value}
                </strong>
                <span className="text-[11px] text-stone-500">{label}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
      {!user && (
        <section className="space-y-3 rounded-sm border border-orange-100 bg-[#fff4e5] p-4">
          <div className="flex items-start gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-orange-500">
              <LogIn className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold">Mulai catatan milikmu</h2>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                Masuk untuk menyimpan catatan dan mengaksesnya di perangkat
                lain.
              </p>
            </div>
          </div>
          <Button className="w-full rounded-md" asChild>
            <Link to="/login">
              Masuk atau Daftar
              <ChevronRight className="size-4" />
            </Link>
          </Button>
          {!ready && (
            <p className="text-[11px] leading-relaxed text-stone-500">
              Layanan akun belum terhubung. Kamu tetap bisa menjelajahi data
              contoh.
            </p>
          )}
        </section>
      )}
      <section aria-labelledby="profile-finance-heading" className="space-y-3">
        <h2 id="profile-finance-heading" className="section-title">
          Ruang keuangan
        </h2>
        <div className="divide-y divide-stone-100 overflow-hidden rounded-sm border border-stone-100 bg-white shadow-xs">
          {links.map(({ to, label, description, icon: Icon, color }) => (
            <Link
              key={to}
              to={to}
              className="flex min-h-19 items-center gap-3 px-4 py-3.5 transition-colors hover:bg-orange-50/50 focus-visible:bg-orange-50/50"
            >
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-xl ${color}`}
              >
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-extrabold">{label}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-stone-500">
                  {description}
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-stone-400" />
            </Link>
          ))}
        </div>
      </section>
      {user && (
        <ProfileEditor
          key={user.uid + (profile?.updatedAt || "")}
          profile={profile}
          user={user}
          canWrite={canWrite}
          saveRecord={saveRecord}
        />
      )}
      <section className="rounded-sm border border-stone-100 bg-white p-4 shadow-xs">
        <div className="flex items-start gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
            <ShieldCheck className="size-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold">Bantuan & keamanan</h2>
            <p className="mt-1 text-xs leading-relaxed text-stone-500">
              {user
                ? "Jaga akunmu. Keluar setelah memakai perangkat bersama."
                : "Data yang tampil adalah contoh. Catatan pribadi tersimpan setelah kamu masuk."}
            </p>
          </div>
        </div>
        <Link
          to="/onboarding/1"
          className="mt-3 flex min-h-10 items-center justify-between gap-2 rounded-lg bg-stone-50 px-3 text-xs font-bold text-stone-600 transition-colors hover:bg-orange-50 hover:text-orange-700"
        >
          <span className="flex items-center gap-2">
            <CircleHelp className="size-4" />
            Kenali Cashflowy
          </span>
          <ChevronRight className="size-3.5 shrink-0" />
        </Link>
      </section>
      {user && (
        <Button
          variant="outline"
          className="w-full rounded-md border-rose-100 text-rose-600 hover:bg-rose-50"
          disabled={signingOut}
          onClick={leave}
        >
          <LogOut className="size-4" />
          {signingOut ? "Keluar…" : "Keluar dari Akun"}
        </Button>
      )}
      <p className="pt-1 text-center text-[11px] text-stone-400">
        Cashflowy · Keuangan rapi, hidup lebih happy.
      </p>
    </div>
  );
}
