import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Banknote,
  Building2,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WalletIcon } from "@/components/finance/WalletIcon";
import { EwalletProviderField } from "@/components/forms/EwalletProviderField";
import { MonthPicker } from "@/components/ui/date-picker";
import { Card, CardContent } from "@/components/ui/card";
import { BrandHeader } from "@/components/layout/BrandHeader";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/forms/Field";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/finance/StatCard";
import { TransactionList } from "@/components/finance/TransactionList";
import { ASSETS } from "@/constants/assets";
import { ewalletProvider } from "@/helpers/wallet";
import { formatMoney } from "@/helpers/format";
import { getTotals, monthKey, walletBalance } from "@/helpers/finance";
import { useFinance } from "@/hooks/useFinance";
import { newRecordId } from "@/services/firestore/command";

const walletSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter.")
    .max(50, "Nama maksimal 50 karakter."),
  kind: z.enum(["cash", "bank", "ewallet", "credit_card"]),
  provider: z.string().max(100).optional(),
  openingBalance: z.coerce
    .number()
    .int("Gunakan rupiah bulat.")
    .min(-9_000_000_000_000, "Nominal terlalu kecil.")
    .max(9_000_000_000_000, "Nominal terlalu besar."),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pilih warna valid."),
});
const kindLabels = {
  cash: "Uang tunai",
  bank: "Rekening bank",
  ewallet: "E-wallet",
  credit_card: "Kartu kredit",
};

function walletFormValues(wallet) {
  return {
    name: wallet?.name || "",
    kind: wallet?.kind || "cash",
    provider: ewalletProvider(wallet),
    openingBalance: wallet?.openingBalance || 0,
    color: wallet?.color || "#28a8df",
  };
}

function walletKindLabel(wallet) {
  const kind = kindLabels[wallet.kind] || "Wallet";
  const provider = ewalletProvider(wallet);
  return provider && provider !== wallet.name ? `${kind} · ${provider}` : kind;
}

