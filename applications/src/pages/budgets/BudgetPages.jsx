import { createElement, useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  Bell,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock3,
  Copy,
  LayoutTemplate,
  Plus,
  Save,
  Settings2,
  ShieldCheck,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  BrandHeader,
  CategoryIcon,
  EmptyState,
  Field,
  MonthPicker,
  PageHeader,
  StatCard,
  TransactionList,
} from "@/components/shared";
import { ASSETS } from "@/constants/assets";
import { CATEGORIES } from "@/constants/finance";
import { formatMoney } from "@/helpers/format";
import { budgetSpent, monthKey } from "@/helpers/finance";
import { useFinance } from "@/hooks/useFinance";

const budgetSchema = z.object({
  name: z.string().trim().min(2, "Nama budget minimal 2 karakter.").max(80),
  categoryId: z.string().min(1, "Pilih kategori."),
  amount: z.coerce
    .number()
    .int("Gunakan nominal rupiah bulat.")
    .positive("Nominal harus lebih dari nol.")
    .max(9_000_000_000_000, "Nominal terlalu besar."),
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Pilih periode yang valid."),
  alertThreshold: z.coerce
    .number()
    .int()
    .min(1, "Minimal 1%.")
    .max(100, "Maksimal 100%."),
  notifications: z.boolean(),
});
const settingsSchema = z.object({
  budgetAlertThreshold: z.coerce.number().int().min(1).max(100),
  budgetNotifications: z.boolean(),
  budgetMonthlySummary: z.boolean(),
});
const monthLabel = (month) =>
  new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(
    new Date(`${month}-01T12:00:00`),
  );
const percent = (spent, amount) => (amount > 0 ? (spent / amount) * 100 : 0);
const formatPercent = (value) =>
  `${value.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
const statusOf = (budget, spent) =>
  spent >= budget.amount
    ? "Melebihi batas"
    : percent(spent, budget.amount) >= (budget.alertThreshold || 80)
      ? "Mendekati batas"
      : "Aman";

function Section({ title, children, action }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="border-l-4 border-orange-400 pl-2.5 text-base font-bold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function BudgetLinks() {
  return (
    <div className="grid grid-cols-3 gap-2">
      {[
        { to: "/budgets/alerts", label: "Peringatan", Icon: Bell },
        { to: "/budgets/history", label: "Riwayat", Icon: Clock3 },
        { to: "/budgets/calendar", label: "Kalender", Icon: CalendarDays },
        { to: "/budgets/templates", label: "Template", Icon: LayoutTemplate },
        { to: "/budgets/settings", label: "Pengaturan", Icon: Settings2 },
      ].map(({ to, label, ...item }) => (
        <Link
          key={to}
          to={to}
          className="flex flex-col items-center gap-2 rounded-2xl border border-orange-100 bg-white/80 px-2 py-3 text-xs font-medium text-slate-600 transition hover:bg-orange-50"
        >
          {createElement(item.Icon, { className: "size-5 text-orange-500" })}
          {label}
        </Link>
      ))}
    </div>
  );
}

function BudgetRow({ budget, transactions }) {
  const spent = budgetSpent(budget, transactions);
  const ratio = percent(spent, budget.amount);
  const status = statusOf(budget, spent);
  const color =
    ratio >= 100
      ? "bg-rose-400"
      : ratio >= (budget.alertThreshold || 80)
        ? "bg-orange-400"
        : "bg-emerald-400";
  return (
    <Link
      to={`/budgets/${budget.id}/edit`}
      className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-white p-3.5 transition hover:border-orange-200"
    >
      <CategoryIcon categoryId={budget.categoryId} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <h3 className="min-w-0 text-sm leading-snug font-bold break-words">
            {budget.name}
          </h3>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${ratio >= 100 ? "bg-rose-50 text-rose-600" : ratio >= (budget.alertThreshold || 80) ? "bg-orange-50 text-orange-600" : "bg-emerald-50 text-emerald-700"}`}
          >
            {status}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          {formatMoney(spent)} / {formatMoney(budget.amount)}
        </p>
        <div className="mt-2 flex items-center gap-2">
          <div
            role="progressbar"
            aria-label={`Penggunaan ${budget.name}`}
            aria-valuenow={Math.min(Math.round(ratio), 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"
          >
            <div
              className={`h-full rounded-full ${color}`}
              style={{ width: `${Math.min(ratio, 100)}%` }}
            />
          </div>
          <span className="text-xs font-semibold">{formatPercent(ratio)}</span>
        </div>
      </div>
    </Link>
  );
}

