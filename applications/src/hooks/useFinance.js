import { useMemo } from "react";
import {
  useQuery,
  useQueries,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { transactionsService } from "@/services/firestore/transactions.service";
import { walletsService } from "@/services/firestore/wallets.service";
import { budgetsService } from "@/services/firestore/budgets.service";
import { goalsService } from "@/services/firestore/goals.service";
import { profileService } from "@/services/firestore/profile.service";
import {
  categoriesService,
  budgetTemplatesService,
  notificationsService,
  monthlySummariesService,
} from "@/services/firestore/catalog.service";
import { cashflowyCommand } from "@/services/firestore/command";
import { auth as firebaseAuth } from "@/firebase";
import { ledgerFromTransactions } from "@/helpers/finance";
const services = {
  transactions: transactionsService,
  wallets: walletsService,
  budgets: budgetsService,
  goals: goalsService,
  profile: profileService,
  categories: categoriesService,
  budgetTemplates: budgetTemplatesService,
  notifications: notificationsService,
  monthlySummaries: monthlySummariesService,
  systemTemplates: { list: budgetTemplatesService.system },
};
const NAMES = Object.keys(services);
const EMPTY = [];
const isBackendUnavailable = (error) =>
  [
    "functions/unavailable",
    "functions/deadline-exceeded",
    "unavailable",
    "deadline-exceeded",
    "firestore/direct-rules-pending",
  ].includes(
    error?.code || error?.cause?.code,
  );
export function useFinance() {
  const { user, ready, loading: authLoading, sessionVersion = 0 } = useAuth();
  const client = useQueryClient();
  const uid = user?.uid || null;
  const sameSession = () =>
    Boolean(uid && firebaseAuth?.currentUser?.uid === uid);
  const hasSession = ready && !authLoading && sameSession();
  const assertSession = () => {
    if (!sameSession()) {
      const error = new Error(
        "Sesi akun berubah. Muat ulang data sebelum melanjutkan.",
      );
      error.code = "app/session-changed";
      throw error;
    }
  };
  const initialized = useQuery({
    queryKey: ["finance-initialize", uid, sessionVersion],
    queryFn: async () => {
      assertSession();
      const result = await cashflowyCommand("initialize", {});
      assertSession();
      return result;
    },
    enabled: hasSession,
    staleTime: Infinity,
    retry: (count, error) => count < 1 && isBackendUnavailable(error),
  });
  const checkingReadAccess = hasSession && isBackendUnavailable(initialized.error);
  const readAccess = useQuery({
    queryKey: ["finance-read-access", uid, sessionVersion],
    queryFn: async () => {
      assertSession();
      const { claims } = await user.getIdTokenResult();
      assertSession();
      if (claims.privatestackApps?.cashflowy !== true) {
        const error = new Error("Akun belum memiliki izin Cashflowy.");
        error.code = "permission-denied";
        throw error;
      }
      return true;
    },
    enabled: checkingReadAccess,
    staleTime: Infinity,
    retry: false,
  });
  const directTransactions = initialized.data?.directTransactions === true;
  const canWriteTransactions = hasSession && initialized.isSuccess;
  const canWrite = canWriteTransactions && !directTransactions;
  const readOnly = checkingReadAccess && readAccess.isSuccess;
  const canRead = canWriteTransactions || readOnly;
  const writeError = readOnly ? initialized.error : null;
  const assertWritable = (message, name) => {
    if (!(name === "transactions" ? canWriteTransactions : canWrite)) {
      throw writeError || new Error(
        directTransactions
          ? "Penyimpanan langsung saat ini tersedia untuk transaksi."
          : message,
      );
    }
    assertSession();
  };
  const queries = useQueries({
    queries: NAMES.map((name) => ({
      queryKey: ["finance", uid, name, sessionVersion, initialized.isSuccess],
      queryFn: async () => {
        assertSession();
        const rows = await services[name].list();
        assertSession();
        return rows;
      },
      enabled: canRead && !(directTransactions && name === "monthlySummaries"),
      staleTime: 30000,
      retry: (count, error) =>
        count < 1 &&
        !["app/session-changed", "permission-denied"].includes(error.code),
    })),
  });
  const data = Object.fromEntries(
    NAMES.map((name, index) => [
      name,
      canRead ? queries[index].data || EMPTY : EMPTY,
    ]),
  );
  const transactionRows = useMemo(
    () =>
      data.transactions.map((record) => ({
        ...record,
        category: data.categories.find(
          (category) => category.id === record.categoryId,
        ),
      })),
    [data.transactions, data.categories],
  );
  const transactionsLoaded =
    queries[NAMES.indexOf("transactions")].data !== undefined;
  const ledger = useMemo(
    () =>
      directTransactions && transactionsLoaded
        ? ledgerFromTransactions(data.wallets, data.budgets, data.transactions)
        : null,
    [
      directTransactions,
      transactionsLoaded,
      data.wallets,
      data.budgets,
      data.transactions,
    ],
  );
  const invalidateFinance = () =>
    client.invalidateQueries({ queryKey: ["finance", uid] });
  const refresh = async () => {
    if (!uid) return;
    assertSession();
    await user.getIdToken?.(true);
    assertSession();
    await client.invalidateQueries({ queryKey: ["finance-initialize", uid] });
    await invalidateFinance();
  };
  const save = useMutation({
    mutationFn: ({ name, record }) => {
      assertWritable("Masuk ke akun terlebih dahulu untuk menyimpan data.", name);
      if (!services[name]?.save) throw new Error("Jenis data tidak didukung.");
      return services[name].save(record);
    },
    onSuccess: invalidateFinance,
  });
  const remove = useMutation({
    mutationFn: ({ name, id }) => {
      assertWritable("Masuk ke akun terlebih dahulu untuk menghapus data.", name);
      if (!services[name]?.remove)
        throw new Error("Jenis data tidak didukung.");
      return services[name].remove(id);
    },
    onSuccess: invalidateFinance,
  });
  const copy = useMutation({
    mutationFn: (templateId) => {
      assertWritable("Masuk untuk menyalin template.");
      return budgetTemplatesService.copySystem(templateId);
    },
    onSuccess: invalidateFinance,
  });
  const mark = useMutation({
    mutationFn: ({ id, isRead }) => {
      assertWritable("Masuk untuk mengubah notifikasi.");
      return notificationsService.markRead(id, isRead);
    },
    onSuccess: invalidateFinance,
  });
  return {
    user,
    sessionVersion,
    firebaseReady: ready,
    canRead,
    canWrite,
    canWriteTransactions,
    writeError,
    transactions: transactionRows,
    wallets: ledger?.wallets ?? data.wallets,
    budgets: ledger?.budgets ?? data.budgets,
    goals: data.goals.filter((goal) => goal.status !== "cancelled"),
    profile:
      data.profile.find((item) => item.id === "settings") ||
      {},
    categories: data.categories,
    budgetTemplates: data.budgetTemplates,
    systemTemplates: data.systemTemplates,
    notifications: data.notifications,
    monthlySummaries: ledger?.monthlySummaries ?? data.monthlySummaries,
    isLoading:
      (hasSession && initialized.isPending) ||
      (checkingReadAccess && readAccess.isPending) ||
      queries.some((query) => query.isFetching && !query.data),
    error:
      (checkingReadAccess ? readAccess.error : initialized.error) ||
      queries.find((query) => query.error)?.error,
    saveRecord: (name, record) => save.mutateAsync({ name, record }),
    removeRecord: (name, id) => remove.mutateAsync({ name, id }),
    copyTemplate: (templateId) => copy.mutateAsync(templateId),
    markNotificationRead: (id, isRead = true) =>
      mark.mutateAsync({ id, isRead }),
    refresh,
  };
}
