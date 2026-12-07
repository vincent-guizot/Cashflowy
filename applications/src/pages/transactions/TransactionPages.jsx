import { useEffect, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Copy,
  Filter,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { DatePicker, MonthPicker } from "@/components/ui/date-picker";
import { zodResolver } from "@hookform/resolvers/zod";
import { transactionFormSchema } from "./transactionFormSchema";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IconSelect } from "@/components/ui/icon-select";
import { Card, CardContent } from "@/components/ui/card";
import { WalletIcon } from "@/components/finance/WalletIcon";
import { BrandHeader } from "@/components/layout/BrandHeader";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/forms/Field";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/finance/StatCard";
import { TransactionList } from "@/components/finance/TransactionList";
import { CategoryIcon } from "@/components/finance/CategoryIcon";
import { CATEGORIES } from "@/constants/categories";
import { ASSETS } from "@/constants/assets";
import { formatMoney, formatDate, today } from "@/helpers/format";
import { filterTransactions, getTotals, monthKey } from "@/helpers/finance";
import { useFinance } from "@/hooks/useFinance";
import { newRecordId } from "@/services/firestore/command";

const types = [
  { value: "income", label: "Pemasukan", Icon: ArrowDownLeft },
  { value: "expense", label: "Pengeluaran", Icon: ArrowUpRight },
  { value: "transfer", label: "Transfer", Icon: ArrowLeftRight },
];
const selectClass =
  "h-11 w-full rounded-xl border border-input bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";
const walletOptionIcon = (wallet) => (
  <WalletIcon
    wallet={wallet}
    className="size-7 rounded-lg"
    iconClassName="size-4"
  />
);
const categoryOptionIcon = (category) => (
  <CategoryIcon
    categoryId={category.id}
    category={category}
    className="size-7 rounded-lg [&>svg]:size-4"
  />
);

function WriteNotice({ firebaseReady, canRead, canWrite }) {
  if (canRead || canWrite) return null;
  return (
    <p className="rounded-2xl bg-amber-50 p-3 text-sm leading-relaxed text-amber-950">
      {firebaseReady ? (
        <>
          Masuk untuk menyimpan data ke akunmu.{" "}
          <Link to="/login" className="font-semibold underline">
            Masuk
          </Link>
        </>
      ) : (
        "Penyimpanan belum aktif. Konfigurasi Firebase diperlukan untuk menyimpan transaksi."
      )}
    </p>
  );
}

function TypeTabs({ value, onChange, all = false }) {
  return (
    <div
      className="flex gap-1.5 overflow-x-auto pb-1"
      aria-label="Tipe transaksi"
    >
      {all && (
        <Button
          type="button"
          size="sm"
          variant={!value ? "default" : "outline"}
          className="shrink-0 rounded-full"
          onClick={() => onChange("")}
        >
          Semua
        </Button>
      )}
      {types.map((type) => {
        const { value: item, label, Icon } = type;
        return (
          <Button
            type="button"
            key={item}
            size="sm"
            variant={value === item ? "default" : "outline"}
            className="shrink-0 rounded-full px-3"
            onClick={() => onChange(item)}
          >
            <Icon className="size-4" />
            {label}
          </Button>
        );
      })}
    </div>
  );
}

function readFilters(params, defaultMonth = false) {
  return {
    type: params.get("type") || "",
    search: params.get("search") || "",
    month: params.get("month") ?? (defaultMonth ? monthKey(new Date()) : ""),
    categoryId: params.get("categoryId") || "",
    walletId: params.get("walletId") || "",
    start: params.get("start") || "",
    end: params.get("end") || "",
    min: params.get("min") || "",
    max: params.get("max") || "",
  };
}

