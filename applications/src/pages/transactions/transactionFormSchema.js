import { z } from "zod";

export const transactionFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Nama minimal 2 karakter.")
      .max(80, "Maksimal 80 karakter."),
    type: z.enum(["income", "expense", "transfer"]),
    amount: z.coerce
      .number()
      .int("Gunakan nominal rupiah bulat.")
      .positive("Nominal harus lebih dari nol.")
      .max(9_000_000_000_000, "Nominal terlalu besar."),
    date: z.string().min(1, "Pilih tanggal."),
    time: z.string().min(1, "Pilih waktu."),
    categoryId: z.string(),
    walletId: z.string().min(1, "Pilih wallet."),
    toWalletId: z.string().optional(),
    note: z.string().max(250, "Catatan maksimal 250 karakter."),
  })
  .superRefine((value, ctx) => {
    if (!Number.isFinite(new Date(`${value.date}T${value.time}`).getTime()))
      ctx.addIssue({
        code: "custom",
        path: ["date"],
        message: "Tanggal tidak valid.",
      });
    if (value.type !== "transfer" && !value.categoryId)
      ctx.addIssue({
        code: "custom",
        path: ["categoryId"],
        message: "Pilih kategori.",
      });
    if (
      value.type === "transfer" &&
      (!value.toWalletId || value.toWalletId === value.walletId)
    )
      ctx.addIssue({
        code: "custom",
        path: ["toWalletId"],
        message: "Pilih wallet tujuan yang berbeda.",
      });
  });
