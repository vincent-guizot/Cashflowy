import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  UserRound,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BrandHeader } from "@/components/layout/BrandHeader";
import { EwalletProviderField } from "@/components/forms/EwalletProviderField";
import { ASSETS } from "@/constants/assets";
import googleLogo from "@/assets/images/google-auth-logo.svg";
import { useAuth } from "@/hooks/useAuth";
import { useFinance } from "@/hooks/useFinance";

const emailSchema = z
  .string()
  .trim()
  .email("Masukkan alamat email yang valid.");
const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Masukkan password Anda."),
});
const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Nama minimal 2 karakter."),
    email: emailSchema,
    password: z
      .string()
      .min(8, "Password minimal 8 karakter.")
      .regex(/[A-Za-z]/, "Gunakan setidaknya satu huruf.")
      .regex(/[0-9]/, "Gunakan setidaknya satu angka."),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Konfirmasi password belum sama.",
    path: ["confirmPassword"],
  });
const resetSchema = z.object({ email: emailSchema });
const walletSchema = z.object({
  wallets: z
    .array(
      z.object({
        name: z
          .string()
          .trim()
          .min(1, "Nama wallet wajib diisi.")
          .max(80, "Nama wallet maksimal 80 karakter."),
        openingBalance: z.coerce
          .number()
          .int("Gunakan nominal rupiah bulat.")
          .min(0, "Saldo awal tidak boleh negatif.")
          .max(9_000_000_000_000, "Nominal terlalu besar."),
        kind: z.enum(["cash", "bank", "ewallet"]),
        provider: z.string().max(100).optional(),
      }),
    )
    .min(1, "Tambahkan minimal satu wallet."),
});

function FirebaseNotice({ ready }) {
  if (ready) return null;
  return (
    <div
      role="status"
      className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900"
    >
      Layanan akun belum terhubung. Anda tetap dapat{" "}
      <Link className="font-semibold underline underline-offset-4" to="/">
        menjelajahi aplikasi
      </Link>
      .
    </div>
  );
}

function AuthFrame({
  title,
  description,
  illustration = ASSETS.auth,
  children,
  back = "/onboarding/1",
}) {
  return (
    <section className="relative min-h-full px-5 pt-2 pb-10">
      <BrandHeader
        className="relative z-10 mb-2"
        action={
          <Link
            to={back}
            aria-label="Kembali"
            className="rounded-full p-2 text-slate-600 hover:bg-white"
          >
            <ArrowLeft className="size-5" />
          </Link>
        }
      />
      <div className="pointer-events-none absolute top-20 left-1/2 -z-0 size-64 -translate-x-1/2 rounded-full bg-orange-100/60 blur-3xl" />
      {illustration && (
        <img
          src={illustration}
          alt=""
          className="relative mx-auto h-48 w-full object-contain sm:h-52"
        />
      )}
      <div className="relative mb-7 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
          {title}
        </h1>
        <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-500">
          {description}
        </p>
      </div>
      <div className="relative space-y-5">{children}</div>
    </section>
  );
}

function AuthInput({ id, label, icon: Icon, error, type = "text", ...props }) {
  const [visible, setVisible] = useState(false);
  const password = type === "password";
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-slate-700">
        {label}
      </label>
      <div className="relative">
        {Icon && (
          <Icon
            aria-hidden="true"
            className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-slate-400"
          />
        )}
        <Input
          id={id}
          type={password && visible ? "text" : type}
          className={`${Icon ? "pl-10" : ""} ${password ? "pr-11" : ""} h-12 rounded-xl border-slate-200 bg-white/90`}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          {...props}
        />
        {password && (
          <button
            type="button"
            aria-label={visible ? "Sembunyikan password" : "Tampilkan password"}
            onClick={() => setVisible(!visible)}
            className="absolute top-1 right-1 rounded-lg p-2.5 text-slate-400 hover:text-slate-700"
          >
            {visible ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4" />
            )}
          </button>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-red-600">
          {error.message}
        </p>
      )}
    </div>
  );
}

