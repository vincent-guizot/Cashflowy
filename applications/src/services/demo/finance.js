import { format } from "date-fns";
import { getTotals } from "@/helpers/finance";

export function createDemoFinance(now = new Date()) {
  const dateAt = (offset, day) => {
    const lastDay = new Date(
      now.getFullYear(),
      now.getMonth() + offset + 1,
      0,
    ).getDate();
    return format(
      new Date(
        now.getFullYear(),
        now.getMonth() + offset,
        Math.min(day, lastDay, offset === 0 ? now.getDate() : lastDay),
        12,
      ),
      "yyyy-MM-dd",
    );
  };
  const month = dateAt(0, 1).slice(0, 7);
  const previousMonth = dateAt(-1, 1).slice(0, 7);
  const bank = "demo-wallet-bank";
  const cash = "demo-wallet-cash";
  const ewallet = "demo-wallet-ewallet";
  const transactions = [
    {
      id: "demo-income-salary",
      name: "Gaji bulanan",
      type: "income",
      amount: 6_800_000,
      date: dateAt(0, 1),
      categoryId: "salary",
      walletId: bank,
      note: "Contoh pemasukan rutin bulanan",
    },
    {
      id: "demo-income-freelance",
      name: "Proyek desain freelance",
      type: "income",
      amount: 1_250_000,
      date: dateAt(0, 2),
      categoryId: "freelance",
      walletId: bank,
      note: "Pembayaran proyek sampingan",
    },
    {
      id: "demo-transfer-cash",
      name: "Isi uang tunai",
      type: "transfer",
      amount: 500_000,
      date: dateAt(0, 2),
      categoryId: "transfer",
      walletId: bank,
      toWalletId: cash,
      note: "Untuk kebutuhan harian",
    },
    {
      id: "demo-transfer-ewallet",
      name: "Top up dompet digital",
      type: "transfer",
      amount: 200_000,
      date: dateAt(0, 3),
      categoryId: "transfer",
      walletId: bank,
      toWalletId: ewallet,
      note: "Saldo transportasi dan pembayaran digital",
    },
    {
      id: "demo-expense-food",
      name: "Belanja makanan mingguan",
      type: "expense",
      amount: 420_000,
      date: dateAt(0, 3),
      categoryId: "food",
      walletId: cash,
      note: "Sayur, buah, dan bahan masakan",
    },
    {
      id: "demo-expense-transport",
      name: "Transportasi ke kantor",
      type: "expense",
      amount: 85_000,
      date: dateAt(0, 4),
      categoryId: "transport",
      walletId: ewallet,
      note: "Perjalanan harian",
    },
  ];

  for (let offset = 1; offset <= 5; offset += 1) {
    transactions.push(
      {
        id: `demo-history-${offset}-income`,
        name: "Gaji bulanan",
        type: "income",
        amount: 6_800_000 - offset * 100_000,
        date: dateAt(-offset, 1),
        categoryId: "salary",
        walletId: bank,
        note: "Contoh riwayat pemasukan",
      },
      {
        id: `demo-history-${offset}-food`,
        name: "Kebutuhan makan bulanan",
        type: "expense",
        amount: 400_000 + offset * 20_000,
        date: dateAt(-offset, 12),
        categoryId: "food",
        walletId: bank,
        note: "Contoh riwayat pengeluaran makanan",
      },
      {
        id: `demo-history-${offset}-transport`,
        name: "Transportasi bulanan",
        type: "expense",
        amount: 180_000 + offset * 10_000,
        date: dateAt(-offset, 18),
        categoryId: "transport",
        walletId: bank,
        note: "Contoh riwayat transportasi",
      },
      {
        id: `demo-history-${offset}-bills`,
        name: "Listrik dan internet",
        type: "expense",
        amount: 850_000 + offset * 25_000,
        date: dateAt(-offset, 25),
        categoryId: "bills",
        walletId: bank,
        note: "Contoh tagihan rutin",
      },
    );
  }

  const totalBalance = 1_000_000_000_000;
  const cashOpeningBalance = 200_000;
  const ewalletOpeningBalance = 75_000;
  const bankOpeningBalance =
    totalBalance -
    getTotals(transactions).net -
    cashOpeningBalance -
    ewalletOpeningBalance;

  return {
    transactions,
    wallets: [
      {
        id: bank,
        name: "Rekening Utama",
        openingBalance: bankOpeningBalance,
        color: "#40ace3",
        kind: "bank",
      },
      {
        id: cash,
        name: "Dompet Tunai",
        openingBalance: cashOpeningBalance,
        color: "#ffab3d",
        kind: "cash",
      },
      {
        id: ewallet,
        name: "Dompet Digital",
        openingBalance: ewalletOpeningBalance,
        color: "#a674df",
        kind: "ewallet",
      },
    ],
    budgets: [
      {
        id: "demo-budget-food",
        name: "Makanan & Minuman",
        categoryId: "food",
        amount: 500_000,
        month,
        alertThreshold: 80,
        notifications: true,
      },
      {
        id: "demo-budget-transport",
        name: "Transportasi",
        categoryId: "transport",
        amount: 300_000,
        month,
        alertThreshold: 80,
        notifications: true,
      },
      {
        id: "demo-budget-history-food",
        name: "Makanan & Minuman",
        categoryId: "food",
        amount: 500_000,
        month: previousMonth,
        alertThreshold: 80,
        notifications: true,
      },
      {
        id: "demo-budget-history-transport",
        name: "Transportasi",
        categoryId: "transport",
        amount: 300_000,
        month: previousMonth,
        alertThreshold: 80,
        notifications: true,
      },
    ],
    goals: [
      {
        id: "demo-goal-emergency",
        name: "Dana Darurat",
        target: 10_000_000,
        saved: 4_000_000,
        emoji: "🛟",
        deadline: dateAt(6, 15),
      },
      {
        id: "demo-goal-holiday",
        name: "Liburan Bersama",
        target: 4_000_000,
        saved: 3_000_000,
        emoji: "🏖️",
        deadline: dateAt(3, 20),
      },
    ],
    profile: {
      id: "settings",
      name: "Vincent SG",
      currency: "IDR",
      notifications: true,
      budgetAlertThreshold: 80,
      budgetMonthlySummary: true,
    },
  };
}
