import { z } from "zod";
import { CATEGORIES } from "./finance";
const money = z.coerce
  .number()
  .int("Gunakan nominal rupiah bulat")
  .min(1, "Nominal harus lebih dari nol")
  .max(9_000_000_000_000);
const identifier = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[^/]+$/);
const date = z
  .string()
  .refine(
    (value) =>
      /^\d{4}-\d{2}-\d{2}(T.*)?$/.test(value) &&
      !Number.isNaN(Date.parse(value)) &&
      new Date(value.slice(0, 10) + "T12:00:00Z").toISOString().slice(0, 10) ===
        value.slice(0, 10),
    "Tanggal tidak valid",
  );
const category = z.enum(CATEGORIES.map((item) => item.id));
export const transactionSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    type: z.enum(["income", "expense", "transfer"]),
    amount: money,
    date,
    categoryId: category,
    walletId: identifier,
    toWalletId: z.string().optional(),
    note: z.string().max(500).optional().default(""),
  })
  .superRefine((record, ctx) => {
    if (
      record.type === "transfer" &&
      (!record.toWalletId || record.toWalletId === record.walletId)
    )
      ctx.addIssue({
        code: "custom",
        path: ["toWalletId"],
        message: "Pilih wallet tujuan yang berbeda",
      });
  });
export const walletSchema = z.object({
  name: z.string().trim().min(1).max(80),
  openingBalance: z.coerce
    .number()
    .int()
    .min(-9_000_000_000_000)
    .max(9_000_000_000_000),
  color: z.string().max(40).optional().default("#40ace3"),
  kind: z.enum(["cash", "bank", "ewallet"]).default("cash"),
});
export const budgetSchema = z.object({
  name: z.string().trim().min(1).max(100),
  categoryId: category,
  amount: money,
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  alertThreshold: z.coerce.number().min(1).max(100).default(80),
  notifications: z.boolean().default(true),
});
export const goalSchema = z.object({
  name: z.string().trim().min(1).max(100),
  target: money,
  saved: z.coerce.number().int().min(0).max(9_000_000_000_000),
  emoji: z.string().max(16).optional().default("🎯"),
  deadline: z.string().optional(),
});
export const profileSchema = z.object({
  name: z.string().trim().max(100).optional(),
  currency: z.literal("IDR").optional(),
  notifications: z.boolean().optional(),
  budgetPeriod: z.string().max(20).optional(),
  budgetAlertThreshold: z.coerce.number().min(1).max(100).optional(),
  budgetMonthlySummary: z.boolean().optional(),
  budgetThreshold: z.coerce.number().min(1).max(100).optional(),
  budgetNotifications: z.boolean().optional(),
  budgetRollover: z.boolean().optional(),
  budgetCategory: z.string().max(40).optional(),
  budgetMethod: z.string().max(40).optional(),
  budgetOverAlert: z.boolean().optional(),
  budgetSummary: z.boolean().optional(),
  budgetMax: z.coerce.number().int().min(0).max(9_000_000_000_000).optional(),
  budgetTolerance: z.coerce.number().min(0).max(100).optional(),
  budgetLock: z.boolean().optional(),
});
export const recordSchemas = {
  transactions: transactionSchema,
  wallets: walletSchema,
  budgets: budgetSchema,
  goals: goalSchema,
  profile: profileSchema,
};