function LoginOptions({ disabled, showPhone = false }) {
  const { signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  async function connectGoogle() {
    setPending(true);
    try {
      await signInWithGoogle();
      navigate("/");
    } catch (error) {
      toast.error(error.message || "Belum berhasil masuk. Silakan coba lagi.");
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <div className="flex items-center gap-3 text-xs text-slate-400">
        <span className="h-px flex-1 bg-slate-200" />
        atau lanjutkan dengan
        <span className="h-px flex-1 bg-slate-200" />
      </div>
      <div
        className={showPhone ? "grid gap-4 min-[380px]:grid-cols-2" : "grid"}
      >
        <Button
          type="button"
          variant="outline"
          className="h-11 rounded-xl bg-white"
          disabled={disabled || pending}
          onClick={connectGoogle}
        >
          <img src={googleLogo} alt="" className="size-5 shrink-0" />
          {pending ? "Menghubungkan…" : "Google"}
        </Button>
        {showPhone && (
          <div className="relative">
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full rounded-xl bg-slate-50 text-slate-600 disabled:opacity-75"
              aria-describedby="phone-coming-soon"
              disabled
            >
              <Phone aria-hidden="true" className="size-5 shrink-0" />
              Nomor Telepon
            </Button>
            <Badge
              id="phone-coming-soon"
              variant="outline"
              className="pointer-events-none absolute -top-2 right-2 border-amber-200 bg-amber-50 text-[10px] leading-none font-semibold text-amber-900"
            >
              Coming Soon
            </Badge>
          </div>
        )}
      </div>
    </>
  );
}

export function LoginPage() {
  const { user, ready, loading, signIn } = useAuth();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  if (user) return <Navigate to="/" replace />;
  async function submit(values) {
    try {
      await signIn(values.email, values.password);
      navigate("/");
    } catch (error) {
      setError("root", {
        message: error.message || "Email atau password belum sesuai.",
      });
    }
  }
  return (
    <AuthFrame
      title="Masuk ke Akunmu"
      description="Kelola keuanganmu dengan lebih mudah bersama Cashflowy."
    >
      <FirebaseNotice ready={ready} />
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        <AuthInput
          id="login-email"
          label="Email"
          icon={Mail}
          type="email"
          placeholder="nama@email.com"
          autoComplete="email"
          {...register("email")}
          error={errors.email}
        />
        <AuthInput
          id="login-password"
          label="Password"
          icon={LockKeyhole}
          type="password"
          placeholder="Masukkan password"
          autoComplete="current-password"
          {...register("password")}
          error={errors.password}
        />
        <div className="text-right">
          <Link
            to="/forgot-password"
            className="text-sm font-semibold text-orange-600 hover:underline"
          >
            Lupa password?
          </Link>
        </div>
        {errors.root && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 p-3 text-sm text-red-600"
          >
            {errors.root.message}
          </p>
        )}
        <Button
          className="h-12 w-full rounded-full font-bold"
          disabled={!ready || loading || isSubmitting}
        >
          {isSubmitting ? "Sedang masuk…" : "Masuk"}
          <ArrowRight className="size-4" />
        </Button>
      </form>
      <LoginOptions disabled={!ready || loading || isSubmitting} showPhone />
      <p className="text-center text-sm text-slate-500">
        Belum punya akun?{" "}
        <Link to="/register" className="font-bold text-orange-600">
          Daftar Sekarang
        </Link>
      </p>
      <p className="flex items-center justify-center gap-1.5 text-xs text-slate-400">
        <ShieldCheck className="size-3.5" />
        Langkah kecil untuk keuangan yang lebih baik.
      </p>
    </AuthFrame>
  );
}

export function RegisterPage() {
  const { user, ready, loading, signUp } = useAuth();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });
  if (user) return <Navigate to="/setup" replace />;
  async function submit(values) {
    try {
      await signUp(values.name, values.email, values.password);
      navigate("/setup");
    } catch (error) {
      setError("root", {
        message: error.message || "Akun belum berhasil dibuat.",
      });
    }
  }
  return (
    <AuthFrame
      title="Buat Akun Baru"
      description="Mulai perjalanan keuangan yang lebih teratur, satu langkah setiap hari."
      back="/login"
    >
      <FirebaseNotice ready={ready} />
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        <AuthInput
          id="register-name"
          label="Nama lengkap"
          icon={UserRound}
          placeholder="Nama kamu"
          autoComplete="name"
          {...register("name")}
          error={errors.name}
        />
        <AuthInput
          id="register-email"
          label="Email"
          icon={Mail}
          type="email"
          placeholder="nama@email.com"
          autoComplete="email"
          {...register("email")}
          error={errors.email}
        />
        <AuthInput
          id="register-password"
          label="Password"
          icon={LockKeyhole}
          type="password"
          placeholder="Minimal 8 karakter, huruf dan angka"
          autoComplete="new-password"
          {...register("password")}
          error={errors.password}
        />
        <AuthInput
          id="register-confirm"
          label="Konfirmasi password"
          icon={LockKeyhole}
          type="password"
          placeholder="Ulangi password"
          autoComplete="new-password"
          {...register("confirmPassword")}
          error={errors.confirmPassword}
        />
        {errors.root && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 p-3 text-sm text-red-600"
          >
            {errors.root.message}
          </p>
        )}
        <Button
          className="h-12 w-full rounded-full font-bold"
          disabled={!ready || loading || isSubmitting}
        >
          {isSubmitting ? "Membuat akun…" : "Daftar"}
          <ArrowRight className="size-4" />
        </Button>
      </form>
      <LoginOptions disabled={!ready || loading || isSubmitting} />
      <p className="text-center text-sm text-slate-500">
        Sudah punya akun?{" "}
        <Link to="/login" className="font-bold text-orange-600">
          Masuk Sekarang
        </Link>
      </p>
    </AuthFrame>
  );
}

