import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { transactionsService } from "@/services/firestore/transactions.service";
import { walletsService } from "@/services/firestore/wallets.service";
import { budgetsService } from "@/services/firestore/budgets.service";
import { goalsService } from "@/services/firestore/goals.service";
import { profileService } from "@/services/firestore/profile.service";
import { createDemoFinance } from "@/services/demo/finance";
import { today } from "@/helpers/format";
const services = {
  transactions: transactionsService,
  wallets: walletsService,
  budgets: budgetsService,
  goals: goalsService,
  profile: profileService,
};
const EMPTY = [];
export function useFinance() {
  const { user, ready, loading: authLoading } = useAuth();
  const client = useQueryClient();
  const uid = user?.uid || null;
  const canWrite = Boolean(uid && ready);
  const isDemo = !uid && !authLoading;
  const demoDay = today();
  const demo = useMemo(
    () => (isDemo ? createDemoFinance(new Date(`${demoDay}T12:00:00`)) : null),
    [isDemo, demoDay],
  );
  const options = (name) => ({
    queryKey: ["finance", uid, name],
    queryFn: () => services[name].list(),
    enabled: Boolean(uid && ready),
    staleTime: 30_000,
    retry: 1,
  });
  const transactions = useQuery(options("transactions"));
  const wallets = useQuery(options("wallets"));
  const budgets = useQuery(options("budgets"));
  const goals = useQuery(options("goals"));
  const profile = useQuery(options("profile"));
  const save = useMutation({
    mutationFn: ({ name, record }) => {
      if (!canWrite)
        throw new Error("Masuk ke akun terlebih dahulu untuk menyimpan data.");
      return services[name].save(record);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ["finance", uid] }),
  });
  const remove = useMutation({
    mutationFn: ({ name, id }) => {
      if (!canWrite)
        throw new Error("Masuk ke akun terlebih dahulu untuk menghapus data.");
      return services[name].remove(id);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ["finance", uid] }),
  });
  return {
    user,
    firebaseReady: ready,
    canWrite,
    isDemo,
    transactions: demo?.transactions || transactions.data || EMPTY,
    wallets: demo?.wallets || wallets.data || EMPTY,
    budgets: demo?.budgets || budgets.data || EMPTY,
    goals: demo?.goals || goals.data || EMPTY,
    profile:
      demo?.profile ||
      profile.data?.find((item) => item.id === "settings") ||
      {},
    isLoading: [transactions, wallets, budgets, goals, profile].some(
      (q) => q.isFetching && !q.data,
    ),
    error: [transactions, wallets, budgets, goals, profile].find((q) => q.error)
      ?.error,
    saveRecord: (name, record) => save.mutateAsync({ name, record }),
    removeRecord: (name, id) => remove.mutateAsync({ name, id }),
  };
}