export function TransactionsPage() {
  const { transactions, isLoading, error } = useFinance();
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params, true);
  const filtered = filterTransactions(transactions, filters);
  const totals = getTotals(filtered);
  const update = (key, value) => {
    const next = new URLSearchParams(params);
    value ? next.set(key, value) : next.delete(key);
    if (key === "month" && !value) next.set("month", "");
    setParams(next);
  };
  const type = types.find((item) => item.value === filters.type);
  return (
    <div className="space-y-5">
      <PageHeader
        title={type ? `Transaksi ${type.label}` : "Semua Transaksi"}
        back={false}
        subtitle="Setiap catatan, selangkah lebih terarah."
        illustration={ASSETS[filters.type] || ASSETS.transactions}
        action={
          <div className="flex gap-1">
            <Button
              asChild
              variant="ghost"
              size="icon"
              aria-label="Cari transaksi"
            >
              <Link to="/transactions/search">
                <Search className="size-5" />
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              size="icon"
              aria-label="Filter transaksi"
            >
              <Link to={`/transactions/filter?${params}`}>
                <Filter className="size-5" />
              </Link>
            </Button>
          </div>
        }
      />
      <TypeTabs
        value={filters.type}
        onChange={(value) => update("type", value)}
        all
      />
      <div className="flex items-center justify-between gap-3">
        <label className="text-sm font-semibold" htmlFor="transaction-month">
          Periode transaksi
        </label>
        <MonthPicker
          id="transaction-month"
          aria-label="Periode transaksi"
          className="w-44"
          value={filters.month}
          onChange={(value) => update("month", value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          label="Pemasukan"
          value={formatMoney(totals.income)}
          tone="green"
        />
        <StatCard
          label="Pengeluaran"
          value={formatMoney(totals.expense)}
          tone="red"
        />
      </div>
      <div className="flex items-center justify-between">
        <h2 className="font-bold">
          Daftar transaksi{" "}
          <span className="text-muted-foreground">({filtered.length})</span>
        </h2>
        <Button asChild size="sm">
          <Link to="/transactions/new">
            <Plus className="size-4" />
            Tambah
          </Link>
        </Button>
      </div>
      {isLoading ? (
        <p
          className="py-8 text-center text-sm text-muted-foreground"
          role="status"
        >
          Memuat transaksi…
        </p>
      ) : error ? (
        <p
          className="rounded-xl bg-red-50 p-4 text-sm text-red-800"
          role="alert"
        >
          Transaksi belum dapat dimuat. {error.message}
        </p>
      ) : (
        <TransactionList
          transactions={filtered}
          emptyTitle="Belum ada transaksi di periode ini"
        />
      )}
      {(filters.categoryId ||
        filters.walletId ||
        filters.start ||
        filters.end ||
        filters.min ||
        filters.max ||
        filters.search) && (
        <Button
          className="w-full"
          variant="outline"
          onClick={() => setParams({ month: filters.month })}
        >
          Hapus filter tambahan
        </Button>
      )}
    </div>
  );
}

export function TransactionFormPage() {
  const draftId = useRef(newRecordId());
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const {
    transactions,
    wallets,
    isLoading,
    canWriteTransactions: canWrite,
    canRead,
    firebaseReady,
    saveRecord,
    categories: storedCategories,
  } = useFinance();
  const record = transactions.find((item) => item.id === id);
  const {
    register,
    control,
    handleSubmit,
    watch,
    getValues,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: {
      name: "",
      type: ["income", "expense", "transfer"].includes(params.get("type"))
        ? params.get("type")
        : "expense",
      amount: "",
      date: today(),
      time: new Date().toTimeString().slice(0, 5),
      categoryId: "",
      walletId: params.get("walletId") || "",
      toWalletId: params.get("toWalletId") || "",
      note: "",
    },
  });
  const type = watch("type");
  const sourceWalletId = watch("walletId");
  const sourceWalletLabel =
    type === "transfer" ? "Wallet asal" : "Wallet / metode pembayaran";
  const selectedCategory = watch("categoryId");
  const categories = (storedCategories || CATEGORIES).filter(
    (category) =>
      category.isActive !== false &&
      (!category.type ||
        category.type === type ||
        category.type === "both" ||
        category.type === "all"),
  );
  const categoryDescription = categories.find(
    (category) => category.id === selectedCategory,
  )?.description;
  useEffect(() => {
    if (record) {
      const localDay = String(record.date).slice(0, 10);
      reset({
        ...record,
        amount: record.amount,
        date: localDay,
        time: String(record.date).slice(11, 16) || "12:00",
        categoryId: record.categoryId || "",
        toWalletId: record.toWalletId || "",
        note: record.note || "",
      });
    }
  }, [record, reset]);
  const submit = async (values) => {
    if (!canWrite) return;
    try {
      const { time, ...payload } = values;
      const savedId = await saveRecord("transactions", {
        ...payload,
        id: id || draftId.current,
        date: `${values.date}T${time}:00`,
        categoryId: values.type === "transfer" ? "transfer" : values.categoryId,
        toWalletId: values.type === "transfer" ? values.toWalletId : "",
      });
      toast.success(id ? "Transaksi diperbarui." : "Transaksi tersimpan.");
      navigate(`/transactions/${savedId || id}`);
    } catch (error) {
      toast.error(error.message || "Transaksi belum berhasil disimpan.");
    }
  };
  if (id && isLoading)
    return (
      <div className="space-y-5 pt-2">
        <BrandHeader />
        <p role="status">Memuat transaksi…</p>
      </div>
    );
  if (id && !record)
    return (
      <div className="space-y-5 pt-2">
        <BrandHeader />
        <EmptyState
          title="Transaksi tidak ditemukan"
          description="Transaksi mungkin sudah dihapus atau tidak tersedia pada akun ini."
          action={
            <Button asChild>
              <Link to="/transactions">Kembali ke transaksi</Link>
            </Button>
          }
        />
      </div>
    );
  return (
    <div className="space-y-5">
      <PageHeader
        title={id ? "Edit Transaksi" : "Tambah Transaksi"}
        subtitle="Catat hari ini. Tenang untuk esok hari."
        illustration={id ? ASSETS.transactionEdit : ASSETS.transactionAdd}
      />
      <WriteNotice
        canRead={canRead}
        canWrite={canWrite}
        firebaseReady={firebaseReady}
      />
      <form className="space-y-5" onSubmit={handleSubmit(submit)}>
        <TypeTabs
          value={type}
          onChange={(value) => {
            setValue("type", value);
            setValue("categoryId", "");
          }}
        />
        <Card>
          <CardContent className="space-y-4 pt-5">
            <Field label="Nama transaksi" error={errors.name?.message}>
              <Input
                placeholder="Mis. Belanja kebutuhan rumah"
                {...register("name")}
              />
            </Field>
            <div className="grid gap-3 min-[420px]:grid-cols-2">
              <Field label="Tanggal" error={errors.date?.message}>
                <Controller
                  name="date"
                  control={control}
                  render={({ field }) => (
                    <DatePicker
                      {...field}
                      required
                      aria-label="Tanggal"
                      aria-invalid={!!errors.date}
                    />
                  )}
                />
              </Field>
              <Field label="Waktu" error={errors.time?.message}>
                <Input type="time" {...register("time")} />
              </Field>
            </div>
            <Field label={sourceWalletLabel} error={errors.walletId?.message}>
              <Controller
                name="walletId"
                control={control}
                render={({ field }) => (
                  <IconSelect
                    {...field}
                    label={sourceWalletLabel}
                    placeholder={
                      wallets.length ? "Pilih wallet" : "Belum ada wallet"
                    }
                    options={wallets}
                    renderIcon={walletOptionIcon}
                    aria-invalid={!!errors.walletId}
                    onChange={(value) => {
                      field.onChange(value);
                      if (value === getValues("toWalletId")) {
                        setValue("toWalletId", "");
                      }
                    }}
                  />
                )}
              />
            </Field>
            {type === "transfer" ? (
              <Field label="Wallet tujuan" error={errors.toWalletId?.message}>
                <Controller
                  name="toWalletId"
                  control={control}
                  render={({ field }) => (
                    <IconSelect
                      {...field}
                      label="Wallet tujuan"
                      placeholder="Pilih wallet tujuan"
                      options={wallets.filter(
                        (wallet) => wallet.id !== sourceWalletId,
                      )}
                      renderIcon={walletOptionIcon}
                      aria-invalid={!!errors.toWalletId}
                    />
                  )}
                />
              </Field>
            ) : (
              <>
                <Field label="Kategori" error={errors.categoryId?.message}>
                  <Controller
                    name="categoryId"
                    control={control}
                    render={({ field }) => (
                      <IconSelect
                        {...field}
                        label="Kategori"
                        placeholder={
                          categories.length
                            ? "Pilih kategori"
                            : "Belum ada kategori"
                        }
                        options={categories}
                        renderIcon={categoryOptionIcon}
                        aria-invalid={!!errors.categoryId}
                        aria-describedby={
                          categoryDescription
                            ? "transaction-category-description"
                            : undefined
                        }
                      />
                    )}
                  />
                </Field>
                {categoryDescription && (
                  <p
                    id="transaction-category-description"
                    className="text-xs wrap-break-word text-muted-foreground"
                  >
                    {categoryDescription}
                  </p>
                )}
                <Link
                  to="/categories"
                  className="inline-block text-xs font-semibold text-primary underline"
                >
                  Kelola kategori
                </Link>
              </>
            )}
            {type === "transfer" && (
              <p className="text-xs text-muted-foreground">
                Untuk top-up e-wallet dari bank, pilih Pengeluaran lalu kategori
                Wallet.
              </p>
            )}
            {!wallets.length && (
              <Link
                to="/wallets"
                className="block text-sm font-semibold text-primary underline"
              >
                Tambahkan wallet terlebih dahulu
              </Link>
            )}
            <Field label="Jumlah (Rp)" error={errors.amount?.message}>
              <Input
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                placeholder="0"
                {...register("amount")}
              />
            </Field>
            <Field label="Catatan (opsional)" error={errors.note?.message}>
              <textarea
                rows={3}
                maxLength={250}
                className="w-full rounded-xl border border-input bg-white p-3 text-sm outline-none focus:border-primary"
                placeholder="Tambahkan cerita singkat…"
                {...register("note")}
              />
            </Field>
          </CardContent>
        </Card>
        <Button
          className="w-full"
          disabled={!canWrite || isSubmitting || !wallets.length}
          type="submit"
        >
          {isSubmitting ? (
            "Menyimpan…"
          ) : (
            <>
              <Check className="size-4" />
              {id ? "Simpan Perubahan" : "Simpan Transaksi"}
            </>
          )}
        </Button>
      </form>
    </div>
  );
}