function WalletEditor({ wallet, onClose }) {
  const draftId = useRef(newRecordId());
  const { canRead, canWrite, firebaseReady, saveRecord } = useFinance();
  const {
    register,
    watch,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(walletSchema),
    defaultValues: walletFormValues(wallet),
  });
  useEffect(() => {
    reset(walletFormValues(wallet));
  }, [wallet, reset]);
  const submit = async (values) => {
    if (!canWrite) return;
    try {
      await saveRecord("wallets", {
        ...values,
        provider:
          values.kind === "ewallet"
            ? values.provider || null
            : values.kind === wallet?.kind
              ? (wallet.provider ?? null)
              : null,
        id: wallet?.id || draftId.current,
      });
      toast.success(wallet ? "Wallet diperbarui." : "Wallet ditambahkan.");
      onClose();
    } catch (error) {
      toast.error(error.message);
    }
  };
  return (
    <Card>
      <CardContent className="pt-5">
        <form className="space-y-4" onSubmit={handleSubmit(submit)}>
          <div className="flex items-center justify-between">
            <h2 className="font-bold">
              {wallet ? "Edit Wallet" : "Wallet Baru"}
            </h2>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Tutup form wallet"
              onClick={onClose}
            >
              <X className="size-4" />
            </Button>
          </div>
          <Field label="Nama wallet" error={errors.name?.message}>
            <Input placeholder="Mis. Tabungan utama" {...register("name")} />
          </Field>
          <Field label="Jenis wallet" error={errors.kind?.message}>
            <select
              className="h-11 w-full rounded-xl border border-input bg-white px-3 text-sm"
              {...register("kind")}
            >
              {Object.entries(kindLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          {watch("kind") === "ewallet" && (
            <EwalletProviderField
              registration={register("provider")}
              existingProvider={ewalletProvider(wallet)}
            />
          )}
          <Field label="Saldo awal (Rp)" error={errors.openingBalance?.message}>
            <Input
              type="number"
              step="1"
              min="-9000000000000"
              inputMode="numeric"
              {...register("openingBalance")}
            />
          </Field>
          {wallet && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              Saldo saat ini dihitung dari saldo awal dan seluruh transaksi.
              Mengubah saldo awal akan menyesuaikan saldo saat ini.
            </p>
          )}
          <Field label="Warna wallet" error={errors.color?.message}>
            <Input type="color" className="w-20 p-1" {...register("color")} />
          </Field>
          {!canRead && !canWrite && (
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
              {firebaseReady
                ? "Masuk ke akunmu untuk menyimpan wallet."
                : "Firebase belum dikonfigurasi. Penyimpanan wallet belum aktif."}
            </p>
          )}
          <Button
            disabled={!canWrite || isSubmitting}
            type="submit"
            className="w-full"
          >
            {isSubmitting ? "Menyimpan…" : "Simpan Wallet"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function WalletsPage() {
  const { wallets, transactions, isLoading, error } = useFinance();
  const [editing, setEditing] = useState(false);
  const total = wallets.reduce(
    (sum, wallet) => sum + walletBalance(wallet, transactions),
    0,
  );
  return (
    <div className="space-y-5">
      <PageHeader
        title="Wallet Kamu"
        subtitle="Semua saldo, satu tempat yang nyaman."
        illustration={ASSETS.wallet}
      />
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-400 to-blue-600 p-6 text-white shadow-lg shadow-blue-200/50">
        <span className="absolute -top-8 -right-6 size-36 rounded-full border-[20px] border-white/10" />
        <Wallet className="mb-3 size-6 text-white/80" />
        <p className="text-sm text-white/85">Total saldo wallet</p>
        <p className="mt-1 text-xl leading-snug font-extrabold tracking-tight [overflow-wrap:anywhere] min-[390px]:text-2xl">
          {formatMoney(total)}
        </p>
        <p className="mt-3 text-xs text-white/80">
          {wallets.length} wallet terhubung ke akunmu
        </p>
      </section>
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Daftar Wallet</h2>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setEditing(!editing)}
        >
          <Plus className="size-4" />
          Tambah
        </Button>
      </div>
      {editing && <WalletEditor onClose={() => setEditing(false)} />}
      {isLoading ? (
        <p
          role="status"
          className="py-6 text-center text-sm text-muted-foreground"
        >
          Memuat wallet…
        </p>
      ) : error ? (
        <p
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-sm text-red-800"
        >
          {error.message}
        </p>
      ) : wallets.length ? (
        <Card>
          <CardContent className="divide-y divide-border/60 py-1">
            {wallets.map((wallet) => (
              <Link
                key={wallet.id}
                to={`/wallets/${wallet.id}`}
                className="flex items-center gap-3 py-4"
              >
                <WalletIcon wallet={wallet} />
                <div className="grid min-w-0 flex-1 gap-y-1">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold">
                      {wallet.name}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {walletKindLabel(wallet)}
                    </p>
                  </div>
                  <span className="min-w-0 text-sm font-bold [overflow-wrap:anywhere] break-words">
                    {formatMoney(walletBalance(wallet, transactions))}
                  </span>
                </div>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            ))}
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          title="Rumah pertama untuk uangmu"
          description="Tambahkan uang tunai, rekening bank, atau e-wallet untuk mulai mencatat."
          action={
            <Button onClick={() => setEditing(true)}>
              <Plus className="size-4" />
              Tambah Wallet
            </Button>
          }
        />
      )}
      <p className="text-center text-xs leading-relaxed text-muted-foreground">
        Wallet digunakan untuk pencatatan pribadi. Saldo tidak terhubung
        otomatis ke bank atau penyedia e-wallet.
      </p>
    </div>
  );
}

export function WalletDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { wallets, transactions, isLoading, canWrite, removeRecord } =
    useFinance();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [month, setMonth] = useState(monthKey(new Date()));
  const wallet = wallets.find((item) => item.id === id);
  if (isLoading)
    return (
      <div className="space-y-5 pt-2">
        <BrandHeader />
        <p role="status">Memuat wallet…</p>
      </div>
    );
  if (!wallet)
    return (
      <div className="space-y-5 pt-2">
        <BrandHeader />
        <EmptyState
          title="Wallet tidak ditemukan"
          description="Pilih wallet dari daftar atau tambahkan wallet baru."
          action={
            <Button asChild>
              <Link to="/wallets">Lihat Wallet</Link>
            </Button>
          }
        />
      </div>
    );
  const related = transactions.filter(
    (transaction) =>
      transaction.walletId === id || transaction.toWalletId === id,
  );
  const monthly = related.filter(
    (transaction) => monthKey(transaction.date) === month,
  );
  const totals = getTotals(monthly);
  const balance = walletBalance(wallet, transactions);
  const remove = async () => {
    if (!window.confirm(`Hapus wallet “${wallet.name}”?`)) return;
    setDeleting(true);
    try {
      await removeRecord("wallets", id);
      toast.success("Wallet dihapus.");
      navigate("/wallets");
    } catch (error) {
      toast.error(error.message);
      setDeleting(false);
    }
  };
  return (
    <div className="space-y-5">
      <PageHeader
        title="Detail Wallet"
        subtitle="Kenali saldo dan aktivitas akunmu."
        illustration={ASSETS.wallet}
        action={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Edit wallet"
            onClick={() => setEditing(!editing)}
          >
            <Pencil className="size-5" />
          </Button>
        }
      />
      <Card>
        <CardContent className="flex items-center gap-3 py-4">
          <WalletIcon wallet={wallet} />
          <div>
            <h2 className="text-lg font-bold">{wallet.name}</h2>
            <p className="text-sm text-muted-foreground">
              {walletKindLabel(wallet)}
            </p>
          </div>
        </CardContent>
      </Card>
      <section className="rounded-3xl border border-sky-100 bg-gradient-to-r from-sky-50 to-blue-100 p-5">
        <p className="text-sm font-medium text-slate-500">Saldo Saat Ini</p>
        <p className="mt-2 text-xl leading-snug font-extrabold tracking-tight [overflow-wrap:anywhere] min-[390px]:text-2xl">
          {formatMoney(balance)}
        </p>
      </section>
      {editing && (
        <WalletEditor wallet={wallet} onClose={() => setEditing(false)} />
      )}
      <div className="grid grid-cols-3 gap-2">
        <Button
          asChild
          variant="outline"
          className="h-auto flex-col py-3 text-xs"
        >
          <Link to={`/transactions/new?type=income&walletId=${id}`}>
            <Plus className="size-5 text-primary" />
            Pemasukan
          </Link>
        </Button>
        <Button
          asChild
          variant="outline"
          className="h-auto flex-col py-3 text-xs"
        >
          <Link to={`/transactions/new?type=expense&walletId=${id}`}>
            <Banknote className="size-5 text-rose-500" />
            Pengeluaran
          </Link>
        </Button>
        <Button
          asChild
          variant="outline"
          className="h-auto flex-col py-3 text-xs"
        >
          <Link to={`/transactions/new?type=transfer&walletId=${id}`}>
            <Building2 className="size-5 text-sky-500" />
            Transfer
          </Link>
        </Button>
      </div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold">Ringkasan Bulanan</h2>
        <MonthPicker
          aria-label="Bulan ringkasan wallet"
          className="w-44"
          value={month}
          onChange={setMonth}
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
        <h2 className="font-bold">Riwayat Transaksi</h2>
        <Link
          className="text-xs font-semibold text-primary"
          to={`/transactions?walletId=${id}&month=${month}`}
        >
          Lihat semua
        </Link>
      </div>
      <TransactionList
        transactions={monthly.slice(0, 6)}
        emptyTitle="Belum ada aktivitas wallet bulan ini"
      />
      <div className="space-y-2 border-t border-border pt-4">
        <Button
          variant="ghost"
          className="w-full text-destructive"
          disabled={!canWrite || deleting || related.length > 0}
          onClick={remove}
        >
          <Trash2 className="size-4" />
          {deleting ? "Menghapus…" : "Hapus Wallet"}
        </Button>
        {related.length > 0 && (
          <p className="text-center text-xs text-muted-foreground">
            Wallet dengan riwayat transaksi tidak dapat dihapus.
          </p>
        )}
      </div>
    </div>
  );
}