function UsageSummary({ budgets, transactions }) {
  const amount = budgets.reduce((sum, row) => sum + row.amount, 0);
  const spent = budgets.reduce(
    (sum, row) => sum + budgetSpent(row, transactions),
    0,
  );
  const ratio = percent(spent, amount);
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        <StatCard
          label="Total budget"
          value={formatMoney(amount)}
          tone="blue"
        />
        <StatCard label="Terpakai" value={formatMoney(spent)} tone="green" />
        <StatCard
          label="Sisa budget"
          value={formatMoney(amount - spent)}
          tone={spent > amount ? "red" : "orange"}
        />
      </div>
      <Card>
        <CardContent className="flex items-center gap-5 pt-5">
          <div
            className="relative flex size-28 shrink-0 items-center justify-center rounded-full"
            role="img"
            aria-label={`${formatPercent(ratio)} budget terpakai`}
            style={{
              background: `conic-gradient(${ratio > 100 ? "#FB7185" : "#6AC68C"} ${Math.min(ratio, 100) * 3.6}deg, #F1F2F4 0deg)`,
            }}
          >
            <div className="flex size-21 flex-col items-center justify-center rounded-full bg-white">
              <strong className="text-xl">{formatPercent(ratio)}</strong>
              <span className="text-xs text-slate-500">Terpakai</span>
            </div>
          </div>
          <div className="min-w-0 space-y-3">
            <h2 className="font-bold">Ruang untuk rencanamu</h2>
            <p className="text-xs leading-relaxed text-slate-500">
              {amount
                ? spent > amount
                  ? "Penggunaanmu sudah melewati budget. Tinjau kategori yang perlu disesuaikan."
                  : "Pantau pengeluaran agar kebutuhan tetap terpenuhi dan tujuanmu tetap dekat."
                : "Mulai dengan satu kategori untuk membangun kebiasaan keuangan yang lebih baik."}
            </p>
          </div>
        </CardContent>
      </Card>
    </>
  );
}

