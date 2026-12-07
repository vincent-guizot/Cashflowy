import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { contributionsService } from "@/services/firestore/contributions.service";
import { newRecordId } from "@/services/firestore/command";
import { useFinance } from "@/hooks/useFinance";
import { formatDate, formatMoney, today } from "@/helpers/format";

const fresh = () => ({
  id: newRecordId(),
  amount: "",
  contributionDate: today(),
  walletId: "",
  notes: "",
});
export function GoalContributions({ goal }) {
  const { user, sessionVersion, canRead, canWrite, wallets } = useFinance();
  const client = useQueryClient();
  const [draft, setDraft] = useState(fresh);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const history = useQuery({
    queryKey: ["finance", user?.uid, "contributions", goal.id, sessionVersion],
    queryFn: () =>
      contributionsService.list(goal.id, { expectedUid: user?.uid }),
    enabled: canRead,
  });
  const update = (field) => (event) =>
    setDraft((value) => ({ ...value, [field]: event.target.value }));
  const refresh = () =>
    client.invalidateQueries({ queryKey: ["finance", user?.uid] });
  async function save(event) {
    event.preventDefault();
    if (!canWrite) return;
    setBusy(true);
    setError("");
    try {
      await contributionsService.save(goal.id, draft, {
        expectedUid: user.uid,
      });
      await refresh();
      setDraft(fresh());
      toast.success("Setoran tersimpan.");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(record) {
    if (
      !window.confirm(
        "Hapus setoran ini dari riwayat tujuan? Saldo wallet tetap.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await contributionsService.remove(goal.id, record.id, {
        expectedUid: user.uid,
      });
      await refresh();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="mt-4 space-y-3 border-t border-stone-100 pt-4"
      aria-label={`Setoran ${goal.name}`}
    >
      <h3 className="text-sm font-extrabold">Riwayat setoran</h3>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Setoran mencatat dana yang dialokasikan untuk tujuan ini. Saldo wallet
        tidak berubah; gunakan Transfer untuk memindahkan uang.
      </p>
      {!user && (
        <p className="rounded-sm bg-orange-50 p-3 text-xs">
          Masuk untuk mencatat dan melihat riwayat setoran akunmu.
        </p>
      )}
      {canRead && history.isFetching && (
        <p role="status" className="text-xs">
          Memuat setoran…
        </p>
      )}
      {canRead && history.error && (
        <p role="alert" className="text-xs text-red-700">
          {history.error.message}
        </p>
      )}
      <ul className="space-y-2">
        {canRead &&
          history.data?.map((record) => (
            <li
              key={record.id}
              className="flex items-center gap-2 rounded-sm border border-stone-100 p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">
                  {formatMoney(record.amount)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(record.contributionDate)}
                  {record.notes ? " · " + record.notes : ""}
                </p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                disabled={busy || !canWrite}
                aria-label={`Edit setoran ${formatMoney(record.amount)}`}
                onClick={() =>
                  setDraft({
                    ...record,
                    contributionDate: record.contributionDate.slice(0, 10),
                    walletId: record.walletId || "",
                  })
                }
              >
                <Pencil className="size-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                disabled={busy || !canWrite}
                aria-label={`Hapus setoran ${formatMoney(record.amount)}`}
                onClick={() => remove(record)}
              >
                <Trash2 className="size-4 text-red-500" />
              </Button>
            </li>
          ))}
      </ul>
      {canRead && history.data?.length === 0 && (
        <p className="text-xs text-muted-foreground">Belum ada setoran.</p>
      )}
      <form onSubmit={save} className="space-y-3">
        <label className="block space-y-1 text-xs font-semibold">
          Nominal setoran (Rp)
          <Input
            type="number"
            inputMode="numeric"
            min="1"
            max="9000000000000"
            step="1"
            required
            value={draft.amount}
            onChange={update("amount")}
            disabled={!canWrite || busy}
          />
        </label>
        <label className="block space-y-1 text-xs font-semibold">
          Tanggal setoran
          <DatePicker
            aria-label="Tanggal setoran"
            value={draft.contributionDate}
            onChange={(value) =>
              setDraft((current) => ({ ...current, contributionDate: value }))
            }
            disabled={!canWrite || busy}
          />
        </label>
        <label className="block space-y-1 text-xs font-semibold">
          Referensi wallet (opsional)
          <select
            className="h-10 w-full rounded-sm border border-input bg-white px-3"
            value={draft.walletId}
            onChange={update("walletId")}
            disabled={!canWrite || busy}
          >
            <option value="">Tanpa referensi wallet</option>
            {wallets
              .filter(
                (wallet) =>
                  wallet.isActive !== false || wallet.id === draft.walletId,
              )
              .map((wallet) => (
                <option key={wallet.id} value={wallet.id}>
                  {wallet.name}
                  {wallet.isActive === false ? " · Nonaktif" : ""}
                </option>
              ))}
          </select>
        </label>
        <label className="block space-y-1 text-xs font-semibold">
          Catatan
          <Input
            maxLength={500}
            value={draft.notes}
            onChange={update("notes")}
            disabled={!canWrite || busy}
          />
        </label>
        {error && (
          <p role="alert" className="text-xs text-red-700">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={!canWrite || busy}>
            {busy ? "Menyimpan…" : "Simpan Setoran"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setDraft(fresh())}
          >
            Reset
          </Button>
        </div>
      </form>
    </section>
  );
}
