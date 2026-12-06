import { describe, it, expect } from "vitest";
import {
  budgetSpent,
  filterTransactions,
  getTotals,
  monthKey,
  walletBalance,
} from "./finance";
import { transactionSchema, profileSchema } from "@/constants/schemas";
import { getFirebaseConfig } from "@/lib/firebase/app";
const rows = [
  {
    id: "1",
    name: "Gaji",
    type: "income",
    amount: 1000000,
    walletId: "cash",
    categoryId: "salary",
    date: "2026-12-01T08:00:00",
  },
  {
    id: "2",
    name: "Makan",
    type: "expense",
    amount: 50000,
    walletId: "cash",
    categoryId: "food",
    date: "2026-12-01T12:00:00",
  },
  {
    id: "3",
    name: "Pindah saldo",
    type: "transfer",
    amount: 200000,
    walletId: "cash",
    toWalletId: "bank",
    categoryId: "transfer",
    date: "2026-12-02T00:30:00",
  },
];
describe("perhitungan keuangan", () => {
  it("transfer mengubah dua wallet tanpa menambah pemasukan atau pengeluaran", () => {
    expect(getTotals(rows)).toEqual({
      income: 1000000,
      expense: 50000,
      transfer: 200000,
      net: 950000,
    });
    expect(walletBalance({ id: "cash", openingBalance: 100000 }, rows)).toBe(
      850000,
    );
    expect(walletBalance({ id: "bank", openingBalance: 0 }, rows)).toBe(200000);
  });
  it("memfilter transaksi dengan gabungan tanggal, kategori, nominal dan wallet", () => {
    expect(
      filterTransactions(rows, {
        type: "expense",
        month: "2026-12",
        categoryId: "food",
        min: 10000,
        max: 100000,
      }).map((r) => r.id),
    ).toEqual(["2"]);
    expect(
      filterTransactions(rows, { walletId: "bank" }).map((r) => r.id),
    ).toEqual(["3"]);
    expect(
      filterTransactions(rows, { start: "2026-12-02", end: "2026-12-02" }).map(
        (r) => r.id,
      ),
    ).toEqual(["3"]);
  });
  it("menghitung budget hanya untuk pengeluaran dalam kategori dan bulan yang tepat", () => {
    expect(budgetSpent({ categoryId: "food", month: "2026-12" }, rows)).toBe(
      50000,
    );
    expect(budgetSpent({ categoryId: "food", month: "2026-11" }, rows)).toBe(0);
  });
  it("membentuk bulan dari tanggal lokal tanpa bergeser ke UTC", () => {
    expect(monthKey(new Date(2026, 11, 1, 0, 30))).toBe("2026-12");
  });
});
describe("konfigurasi dan data", () => {
  it("tidak mengaktifkan Firebase dengan konfigurasi kosong atau template lama", () => {
    expect(getFirebaseConfig({})).toBeNull();
    expect(getFirebaseConfig({ VITE_FIREBASE_APIKEY: "legacy" })).toBeNull();
  });
  it("mengaktifkan Firestore tanpa mewajibkan bucket Storage", () => {
    const env = {
      VITE_FIREBASE_API_KEY: "test-api-key",
      VITE_FIREBASE_AUTH_DOMAIN: "demo-cashflowy.firebaseapp.com",
      VITE_FIREBASE_PROJECT_ID: "demo-cashflowy",
      VITE_FIREBASE_MESSAGING_SENDER_ID: "123456789",
      VITE_FIREBASE_APP_ID: "1:123456789:web:cashflowy-test",
    };
    expect(getFirebaseConfig(env)).toEqual({
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    });
    expect(
      getFirebaseConfig({ ...env, VITE_FIREBASE_STORAGE_BUCKET: "" }),
    ).not.toHaveProperty("storageBucket");
    expect(
      getFirebaseConfig({
        ...env,
        VITE_FIREBASE_STORAGE_BUCKET: "demo-cashflowy.firebasestorage.app",
      }),
    ).toHaveProperty("storageBucket", "demo-cashflowy.firebasestorage.app");
    for (const key of Object.keys(env)) {
      for (const missing of [undefined, "", " ", "your-value"]) {
        expect(getFirebaseConfig({ ...env, [key]: missing })).toBeNull();
      }
    }
  });
  it("menolak tanggal kalender yang tidak ada dan menerima tanggal dini hari", () => {
    expect(
      transactionSchema.safeParse({ ...rows[0], date: "2026-02-30T12:00:00" })
        .success,
    ).toBe(false);
    expect(
      transactionSchema.safeParse({ ...rows[0], date: "2026-12-01T00:30:00" })
        .success,
    ).toBe(true);
  });
  it("menolak nominal transfer negatif, pecahan dan wallet tujuan yang sama", () => {
    for (const amount of [-1, 0, 1.5])
      expect(transactionSchema.safeParse({ ...rows[2], amount }).success).toBe(
        false,
      );
    expect(
      transactionSchema.safeParse({ ...rows[2], toWalletId: "cash" }).success,
    ).toBe(false);
  });
  it("menjaga batas nominal pada pengaturan profil", () => {
    expect(profileSchema.safeParse({ budgetMax: 1.5 }).success).toBe(false);
    expect(
      profileSchema.safeParse({ budgetMax: 9_000_000_000_001 }).success,
    ).toBe(false);
  });
});
