import { describe, expect, it } from "vitest";
import { transactionFormSchema } from "./transactionFormSchema";

const expense = {
  name: "Makan siang",
  type: "expense",
  amount: 25_000,
  date: "2026-12-04",
  time: "12:30",
  categoryId: "food",
  walletId: "cash",
  note: "",
};

describe("tanggal dan waktu transaksi", () => {
  it.each(["2026-02-30", "2026-02-29", "2026-04-31"])(
    "menolak tanggal kalender %s sebelum memanggil penyimpanan",
    (date) => {
      const result = transactionFormSchema.safeParse({ ...expense, date });
      expect(result.success).toBe(false);
      expect(result.error.issues).toEqual(
        expect.arrayContaining([expect.objectContaining({ path: ["date"] })]),
      );
    },
  );

  it.each(["24:00", "12:60", "9:30", "12:30:00"])(
    "menolak waktu %s di luar format jam lokal",
    (time) => {
      const result = transactionFormSchema.safeParse({ ...expense, time });
      expect(result.success).toBe(false);
      expect(result.error.issues).toEqual(
        expect.arrayContaining([expect.objectContaining({ path: ["time"] })]),
      );
    },
  );

  it("menerima tanggal kabisat dan waktu di batas pergantian hari", () => {
    for (const time of ["00:00", "23:59"]) {
      expect(
        transactionFormSchema.safeParse({
          ...expense,
          date: "2028-02-29",
          time,
        }).success,
      ).toBe(true);
    }
  });
});
