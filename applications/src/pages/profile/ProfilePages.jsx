import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Bell,
  ChevronRight,
  CircleHelp,
  LogIn,
  LogOut,
  Mail,
  Settings2,
  ShieldCheck,
  Target,
  UserRound,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared";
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
      className="space-y-5 rounded-3xl border border-orange-100 bg-white p-5"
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
      <div className="flex items-center justify-between border-t border-slate-100 pt-4">
        <div className="flex items-center gap-2">
          <Bell className="size-4 text-orange-500" />
          <label
            htmlFor="profile-notifications"
            className="text-sm font-medium text-slate-700"
          >
            Preferensi pengingat
          </label>
        </div>
        <input
          id="profile-notifications"
          type="checkbox"
          {...register("notifications")}
          className="size-5 accent-orange-500"
        />
      </div>
      <p className="text-xs leading-relaxed text-slate-400">
        Pilihan ini menyimpan preferensi akun. Pengiriman notifikasi memerlukan
        layanan pengingat yang diaktifkan.
      </p>
      <Button
        className="w-full rounded-full"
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
      to: "/budget/settings",
      label: "Pengaturan Budget",
      description: "Atur periode dan batas anggaran",
      icon: Settings2,
      color: "bg-violet-50 text-violet-500",
    },
  ];
  return (
    <div className="space-y-6 px-5 pt-5 pb-8">
      <PageHeader
        title="Profil Saya"
        subtitle="Kenali kebiasaanmu, atur perjalananmu."
        back={false}
      />
      <section className="relative overflow-hidden rounded-3xl border border-orange-100 bg-gradient-to-br from-white via-orange-50 to-amber-100/70 p-6 text-center">
        <div className="mx-auto flex size-20 items-center justify-center rounded-full border-4 border-white bg-orange-100 text-orange-600 shadow-sm">
          <UserRound className="size-9" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold text-slate-900">{name}</h1>
        <p className="mt-1 flex items-center justify-center gap-1.5 text-sm break-all text-slate-500">
          {user ? (
            <>
              <Mail className="size-3.5 shrink-0" />
              {user.email}
            </>
          ) : (
            "Mulai kebiasaan keuangan yang lebih baik."
          )}
        </p>
        <div className="mt-5 grid grid-cols-2 divide-x divide-orange-200/70">
          <div>
            <p className="text-2xl font-extrabold text-slate-800">
              {wallets.length}
            </p>
            <p className="text-xs text-slate-500">Wallet terdaftar</p>
          </div>
          <div>
            <p className="text-2xl font-extrabold text-slate-800">
              {transactions.length}
            </p>
            <p className="text-xs text-slate-500">Transaksi tercatat</p>
          </div>
        </div>
      </section>
      {!user && (
        <div className="space-y-3 rounded-2xl border border-sky-100 bg-sky-50 p-4">
          <p className="text-sm leading-relaxed text-slate-600">
            Masuk untuk menyimpan catatan dan mengakses keuanganmu di perangkat
            lain.
          </p>
          <Button className="w-full rounded-full" asChild>
            <Link to="/login">
              <LogIn className="size-4" />
              Masuk atau Daftar
            </Link>
          </Button>
          {!ready && (
            <p className="text-xs text-slate-500">
              Layanan akun belum terhubung pada aplikasi ini.
            </p>
          )}
        </div>
      )}
      <section className="divide-y divide-slate-100 overflow-hidden rounded-3xl border border-slate-100 bg-white">
        {links.map(({ to, label, description, icon: _Icon, color }) => (
          <Link
            key={to}
            to={to}
            className="flex items-center gap-3 p-4 transition-colors hover:bg-orange-50/50"
          >
            <div
              className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${color}`}
            >
              <_Icon className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold text-slate-800">{label}</h2>
              <p className="mt-0.5 text-xs text-slate-400">{description}</p>
            </div>
            <ChevronRight className="size-4 text-slate-300" />
          </Link>
        ))}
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
      <section className="space-y-3 rounded-2xl border border-slate-100 bg-white p-4">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-700">
          <ShieldCheck className="size-4 text-emerald-500" />
          Data keuangan milikmu
        </h2>
        <p className="text-sm leading-relaxed text-slate-500">
          Catatan keuangan terkait dengan akunmu. Hindari membagikan password
          dan selalu keluar saat menggunakan perangkat bersama.
        </p>
        <Link
          to="/onboarding/1"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-orange-600"
        >
          <CircleHelp className="size-4" />
          Kenali Cashflowy
        </Link>
      </section>
      {user && (
        <Button
          variant="outline"
          className="w-full rounded-full border-red-100 text-red-500 hover:bg-red-50"
          disabled={signingOut}
          onClick={leave}
        >
          <LogOut className="size-4" />
          {signingOut ? "Keluar…" : "Keluar dari Akun"}
        </Button>
      )}
      <p className="text-center text-xs text-slate-400">
        Cashflowy · Keuangan rapi, hidup lebih happy.
      </p>
    </div>
  );
}