export function BudgetOverviewPage() {
  const { budgets, transactions } = useFinance();
  const [month, setMonth] = useState(monthKey(new Date()));
  const rows = budgets.filter((budget) => budget.month === month);
  return (
    <div className="space-y-5">
      <PageHeader
        title="Budget bulanan"
        subtitle="Atur rencana, nikmati hidup dengan lebih tenang."
        illustration={ASSETS.budget}
      />
      <div className="flex items-center justify-between gap-3">
        <MonthPicker value={month} onChange={setMonth} />
        <Button asChild size="sm">
          <Link to={`/budgets/new?month=${month}`}>
            <Plus className="size-4" />
            Budget
          </Link>
        </Button>
      </div>
      <UsageSummary budgets={rows} transactions={transactions} />
      <Section title="Budget per kategori">
        {rows.length ? (
          <div className="space-y-2">
            {rows.map((budget) => (
              <BudgetRow
                key={budget.id}
                budget={budget}
                transactions={transactions}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Rencanakan budget pertamamu"
            description="Beri batas yang nyaman untuk makan, transportasi, dan kebutuhan lainnya."
            action={
              <Button asChild>
                <Link to="/budgets/new">
                  <Plus className="size-4" />
                  Buat budget
                </Link>
              </Button>
            }
          />
        )}
      </Section>
      <BudgetLinks />
    </div>
  );
}

export function BudgetFormPage() {
  const { id } = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const {
    budgets,
    transactions,
    profile,
    canWrite,
    isLoading,
    saveRecord,
    removeRecord,
  } = useFinance();
  const [deleting, setDeleting] = useState(false);
  const existing = budgets.find((budget) => budget.id === id);
  const categories = CATEGORIES.filter(
    (category) => category.type !== "income" && category.type !== "transfer",
  );
  const form = useForm({
    resolver: zodResolver(budgetSchema),
    defaultValues: {
      name: search.get("name") || "",
      categoryId: search.get("categoryId") || "",
      amount: "",
      month: search.get("month") || monthKey(new Date()),
      alertThreshold: profile?.budgetAlertThreshold || 80,
      notifications: profile?.budgetNotifications ?? true,
    },
  });
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = form;
  useEffect(() => {
    if (existing)
      reset({
        name: existing.name,
        categoryId: existing.categoryId,
        amount: existing.amount,
        month: existing.month,
        alertThreshold: existing.alertThreshold || 80,
        notifications: existing.notifications ?? true,
      });
  }, [existing, reset]);
  const submit = async (values) => {
    if (
      budgets.some(
        (row) =>
          row.id !== id &&
          row.month === values.month &&
          row.categoryId === values.categoryId,
      )
    ) {
      form.setError("categoryId", {
        message: "Kategori ini sudah memiliki budget pada bulan tersebut.",
      });
      return;
    }
    try {
      await saveRecord("budgets", { ...values, ...(id ? { id } : {}) });
      toast.success(
        id ? "Budget berhasil diperbarui." : "Budget berhasil dibuat.",
      );
      navigate("/budgets");
    } catch (error) {
      toast.error(error.message);
    }
  };
  const remove = async () => {
    if (
      !window.confirm(
        `Hapus budget ${existing?.name}? Transaksi tetap tersimpan.`,
      )
    )
      return;
    setDeleting(true);
    try {
      await removeRecord("budgets", id);
      toast.success("Budget dihapus.");
      navigate("/budgets");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setDeleting(false);
    }
  };
  if (id && !existing && !isLoading)
    return (
      <div className="space-y-5 pt-2">
        <BrandHeader />
        <EmptyState
          title="Budget tidak ditemukan"
          description="Budget mungkin sudah dihapus atau belum tersedia pada akun ini."
          action={
            <Button asChild>
              <Link to="/budgets">Kembali ke budget</Link>
            </Button>
          }
        />
      </div>
    );
  return (
    <div className="space-y-5">
      <PageHeader
        title={id ? "Edit budget" : "Tambah budget"}
        subtitle="Buat batas yang realistis untuk kebutuhanmu."
        illustration={id ? ASSETS.budgetEdit : ASSETS.budgetAdd}
      />
      {existing && (
        <UsageSummary budgets={[existing]} transactions={transactions} />
      )}
      <Card>
        <CardContent className="pt-5">
          <form onSubmit={handleSubmit(submit)} className="space-y-4">
            <Field label="Nama budget" error={errors.name?.message}>
              <Input
                placeholder="Contoh: Makan sehari-hari"
                {...register("name")}
              />
            </Field>
            <Field label="Kategori" error={errors.categoryId?.message}>
              <select className="form-select" {...register("categoryId")}>
                <option value="">Pilih kategori</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Periode" error={errors.month?.message}>
              <Controller
                name="month"
                control={control}
                render={({ field }) => (
                  <MonthPicker
                    {...field}
                    className="w-full"
                    required
                    aria-label="Periode"
                    aria-invalid={!!errors.month}
                  />
                )}
              />
            </Field>
            <Field label="Nominal budget (Rp)" error={errors.amount?.message}>
              <Input
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                placeholder="0"
                {...register("amount")}
              />
            </Field>
            <div className="rounded-2xl bg-sky-50 p-3.5 text-xs leading-relaxed text-sky-800">
              Mulai dari kebutuhan rutinmu. Budget dapat disesuaikan saat
              rencanamu berubah.
            </div>
            <h2 className="font-bold">Pengaturan peringatan</h2>
            <label className="flex items-center justify-between gap-3 text-sm">
              <span>Tampilkan peringatan budget</span>
              <input
                className="size-5 accent-orange-500"
                type="checkbox"
                {...register("notifications")}
              />
            </label>
            <Field
              label="Batas peringatan (%)"
              error={errors.alertThreshold?.message}
            >
              <Input
                type="number"
                min="1"
                max="100"
                {...register("alertThreshold")}
              />
            </Field>
            <p className="text-xs text-slate-500">
              Peringatan ditampilkan di halaman budget ketika pemakaian mencapai
              batas.
            </p>
            {!canWrite && (
              <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                Masuk ke akun dengan Firebase yang sudah dikonfigurasi untuk
                menyimpan budget.
              </p>
            )}
            <Button
              type="submit"
              className="w-full"
              disabled={!canWrite || isSubmitting || deleting}
            >
              <Save className="size-4" />
              {isSubmitting ? "Menyimpan…" : "Simpan budget"}
            </Button>
            {id && (
              <Button
                type="button"
                variant="destructive"
                className="w-full"
                disabled={!canWrite || deleting || isSubmitting}
                onClick={remove}
              >
                <Trash2 className="size-4" />
                {deleting ? "Menghapus…" : "Hapus budget"}
              </Button>
            )}
            <Button asChild variant="ghost" className="w-full">
              <Link to="/budgets">Batalkan</Link>
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export function BudgetAlertsPage() {
  const { budgets, transactions } = useFinance();
  const month = monthKey(new Date());
  const active = budgets.filter((budget) => budget.month === month);
  const alerts = active.filter(
    (budget) =>
      budget.notifications !== false &&
      percent(budgetSpent(budget, transactions), budget.amount) >=
        (budget.alertThreshold || 80),
  );
  return (
    <div className="space-y-5">
      <PageHeader
        title="Peringatan budget"
        subtitle="Pengingat kecil agar rencana tetap terkendali."
        illustration={ASSETS.budgetAlerts}
      />
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          label="Perlu perhatian"
          value={`${alerts.length} kategori`}
          tone="orange"
        />
        <StatCard
          label="Budget aktif"
          value={`${active.length} kategori`}
          tone="blue"
        />
      </div>
      {alerts.length ? (
        alerts.map((budget) => (
          <Card key={budget.id}>
            <CardContent className="space-y-3 pt-5">
              <div className="flex items-center gap-3">
                <CircleAlert className="size-5 text-orange-500" />
                <h2 className="font-bold">
                  {statusOf(budget, budgetSpent(budget, transactions))}
                </h2>
              </div>
              <BudgetRow budget={budget} transactions={transactions} />
            </CardContent>
          </Card>
        ))
      ) : (
        <EmptyState
          title="Belum ada peringatan"
          description="Peringatan muncul ketika penggunaan kategori mencapai batas yang kamu tetapkan."
        />
      )}
      <Button asChild variant="outline" className="w-full">
        <Link to="/budgets/settings">
          <Settings2 className="size-4" />
          Atur peringatan
        </Link>
      </Button>
    </div>
  );
}

export function BudgetHistoryPage() {
  const { budgets, transactions } = useFinance();
  const months = [...new Set(budgets.map((budget) => budget.month))]
    .sort()
    .reverse();
  return (
    <div className="space-y-5">
      <PageHeader
        title="Riwayat budget"
        subtitle="Belajar dari perjalanan keuanganmu."
        illustration={ASSETS.budgetHistory}
      />
      {months.length ? (
        months.map((month) => {
          const rows = budgets.filter((budget) => budget.month === month);
          return (
            <Section title={monthLabel(month)} key={month}>
              <div className="space-y-2">
                {rows.map((budget) => (
                  <BudgetRow
                    budget={budget}
                    transactions={transactions}
                    key={budget.id}
                  />
                ))}
              </div>
            </Section>
          );
        })
      ) : (
        <EmptyState
          title="Perjalananmu baru dimulai"
          description="Budget yang kamu buat akan tersusun di sini berdasarkan bulan."
          action={
            <Button asChild>
              <Link to="/budgets/new">Buat budget pertama</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}

export function BudgetCalendarPage() {
  const { transactions, budgets } = useFinance();
  const [month, setMonth] = useState(monthKey(new Date()));
  const [selected, setSelected] = useState("");
  const start = new Date(`${month}-01T12:00:00`);
  const length = new Date(
    start.getFullYear(),
    start.getMonth() + 1,
    0,
  ).getDate();
  const offset = (start.getDay() + 6) % 7;
  const rows = budgets.filter((budget) => budget.month === month);
  const dayRows = transactions.filter(
    (transaction) => transaction.date?.slice(0, 10) === selected,
  );
  const navigateMonth = (delta) => {
    const date = new Date(start.getFullYear(), start.getMonth() + delta, 1);
    setMonth(monthKey(date));
    setSelected("");
  };
  return (
    <div className="space-y-5">
      <PageHeader
        title="Kalender budget"
        subtitle="Lihat aktivitas keuangan dari hari ke hari."
        illustration={ASSETS.budgetCalendar}
      />
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Bulan sebelumnya"
          onClick={() => navigateMonth(-1)}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <MonthPicker
          value={month}
          onChange={(value) => {
            setMonth(value);
            setSelected("");
          }}
        />
        <Button
          variant="ghost"
          size="icon"
          aria-label="Bulan berikutnya"
          onClick={() => navigateMonth(1)}
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>
      <Card>
        <CardContent className="pt-5">
          <div className="grid grid-cols-7 gap-1 text-center">
            {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((day) => (
              <span
                className="pb-2 text-xs font-semibold text-slate-500"
                key={day}
              >
                {day}
              </span>
            ))}
            {Array.from({ length: offset }, (_, index) => (
              <span key={`empty-${index}`} />
            ))}
            {Array.from({ length }, (_, index) => {
              const day = index + 1;
              const date = `${month}-${String(day).padStart(2, "0")}`;
              const expenses = transactions.filter(
                (row) =>
                  row.type === "expense" && row.date?.slice(0, 10) === date,
              );
              return (
                <button
                  type="button"
                  key={date}
                  aria-pressed={selected === date}
                  aria-label={`${day} ${monthLabel(month)}, ${expenses.length} pengeluaran`}
                  onClick={() => setSelected(date)}
                  className={`relative flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition ${selected === date ? "bg-orange-500 font-bold text-white" : "hover:bg-orange-50"}`}
                >
                  {day}
                  <span
                    className={`mt-1 size-1 rounded-full ${expenses.length ? (selected === date ? "bg-white" : "bg-orange-400") : "bg-transparent"}`}
                  />
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>
      {selected && (
        <Section
          title={`Transaksi ${new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long" }).format(new Date(`${selected}T12:00:00`))}`}
        >
          <TransactionList
            transactions={dayRows}
            emptyTitle="Tidak ada transaksi pada tanggal ini"
          />
        </Section>
      )}
      <Section title="Budget bulan ini">
        {rows.length ? (
          rows.map((budget) => (
            <BudgetRow
              key={budget.id}
              budget={budget}
              transactions={transactions}
            />
          ))
        ) : (
          <EmptyState
            title="Belum ada budget bulan ini"
            description="Pilih bulan lain atau tambahkan budget baru."
          />
        )}
      </Section>
    </div>
  );
}

export function BudgetSettingsPage() {
  const { profile, canWrite, saveRecord } = useFinance();
  const {
    register,
    reset,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      budgetAlertThreshold: profile?.budgetAlertThreshold || 80,
      budgetNotifications: profile?.budgetNotifications ?? true,
      budgetMonthlySummary: profile?.budgetMonthlySummary ?? true,
    },
  });
  useEffect(() => {
    reset({
      budgetAlertThreshold: profile?.budgetAlertThreshold || 80,
      budgetNotifications: profile?.budgetNotifications ?? true,
      budgetMonthlySummary: profile?.budgetMonthlySummary ?? true,
    });
  }, [
    profile?.budgetAlertThreshold,
    profile?.budgetNotifications,
    profile?.budgetMonthlySummary,
    reset,
  ]);
  const submit = async (values) => {
    try {
      await saveRecord("profile", { id: "settings", ...values });
      toast.success("Preferensi budget disimpan.");
    } catch (error) {
      toast.error(error.message);
    }
  };
  return (
    <div className="space-y-5">
      <PageHeader
        title="Pengaturan budget"
        subtitle="Sesuaikan pengingat dengan kebiasaanmu."
        illustration={ASSETS.budgetSettings}
      />
      <Card>
        <CardContent className="pt-5">
          <form className="space-y-5" onSubmit={handleSubmit(submit)}>
            <h2 className="font-bold">Preferensi budget baru</h2>
            <label className="flex items-start justify-between gap-3 text-sm">
              <span>
                <strong className="block font-medium">
                  Peringatan penggunaan
                </strong>
                <span className="mt-1 block text-xs text-slate-500">
                  Tampilkan status saat penggunaan mendekati batas.
                </span>
              </span>
              <input
                type="checkbox"
                className="mt-1 size-5 shrink-0 accent-orange-500"
                {...register("budgetNotifications")}
              />
            </label>
            <Field
              label="Batas peringatan default (%)"
              error={errors.budgetAlertThreshold?.message}
            >
              <Input
                type="number"
                min="1"
                max="100"
                {...register("budgetAlertThreshold")}
              />
            </Field>
            <label className="flex items-start justify-between gap-3 text-sm">
              <span>
                <strong className="block font-medium">Ringkasan bulanan</strong>
                <span className="mt-1 block text-xs text-slate-500">
                  Simpan preferensi untuk ringkasan budget bulanan.
                </span>
              </span>
              <input
                type="checkbox"
                className="mt-1 size-5 shrink-0 accent-orange-500"
                {...register("budgetMonthlySummary")}
              />
            </label>
            <p className="rounded-xl bg-sky-50 p-3 text-xs leading-relaxed text-sky-800">
              Preferensi ini berlaku untuk budget baru. Peringatan pada budget
              yang sudah dibuat dapat diubah melalui halaman edit masing-masing.
            </p>
            {!canWrite && (
              <p className="text-xs text-amber-800">
                Masuk ke akun untuk menyimpan preferensi.
              </p>
            )}
            <Button
              type="submit"
              className="w-full"
              disabled={!canWrite || isSubmitting}
            >
              <Save className="size-4" />
              {isSubmitting ? "Menyimpan…" : "Simpan pengaturan"}
            </Button>
          </form>
        </CardContent>
      </Card>
      <Button asChild variant="outline" className="w-full">
        <Link to="/budgets/templates">
          <LayoutTemplate className="size-4" />
          Jelajahi template budget
        </Link>
      </Button>
    </div>
  );
}

export function BudgetTemplatesPage() {
  const categories = CATEGORIES.filter(
    (category) => category.type !== "income" && category.type !== "transfer",
  );
  const templates = [
    {
      name: "Kebutuhan sehari-hari",
      description: "Mulai dari makan dan kebutuhan rutinmu.",
      Icon: ShieldCheck,
      color: "bg-orange-50 text-orange-600",
      category:
        categories.find((category) =>
          /food|makan/i.test(category.id + category.name),
        ) || categories[0],
    },
    {
      name: "Perjalanan & transportasi",
      description: "Rencanakan ongkos aktivitas sehari-hari.",
      Icon: TrendingUp,
      color: "bg-sky-50 text-sky-600",
      category:
        categories.find((category) =>
          /transport/i.test(category.id + category.name),
        ) ||
        categories[1] ||
        categories[0],
    },
    {
      name: "Belanja terencana",
      description: "Beri ruang untuk kebutuhan dan keinginan.",
      Icon: Copy,
      color: "bg-violet-50 text-violet-600",
      category:
        categories.find((category) =>
          /shop|belanja/i.test(category.id + category.name),
        ) || categories[0],
    },
  ];
  return (
    <div className="space-y-5">
      <PageHeader
        title="Template budget"
        subtitle="Titik awal yang sederhana untuk rencana besarmu."
        illustration={ASSETS.budgetTemplates}
      />
      <p className="text-sm leading-relaxed text-slate-500">
        Pilih template, lalu tentukan nominal yang sesuai dengan kebutuhanmu.
        Budget baru tersimpan setelah kamu mengisi dan menyimpan formulir.
      </p>
      <div className="space-y-3">
        {templates.map(({ name, description, color, category, ...item }) => (
          <Card key={name}>
            <CardContent className="flex items-center gap-4 pt-5">
              <span
                className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${color}`}
              >
                {createElement(item.Icon, { className: "size-6" })}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-bold">{name}</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {description}
                </p>
                <Button asChild variant="outline" size="sm" className="mt-3">
                  <Link
                    to={`/budgets/new?name=${encodeURIComponent(name)}&categoryId=${encodeURIComponent(category?.id || "")}`}
                  >
                    Gunakan template
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <Button asChild variant="outline" className="w-full">
        <Link to="/budgets/new">
          <Plus className="size-4" />
          Buat budget sendiri
        </Link>
      </Button>
    </div>
  );
}