export function TransactionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    transactions,
    wallets,
    categories: storedCategories,
    isLoading,
    canWriteTransactions: canWrite,
    removeRecord,
  } = useFinance();
  const [deleting, setDeleting] = useState(false);
  const transaction = transactions.find((item) => item.id === id);
  if (isLoading)
    return (
      <div className="space-y-5 pt-2">
        <BrandHeader />
        <p role="status">Memuat transaksi…</p>
      </div>
    );
  if (!transaction)
    return (
      <div className="space-y-5 pt-2">
        <BrandHeader />
        <EmptyState
          title="Transaksi tidak ditemukan"
          description="Pilih transaksi dari daftar untuk melihat detailnya."
          action={
            <Button asChild>
              <Link to="/transactions">Lihat transaksi</Link>
            </Button>
          }
        />
      </div>
    );
  const category = (storedCategories || CATEGORIES).find(
    (item) => item.id === transaction.categoryId,
  );
  const wallet = wallets.find((item) => item.id === transaction.walletId);
  const destination = wallets.find(
    (item) => item.id === transaction.toWalletId,
  );
  const type = types.find((item) => item.value === transaction.type);
  const remove = async () => {
    if (
      !window.confirm(
        "Hapus transaksi ini? Perubahan ini juga memengaruhi saldo wallet.",
      )
    )
      return;
    setDeleting(true);
    try {
      await removeRecord("transactions", id);
      toast.success("Transaksi dihapus.");
      navigate("/transactions");
    } catch (error) {
      toast.error(error.message);
      setDeleting(false);
    }
  };
  return (
    <div className="space-y-5">
      <PageHeader
        title="Detail Transaksi"
        subtitle="Semua detail dalam satu tempat."
        illustration={ASSETS.transactionDetail}
      />
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-7">
          <CategoryIcon
            categoryId={transaction.categoryId}
            className="size-14"
          />
          <h2 className="text-center text-xl font-bold">{transaction.name}</h2>
          <p className="text-sm text-muted-foreground">
            {category?.name || "Transfer antar-wallet"}
          </p>
          <p
            className={`text-3xl font-extrabold ${transaction.type === "income" ? "text-emerald-600" : transaction.type === "expense" ? "text-rose-500" : "text-sky-600"}`}
          >
            {transaction.type === "income"
              ? "+ "
              : transaction.type === "expense"
                ? "− "
                : ""}
            {formatMoney(transaction.amount)}
          </p>
          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold">
            {type?.label}
          </span>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="space-y-4 pt-5">
          <Detail
            label="Tanggal & waktu"
            value={`${formatDate(transaction.date)}${String(transaction.date).length > 10 ? ` · ${String(transaction.date).slice(11, 16)}` : ""}`}
          />
          <Detail
            label="Wallet"
            value={wallet?.name || "Wallet tidak tersedia"}
          />
          {transaction.type === "transfer" && (
            <Detail
              label="Wallet tujuan"
              value={destination?.name || "Wallet tidak tersedia"}
            />
          )}
          <Detail label="Kategori" value={category?.name || "Transfer"} />
          <Detail
            label="Catatan"
            value={transaction.note || "Tidak ada catatan"}
          />
          <div className="flex items-center justify-between gap-3 rounded-xl bg-sky-50 p-3">
            <span className="min-w-0 truncate text-xs text-slate-600">
              ID: {transaction.id}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Salin ID transaksi"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(id);
                  toast.success("ID transaksi disalin.");
                } catch {
                  toast.error("ID tidak dapat disalin pada browser ini.");
                }
              }}
            >
              <Copy className="size-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
      <div className="grid grid-cols-2 gap-3">
        <Button asChild variant="outline">
          <Link to={`/transactions/${id}/edit`}>Edit Transaksi</Link>
        </Button>
        <Button
          variant="destructive"
          disabled={!canWrite || deleting}
          onClick={remove}
        >
          <Trash2 className="size-4" />
          {deleting ? "Menghapus…" : "Hapus"}
        </Button>
      </div>
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-5 border-b border-border/50 pb-3 text-sm last:border-0">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="text-right font-medium break-words">{value}</span>
    </div>
  );
}