export function ForgotPasswordPage() {
  const { ready, resetPassword } = useAuth();
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetSchema),
    defaultValues: { email: "" },
  });
  async function submit(values) {
    try {
      await resetPassword(values.email);
      setSent(true);
    } catch (error) {
      setError("root", {
        message:
          error.message || "Permintaan reset belum berhasil. Coba lagi nanti.",
      });
    }
  }
  return (
    <AuthFrame
      title={sent ? "Cek Inbox Kamu" : "Lupa Password?"}
      description={
        sent
          ? "Jika email terdaftar, tautan untuk mengatur ulang password akan dikirim. Periksa juga folder spam."
          : "Tidak apa-apa. Masukkan emailmu dan kami akan membantu mengatur ulang password."
      }
      back="/login"
    >
      <FirebaseNotice ready={ready} />
      {sent ? (
        <div role="status" className="space-y-5 text-center">
          <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <Check className="size-8" />
          </div>
          <Button className="h-12 w-full rounded-full" asChild>
            <Link to="/login">Kembali ke Login</Link>
          </Button>
          <button
            className="text-sm font-semibold text-orange-600"
            onClick={() => setSent(false)}
          >
            Gunakan email lain
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(submit)} className="space-y-5" noValidate>
          <AuthInput
            id="reset-email"
            label="Email terdaftar"
            icon={Mail}
            type="email"
            placeholder="nama@email.com"
            autoComplete="email"
            {...register("email")}
            error={errors.email}
          />
          {errors.root && (
            <p role="alert" className="text-sm text-red-600">
              {errors.root.message}
            </p>
          )}
          <Button
            className="h-12 w-full rounded-full font-bold"
            disabled={!ready || isSubmitting}
          >
            {isSubmitting ? "Mengirim…" : "Kirim Link Reset"}
            <ArrowRight className="size-4" />
          </Button>
        </form>
      )}
      <p className="text-center text-sm text-slate-500">
        Ingat password?{" "}
        <Link to="/login" className="font-bold text-orange-600">
          Masuk Sekarang
        </Link>
      </p>
    </AuthFrame>
  );
}

