import { useEffect, useRef, useState } from "react";
import { Plus, Pencil, Target, Trash2, X } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { DatePicker } from "@/components/ui/date-picker";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/forms/Field";
import { PageHeader } from "@/components/layout/PageHeader";
import { ASSETS } from "@/constants/assets";
import { formatMoney, formatDate } from "@/helpers/format";
import { useFinance } from "@/hooks/useFinance";
import { GoalContributions } from "./GoalContributions";
import { newRecordId } from "@/services/firestore/command";

const goalSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter.")
    .max(60, "Nama maksimal 60 karakter."),
  target: z.coerce
    .number()
    .int("Gunakan rupiah bulat.")
    .positive("Target harus lebih dari nol.")
    .max(9_000_000_000_000, "Nominal terlalu besar."),
  saved: z.coerce
    .number()
    .int("Gunakan rupiah bulat.")
    .min(0, "Tabungan tidak boleh negatif.")
    .max(9_000_000_000_000, "Nominal terlalu besar."),
  emoji: z.string().min(1),
  deadline: z.string().optional(),
});
const icons = ["🎯", "🏝️", "💻", "🏡", "🚗", "🎓", "💰", "✈️"];

function GoalEditor({ goal, onClose }) {
  const draftId = useRef(newRecordId());
  const { saveRecord, canRead, canWrite, firebaseReady } = useFinance();
  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(goalSchema),
    defaultValues: {
      name: goal?.name || "",
      target: goal?.target || "",
      saved: goal?.saved || 0,
      emoji: goal?.emoji || "🎯",
      deadline: goal?.deadline || "",
    },
  });
  useEffect(() => {
    reset({
      name: goal?.name || "",
      target: goal?.target || "",
      saved: goal?.saved || 0,
      emoji: goal?.emoji || "🎯",
      deadline: goal?.deadline || "",
    });
  }, [goal, reset]);
  const submit = async (values) => {
    if (!canWrite) return;
    try {
      await saveRecord("goals", {
        ...values,
        id: goal?.id || draftId.current,
        ...(!goal ? { initialContribution: Number(values.saved) } : {}),
      });
      toast.success(
        goal ? "Tujuan diperbarui." : "Tujuan tabungan ditambahkan.",
      );
      onClose();
    } catch (error) {
      toast.error(error.message);
    }
  };
  return (
    <Card>
      <CardContent className="pt-5">
        <form onSubmit={handleSubmit(submit)} className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">
              {goal ? "Edit Tujuan" : "Tujuan Baru"}
            </h2>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Tutup form tujuan"
              onClick={onClose}
            >
              <X className="size-4" />
            </Button>
          </div>
          <Field label="Nama tujuan" error={errors.name?.message}>
            <Input placeholder="Mis. Dana darurat" {...register("name")} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Target (Rp)" error={errors.target?.message}>
              <Input
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                {...register("target")}
              />
            </Field>
            {!goal ? (
              <Field label="Setoran awal (Rp)" error={errors.saved?.message}>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  {...register("saved")}
                />
              </Field>
            ) : (
              <div className="text-xs text-muted-foreground">
                Terkumpul
                <p className="mt-2 text-sm font-bold text-foreground">
                  {formatMoney(goal.saved)}
                </p>
                <p className="mt-1">Kelola melalui riwayat setoran.</p>
              </div>
            )}
          </div>
          <Field
            label="Target tanggal (opsional)"
            error={errors.deadline?.message}
          >
            <Controller
              name="deadline"
              control={control}
              render={({ field }) => (
                <DatePicker
                  {...field}
                  clearable
                  aria-label="Target tanggal (opsional)"
                  aria-invalid={!!errors.deadline}
                />
              )}
            />
          </Field>
          <Field label="Ikon tujuan">
            <div className="flex flex-wrap gap-2">
              {icons.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  aria-label={`Pilih ikon ${emoji}`}
                  aria-pressed={watch("emoji") === emoji}
                  onClick={() => setValue("emoji", emoji)}
                  className={`grid size-10 place-items-center rounded-xl border text-xl ${watch("emoji") === emoji ? "border-primary bg-orange-50" : "border-border bg-white"}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </Field>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Nominal tabungan adalah catatan kemajuan tujuan. Mengubahnya tidak
            memindahkan uang atau mengubah saldo wallet.
          </p>
          {!canRead && !canWrite && (
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
              {firebaseReady
                ? "Masuk untuk menyimpan tujuan ke akunmu."
                : "Firebase belum dikonfigurasi. Penyimpanan tujuan belum aktif."}
            </p>
          )}
          <Button
            className="w-full"
            type="submit"
            disabled={!canWrite || isSubmitting}
          >
            {isSubmitting ? "Menyimpan…" : "Simpan Tujuan"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function GoalsPage() {
  const { goals, isLoading, error, canWrite, removeRecord } = useFinance();
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState("");
  const [expanded, setExpanded] = useState("");
  const remove = async (goal) => {
    if (
      !window.confirm(
        `Arsipkan tujuan “${goal.name}”? Riwayat setoran tetap disimpan dan saldo wallet tidak berubah.`,
      )
    )
      return;
    setDeleting(goal.id);
    try {
      await removeRecord("goals", goal.id);
      toast.success("Tujuan diarsipkan. Riwayat setoran tetap tersimpan.");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setDeleting("");
    }
  };
  return (
    <div className="space-y-5">
      <PageHeader
        title="Tujuan Tabungan"
        subtitle="Wujudkan impianmu, sedikit demi sedikit."
        illustration={ASSETS.goals}
        action={
          <Button size="sm" onClick={() => setEditing({})}>
            <Plus className="size-4" />
            Buat
          </Button>
        }
      />
      {editing && (
        <GoalEditor
          goal={editing.id ? editing : null}
          onClose={() => setEditing(null)}
        />
      )}
      {isLoading ? (
        <p
          className="py-6 text-center text-sm text-muted-foreground"
          role="status"
        >
          Memuat tujuan tabungan…
        </p>
      ) : error ? (
        <p
          className="rounded-xl bg-red-50 p-4 text-sm text-red-800"
          role="alert"
        >
          {error.message}
        </p>
      ) : goals.length ? (
        <div className="space-y-3">
          {goals.map((goal, index) => {
            const progress =
              goal.target > 0
                ? Math.min(100, Math.round((goal.saved / goal.target) * 100))
                : 0;
            const color = [
              "bg-emerald-500",
              "bg-sky-500",
              "bg-violet-500",
              "bg-orange-500",
            ][index % 4];
            return (
              <Card key={goal.id}>
                <CardContent className="pt-5">
                  <div className="flex items-start gap-3">
                    <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-secondary text-3xl">
                      {goal.emoji || "🎯"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate font-bold">{goal.name}</h2>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatMoney(goal.saved)} / {formatMoney(goal.target)}
                      </p>
                    </div>
                    <span className="text-sm font-bold">{progress}%</span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`Kemajuan ${goal.name}`}
                    aria-valuenow={progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100"
                  >
                    <div
                      className={`h-full rounded-full ${color}`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground">
                      {progress >= 100
                        ? "Target tercapai. Selamat! 🎉"
                        : goal.deadline
                          ? `Target ${formatDate(goal.deadline)}`
                          : "Setiap langkah kecil berarti."}
                    </p>
                    <div className="flex">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${goal.name}`}
                        onClick={() => setEditing(goal)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Hapus ${goal.name}`}
                        disabled={!canWrite || deleting === goal.id}
                        onClick={() => remove(goal)}
                      >
                        <Trash2 className="size-4 text-rose-500" />
                      </Button>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    aria-expanded={expanded === goal.id}
                    onClick={() =>
                      setExpanded(expanded === goal.id ? "" : goal.id)
                    }
                  >
                    Riwayat & setoran
                  </Button>
                  {expanded === goal.id && <GoalContributions goal={goal} />}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="Impian besar dimulai di sini"
          description="Buat tujuan untuk dana darurat, liburan, atau hal yang paling berarti untukmu."
          action={
            <Button onClick={() => setEditing({})}>
              <Target className="size-4" />
              Buat Tujuan Pertama
            </Button>
          }
        />
      )}
      <section className="flex items-center gap-4 rounded-3xl bg-orange-50 p-5">
        <Target className="size-10 shrink-0 text-primary" />
        <div>
          <h2 className="text-sm font-bold">
            Sedikit hari ini, berarti esok hari
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Tentukan target yang realistis dan perbarui kemajuan tabunganmu
            secara berkala.
          </p>
        </div>
      </section>
    </div>
  );
}
