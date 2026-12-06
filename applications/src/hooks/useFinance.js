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
import { createDemoFinance } from "@/services/demo/finance";
import { CATEGORIES } from "@/constants/finance";
import { today } from "@/helpers/format";
import { auth as firebaseAuth } from "@/lib/firebase";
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
const demoTemplates = [
  "Personal Budget",
  "Family Budget",
  "Business Budget",
  "Student Budget",
  "Travel Budget",
  "Healthy Lifestyle Budget",
  "Event Budget",
].map((name, index) => ({
  id: "demo-template-" + index,
  name,
  description: "Contoh rencana anggaran untuk dijelajahi.",
  type: "personal",
  categories: [
    { categoryId: "food", percentage: 50 },
    { categoryId: "transport", percentage: 50 },
  ],
}));
export function useFinance() {
  const { user, ready, loading: authLoading, sessionVersion = 0 } = useAuth();
  const client = useQueryClient();
  const uid = user?.uid || null;
  const sameSession = () =>
    Boolean(uid && firebaseAuth?.currentUser?.uid === uid);
  const assertSession = () => {
    if (!sameSession()) {
      const error = new Error(
        "Sesi akun berubah. Muat ulang data sebelum melanjutkan.",
      );
      error.code = "app/session-changed";
      throw error;
    }
  };
  const isDemo = !uid && !authLoading;
  const demoDay = today();
  const demo = useMemo(
    () => (isDemo ? createDemoFinance(new Date(demoDay + "T12:00:00")) : null),
    [isDemo, demoDay],
  );
  const initialized = useQuery({
    queryKey: ["finance-initialize", uid, sessionVersion],
    queryFn: async () => {
      assertSession();
      const result = await cashflowyCommand("initialize", {});
      assertSession();
      return result;
    },
    enabled: Boolean(uid && ready && !authLoading),
    staleTime: Infinity,
    retry: (count, error) =>
      count < 1 &&
      ["functions/unavailable", "functions/deadline-exceeded"].includes(
        error.code || error.cause?.code,
      ),
  });
  const canWrite = Boolean(
    uid && ready && !authLoading && initialized.isSuccess && sameSession(),
  );
  const queries = useQueries({
    queries: NAMES.map((name) => ({
      queryKey: ["finance", uid, name],
      queryFn: async () => {
        assertSession();
        const rows = await services[name].list();
        assertSession();
        return rows;
      },
      enabled: canWrite,
      staleTime: 30000,
      retry: (count, error) =>
        count < 1 &&
        !["app/session-changed", "permission-denied"].includes(error.code),
    })),
  });
  const data = Object.fromEntries(
    NAMES.map((name, index) => [
      name,
      canWrite ? queries[index].data || EMPTY : EMPTY,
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
      if (!canWrite)
        throw new Error("Masuk ke akun terlebih dahulu untuk menyimpan data.");
      assertSession();
      if (!services[name]?.save) throw new Error("Jenis data tidak didukung.");
      return services[name].save(record);
    },
    onSuccess: invalidateFinance,
  });
  const remove = useMutation({
    mutationFn: ({ name, id }) => {
      if (!canWrite)
        throw new Error("Masuk ke akun terlebih dahulu untuk menghapus data.");
      assertSession();
      if (!services[name]?.remove)
        throw new Error("Jenis data tidak didukung.");
      return services[name].remove(id);
    },
    onSuccess: invalidateFinance,
  });
  const copy = useMutation({
    mutationFn: (templateId) => {
      if (!canWrite) throw new Error("Masuk untuk menyalin template.");
      assertSession();
      return budgetTemplatesService.copySystem(templateId);
    },
    onSuccess: invalidateFinance,
  });
  const mark = useMutation({
    mutationFn: ({ id, isRead }) => {
      if (!canWrite) throw new Error("Masuk untuk mengubah notifikasi.");
      assertSession();
      return notificationsService.markRead(id, isRead);
    },
    onSuccess: invalidateFinance,
  });
  return {
    user,
    firebaseReady: ready,
    canWrite,
    isDemo,
    transactions: demo?.transactions || transactionRows,
    wallets: demo?.wallets || data.wallets,
    budgets: demo?.budgets || data.budgets,
    goals:
      demo?.goals || data.goals.filter((goal) => goal.status !== "cancelled"),
    profile:
      demo?.profile ||
      data.profile.find((item) => item.id === "settings") ||
      {},
    categories: isDemo ? CATEGORIES : data.categories,
    budgetTemplates: data.budgetTemplates,
    systemTemplates: isDemo ? demoTemplates : data.systemTemplates,
    notifications: data.notifications,
    monthlySummaries: data.monthlySummaries,
    isLoading:
      Boolean(uid && ready && initialized.isPending) ||
      queries.some((query) => query.isFetching && !query.data),
    error: initialized.error || queries.find((query) => query.error)?.error,
    saveRecord: (name, record) => save.mutateAsync({ name, record }),
    removeRecord: (name, id) => remove.mutateAsync({ name, id }),
    copyTemplate: (templateId) => copy.mutateAsync(templateId),
    markNotificationRead: (id, isRead = true) =>
      mark.mutateAsync({ id, isRead }),
    refresh,
  };
}
