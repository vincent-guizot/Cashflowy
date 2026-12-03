import { Link, Navigate, useParams } from "react-router-dom";
import { motion as Motion, useReducedMotion } from "motion/react";
import { ArrowRight, ChevronLeft, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/shared";
import { ASSETS } from "@/constants/assets";

const steps = [
  {
    eyebrow: "SEMUA DALAM GENGGAMAN",
    title: "Kelola Keuangan Lebih Mudah",
    description:
      "Catat pemasukan, pengeluaran, dan pantau saldo dengan praktis dalam satu aplikasi.",
    accent: "blue",
  },
  {
    eyebrow: "KENALI KEBIASAANMU",
    title: "Pantau Setiap Pengeluaran",
    description:
      "Ketahui ke mana uangmu pergi melalui kategori yang rapi dan laporan yang mudah dipahami.",
    accent: "orange",
  },
  {
    eyebrow: "LANGKAH KECIL, TUJUAN BESAR",
    title: "Capai Tujuan Finansialmu",
    description:
      "Buat target tabungan, atur anggaran, dan wujudkan rencana keuanganmu bersama Cashflowy.",
    accent: "yellow",
  },
];

export function SplashPage() {
  const reduceMotion = useReducedMotion();
  return (
    <section className="relative flex min-h-[740px] flex-col items-center justify-center overflow-hidden px-7 py-14 text-center">
      <div className="absolute -top-16 -left-20 size-56 rounded-full bg-sky-100/80" />
      <div className="absolute -right-20 -bottom-28 size-80 rounded-full bg-orange-100" />
      <Motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative flex w-full flex-col items-center"
      >
        <Brand className="mb-4 w-64" />
        <p className="text-sm font-medium tracking-wide text-slate-500">
          Keuangan rapi, hidup lebih happy.
        </p>
        <img
          src={ASSETS.splash}
          alt="Ilustrasi wallet dan pertumbuhan keuangan"
          className="my-10 h-72 w-full object-contain"
        />
        <h1 className="text-3xl leading-tight font-extrabold tracking-tight text-slate-900">
          Uangmu, ceritamu.
          <br />
          Kelola dengan mudah.
        </h1>
        <p className="mt-3 mb-8 max-w-xs text-sm leading-relaxed text-slate-500">
          Teman kecil untuk kebiasaan finansial yang lebih baik, setiap hari.
        </p>
        <Button className="h-12 w-full rounded-full font-bold" asChild>
          <Link to="/onboarding/1">
            Mulai Sekarang
            <ArrowRight className="size-4" />
          </Link>
        </Button>
        <Link to="/login" className="mt-5 text-sm text-slate-500">
          Sudah punya akun?{" "}
          <span className="font-bold text-orange-600">Masuk</span>
        </Link>
        <p className="mt-10 flex items-center gap-1.5 text-xs text-slate-400">
          <ShieldCheck className="size-3.5" />
          Langkah pertama untuk keuangan lebih terarah
        </p>
      </Motion.div>
    </section>
  );
}

export function OnboardingPage() {
  const { step = "1" } = useParams();
  const index = Number(step) - 1;
  const reduceMotion = useReducedMotion();
  if (!Number.isInteger(index) || index < 0 || index >= steps.length)
    return <Navigate to="/onboarding/1" replace />;
  const item = steps[index];
  return (
    <section className="relative flex min-h-[740px] flex-col overflow-hidden px-7 pt-7 pb-9">
      <div className="flex items-center justify-between">
        <Brand className="w-32" />
        <Link
          to="/login"
          className="rounded-full px-3 py-2 text-sm font-medium text-slate-500 hover:bg-white"
        >
          Lewati
        </Link>
      </div>
      <Motion.div
        key={step}
        initial={reduceMotion ? false : { opacity: 0, x: 18 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-1 flex-col items-center text-center"
      >
        <div className="relative mt-6 flex min-h-72 w-full items-center justify-center">
          <div
            className={`absolute size-64 rounded-full ${item.accent === "blue" ? "bg-sky-100/60" : item.accent === "orange" ? "bg-orange-100/70" : "bg-amber-100/70"}`}
          />
          <img
            src={ASSETS.onboarding[index]}
            alt=""
            className="relative h-72 w-full object-contain"
          />
        </div>
        <p className="mt-8 mb-3 text-[11px] font-bold tracking-[.15em] text-orange-500">
          {item.eyebrow}
        </p>
        <h1 className="max-w-xs text-[2rem] leading-[1.18] font-extrabold tracking-tight text-slate-900">
          {item.title}
        </h1>
        <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-500">
          {item.description}
        </p>
        <nav
          aria-label="Langkah pengenalan"
          className="my-7 flex items-center gap-2"
        >
          {steps.map((_, dot) => (
            <Link
              key={dot}
              to={`/onboarding/${dot + 1}`}
              aria-label={`Langkah ${dot + 1}`}
              aria-current={dot === index ? "step" : undefined}
              className="flex size-7 items-center justify-center"
            >
              <span
                className={`block h-2 rounded-full transition-all ${dot === index ? "w-6 bg-orange-500" : "w-2 bg-slate-200"}`}
              />
            </Link>
          ))}
        </nav>
      </Motion.div>
      <Button className="relative h-12 w-full rounded-full font-bold" asChild>
        <Link to={index === 2 ? "/register" : `/onboarding/${index + 2}`}>
          {index === 2 ? "Mulai Sekarang" : "Selanjutnya"}
          <ArrowRight className="size-4" />
        </Link>
      </Button>
      <div className="mt-4 flex h-8 justify-center">
        {index > 0 && (
          <Link
            to={`/onboarding/${index}`}
            className="flex items-center gap-1 text-sm text-slate-400"
          >
            <ChevronLeft className="size-4" />
            Sebelumnya
          </Link>
        )}
      </div>
    </section>
  );
}