export function TransactionSearchPage() {
  const { transactions, wallets, categories: storedCategories } = useFinance();
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const filtered = filterTransactions(transactions, filters);
  const update = (key, value) => {
    const next = new URLSearchParams(params);
    value ? next.set(key, value) : next.delete(key);
    setParams(next, { replace: true });
  };
  return (
    <div className="space-y-5">
      <PageHeader
        title="Cari Transaksi"
        subtitle="Temukan kembali catatan keuanganmu."
        illustration={ASSETS.search}
      />
      <div className="relative">
        <Search className="absolute top-3 left-3 size-5 text-muted-foreground" />
        <Input
          autoFocus
          aria-label="Cari nama atau catatan transaksi"
          className="pl-10"
          placeholder="Cari nama atau catatan…"
          value={filters.search}
          onChange={(event) => update("search", event.target.value)}
        />
      </div>
      <TypeTabs
        value={filters.type}
        onChange={(value) => update("type", value)}
        all
      />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Kategori">
          <select
            className={selectClass}
            value={filters.categoryId}
            onChange={(e) => update("categoryId", e.target.value)}
          >
            <option value="">Semua kategori</option>
            {(storedCategories || CATEGORIES).map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Wallet">
          <select
            className={selectClass}
            value={filters.walletId}
            onChange={(e) => update("walletId", e.target.value)}
          >
            <option value="">Semua wallet</option>
            {wallets.map((wallet) => (
              <option key={wallet.id} value={wallet.id}>
                {wallet.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <p className="text-sm font-semibold">
        {filtered.length} transaksi ditemukan
      </p>
      <TransactionList
        transactions={filtered}
        emptyTitle="Tidak ada transaksi yang cocok"
      />
    </div>
  );
}

export function TransactionFilterPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { wallets, categories: storedCategories } = useFinance();
  const [filters, setFilters] = useState(() => readFilters(params));
  const [error, setError] = useState("");
  const update = (key, value) =>
    setFilters((previous) => ({ ...previous, [key]: value }));
  const apply = (event) => {
    event.preventDefault();
    if (filters.start && filters.end && filters.start > filters.end) {
      setError("Tanggal akhir harus setelah tanggal awal.");
      return;
    }
    if (
      filters.min &&
      filters.max &&
      Number(filters.min) > Number(filters.max)
    ) {
      setError("Nominal maksimum harus lebih besar dari minimum.");
      return;
    }
    const next = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) next.set(key, value);
    });
    if (!filters.month) next.set("month", "");
    navigate(`/transactions?${next}`);
  };
  return (
    <div className="space-y-5">
      <PageHeader
        title="Filter Transaksi"
        subtitle="Atur filter untuk menemukan yang kamu butuhkan."
        illustration={ASSETS.filter}
      />
      <form className="space-y-5" onSubmit={apply}>
        <Card>
          <CardContent className="space-y-5 pt-5">
            <Field label="Tipe transaksi">
              <TypeTabs
                value={filters.type}
                onChange={(value) => update("type", value)}
                all
              />
            </Field>
            <Field label="Bulan (opsional)">
              <MonthPicker
                aria-label="Bulan (opsional)"
                className="w-full"
                value={filters.month}
                clearable
                onChange={(value) => update("month", value)}
              />
            </Field>
            <div className="grid gap-3 min-[420px]:grid-cols-2">
              <Field label="Dari tanggal">
                <DatePicker
                  aria-label="Dari tanggal"
                  value={filters.start}
                  clearable
                  onChange={(value) => update("start", value)}
                />
              </Field>
              <Field label="Sampai tanggal">
                <DatePicker
                  aria-label="Sampai tanggal"
                  value={filters.end}
                  min={filters.start}
                  clearable
                  onChange={(value) => update("end", value)}
                />
              </Field>
            </div>
            <Field label="Kategori">
              <select
                className={selectClass}
                value={filters.categoryId}
                onChange={(e) => update("categoryId", e.target.value)}
              >
                <option value="">Semua kategori</option>
                {(storedCategories || CATEGORIES).map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Wallet">
              <select
                className={selectClass}
                value={filters.walletId}
                onChange={(e) => update("walletId", e.target.value)}
              >
                <option value="">Semua wallet</option>
                {wallets.map((wallet) => (
                  <option key={wallet.id} value={wallet.id}>
                    {wallet.name}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Minimal (Rp)">
                <Input
                  min="0"
                  type="number"
                  step="1"
                  value={filters.min}
                  onChange={(e) => update("min", e.target.value)}
                />
              </Field>
              <Field label="Maksimal (Rp)">
                <Input
                  min="0"
                  type="number"
                  step="1"
                  value={filters.max}
                  onChange={(e) => update("max", e.target.value)}
                />
              </Field>
            </div>
          </CardContent>
        </Card>
        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setFilters({
                type: "",
                search: "",
                month: "",
                categoryId: "",
                walletId: "",
                start: "",
                end: "",
                min: "",
                max: "",
              });
              setError("");
            }}
          >
            Reset Filter
          </Button>
          <Button type="submit">
            <Filter className="size-4" />
            Terapkan
          </Button>
        </div>
      </form>
    </div>
  );
}