export function SetupPage() {
  const { user } = useAuth();
  const { wallets, canWrite, saveRecord } = useFinance();
  const navigate = useNavigate();
  const [saveError, setSaveError] = useState("");
  const [setupStarted, setSetupStarted] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(walletSchema),
    defaultValues: {
      wallets: [{ name: "Tunai", openingBalance: 0, kind: "cash" }],
    },
  });
  const { fields, append, remove } = useFieldArray({
    control,
    name: "wallets",
  });
  const walletRows = useWatch({ control, name: "wallets" });
  async function submit(values) {
    setSetupStarted(true);
    setSaveError("");
    try {
      // Each wallet receives a stable ID so a retried setup does not duplicate it.
      for (let index = 0; index < values.wallets.length; index += 1) {
        const { provider, ...wallet } = values.wallets[index];
        await saveRecord("wallets", {
          ...wallet,
          ...(wallet.kind === "ewallet" && provider ? { provider } : {}),
          id: `setup-wallet-${index}`,
          color: ["#ff913d", "#40ace3", "#a779e9"][index % 3],
        });
      }
      toast.success("Wallet awal berhasil disimpan.");
      navigate("/");
    } catch (error) {
      setSaveError(
        error.message || "Wallet belum berhasil disimpan. Silakan coba lagi.",
      );
    }
  }
  return (
    <AuthFrame
      title="Atur Setup Awal"
      description="Tambahkan wallet dan saldo awalmu. Mulai dengan yang paling sering kamu gunakan."
      illustration={ASSETS.setup}
      back="/profile"
    >
      <div className="flex items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50 p-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-500">
          <Wallet className="size-5" />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-800">Rupiah Indonesia</p>
          <p className="text-xs text-slate-500">Mata uang utama · IDR (Rp)</p>
        </div>
      </div>
      {!canWrite && (
        <div
          role="status"
          className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900"
        >
          {user ? (
            "Layanan data belum tersedia."
          ) : (
            <>
              Masuk terlebih dahulu untuk menyimpan wallet.{" "}
              <Link to="/login" className="font-semibold underline">
                Masuk
              </Link>
            </>
          )}
        </div>
      )}
      {wallets.length > 0 && !setupStarted ? (
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-800">
          Kamu sudah memiliki {wallets.length} wallet. Kelola wallet yang ada
          atau tambahkan wallet baru melalui{" "}
          <Link to="/wallets" className="font-bold underline">
            halaman Wallet
          </Link>
          .
          <Button className="mt-4 w-full rounded-full" asChild>
            <Link to="/">Lanjut ke Dashboard</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
          {fields.map((field, index) => (
            <fieldset
              key={field.id}
              className="space-y-3 rounded-2xl border border-orange-100 bg-white p-4"
            >
              <legend className="px-1 text-sm font-bold text-slate-700">
                Wallet {index + 1}
              </legend>
              <div className="flex gap-2">
                <div className="flex-1">
                  <AuthInput
                    id={`wallet-name-${index}`}
                    label="Nama wallet"
                    placeholder="Misalnya Tunai, BCA, GoPay"
                    {...register(`wallets.${index}.name`)}
                    error={errors.wallets?.[index]?.name}
                  />
                </div>
                {fields.length > 1 && (
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    aria-label={`Hapus wallet ${index + 1}`}
                    className="mt-7 self-start rounded-xl p-3 text-red-400 hover:bg-red-50"
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor={`wallet-kind-${index}`}
                    className="text-sm font-semibold text-slate-700"
                  >
                    Jenis
                  </label>
                  <select
                    id={`wallet-kind-${index}`}
                    {...register(`wallets.${index}.kind`)}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="cash">Tunai</option>
                    <option value="bank">Bank</option>
                    <option value="ewallet">E-wallet</option>
                  </select>
                </div>
                <AuthInput
                  id={`wallet-balance-${index}`}
                  label="Saldo awal (Rp)"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  step="1"
                  {...register(`wallets.${index}.openingBalance`)}
                  error={errors.wallets?.[index]?.openingBalance}
                />
              </div>
              {walletRows?.[index]?.kind === "ewallet" && (
                <EwalletProviderField
                  registration={register(`wallets.${index}.provider`)}
                />
              )}
            </fieldset>
          ))}
          <Button
            type="button"
            variant="outline"
            className="w-full rounded-xl"
            disabled={isSubmitting || fields.length >= 10}
            onClick={() =>
              append({ name: "", openingBalance: 0, kind: "bank" })
            }
          >
            <Plus className="size-4" />
            Tambah Wallet
          </Button>
          {saveError && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 p-3 text-sm text-red-600"
            >
              {saveError}
            </p>
          )}
          <Button
            className="h-12 w-full rounded-full font-bold"
            disabled={!canWrite || isSubmitting}
          >
            {isSubmitting ? "Menyimpan…" : "Simpan & Mulai"}
            <ArrowRight className="size-4" />
          </Button>
        </form>
      )}
      <Link
        to="/"
        className="block text-center text-sm font-semibold text-slate-500"
      >
        Atur nanti
      </Link>
    </AuthFrame>
  );
}
