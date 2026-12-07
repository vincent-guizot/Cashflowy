import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useFinance } from "@/hooks/useFinance";
import { newRecordId } from "@/services/firestore/command";
const fresh = () => ({
  id: newRecordId(),
  name: "",
  description: "",
  type: "expense",
  icon: "tag",
  color: "#ff913d",
  isActive: true,
  sortOrder: 100,
});
export function CategoriesPage() {
  const { categories, canWrite, user, saveRecord, removeRecord, error } =
    useFinance();
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const update = (field) => (event) =>
    setDraft((value) => ({ ...value, [field]: event.target.value }));
  async function save(event) {
    event.preventDefault();
    if (!canWrite) return;
    setBusy(true);
    setFailure("");
    try {
      await saveRecord("categories", draft);
      setDraft(null);
      toast.success("Kategori tersimpan.");
    } catch (cause) {
      setFailure(cause.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(category) {
    if (
      !window.confirm(
        `Nonaktifkan kategori “${category.name}”? Riwayat keuangan tetap disimpan.`,
      )
    )
      return;
    setBusy(true);
    setFailure("");
    try {
      await removeRecord("categories", category.id);
    } catch (cause) {
      setFailure(cause.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader
        title="Kategori"
        subtitle="Atur kategori pemasukan dan pengeluaranmu."
        action={
          <Button
            size="sm"
            onClick={() => setDraft(fresh())}
            disabled={!canWrite}
          >
            <Plus className="size-4" />
            Tambah
          </Button>
        }
      />
      {!user && (
        <p className="rounded-sm bg-orange-50 p-3 text-sm">
          Masuk untuk membuat kategori pribadi.
        </p>
      )}
      {(failure || error) && (
        <p
          role="alert"
          className="rounded-sm bg-red-50 p-3 text-sm text-red-700"
        >
          {failure || error.message}
        </p>
      )}
      {draft && (
        <form
          onSubmit={save}
          className="space-y-3 rounded-sm border border-stone-100 bg-white p-4"
        >
          <h2 className="font-bold">Kategori pribadi</h2>
          <label className="block text-sm">
            Nama kategori
            <Input
              required
              maxLength={80}
              value={draft.name}
              onChange={update("name")}
            />
          </label>
          <label className="block text-sm">
            Deskripsi (opsional)
            <textarea
              rows={2}
              maxLength={250}
              value={draft.description}
              onChange={update("description")}
              placeholder="Contoh: biaya admin OVO, GoPay, atau DANA"
              className="w-full rounded-sm border border-input bg-white p-3 text-sm outline-none focus:border-primary"
            />
          </label>
          <label className="block text-sm">
            Jenis
            <select
              className="h-11 w-full rounded-sm border border-input bg-white px-3"
              value={draft.type}
              onChange={update("type")}
              disabled={categories.some((category) => category.id === draft.id)}
            >
              <option value="income">Pemasukan</option>
              <option value="expense">Pengeluaran</option>
            </select>
          </label>
          {categories.some((category) => category.id === draft.id) && (
            <p className="text-xs text-muted-foreground">
              Jenis kategori tetap agar riwayat transaksi konsisten.
            </p>
          )}
          <label className="block text-sm">
            Warna
            <Input
              type="color"
              value={draft.color}
              onChange={update("color")}
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.isActive}
              onChange={(event) =>
                setDraft((value) => ({
                  ...value,
                  isActive: event.target.checked,
                }))
              }
            />
            Kategori aktif
          </label>
          <div className="flex gap-2">
            <Button disabled={!canWrite || busy}>Simpan Kategori</Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDraft(null)}
            >
              Batal
            </Button>
          </div>
        </form>
      )}
      <ul className="space-y-2">
        {categories
          .filter((category) => ["income", "expense"].includes(category.type))
          .map((category) => (
            <li
              key={category.id}
              className="flex items-center gap-3 rounded-sm border border-stone-100 bg-white p-4"
            >
              <span
                className="size-3 rounded-full"
                style={{ backgroundColor: category.color }}
              />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-bold">{category.name}</h2>
                {category.description && (
                  <p className="text-sm wrap-break-word text-muted-foreground">
                    {category.description}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  {category.type === "income" ? "Pemasukan" : "Pengeluaran"}
                  {category.isActive === false ? " · Nonaktif" : ""}
                  {category.isDefault ? " · Bawaan" : ""}
                </p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                disabled={!canWrite || busy}
                aria-label={`Edit kategori ${category.name}`}
                onClick={() =>
                  setDraft({
                    id: category.id,
                    name: category.name,
                    description: category.description ?? "",
                    type: category.type,
                    icon:
                      typeof category.icon === "string" ? category.icon : "tag",
                    color: category.color,
                    isActive: category.isActive !== false,
                    sortOrder: category.sortOrder || 0,
                  })
                }
              >
                <Pencil className="size-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                disabled={!canWrite || busy || category.isDefault}
                aria-label={`Nonaktifkan kategori ${category.name}`}
                onClick={() => remove(category)}
              >
                <Trash2 className="size-4 text-red-500" />
              </Button>
            </li>
          ))}
      </ul>
    </div>
  );
}
