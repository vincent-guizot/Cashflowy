import { budgetSpent, monthKey } from "./finance";
import { formatMoney } from "./format";

export function deriveNotifications(
  { budgets = [], transactions = [], goals = [], profile = {} },
  now = new Date(),
) {
  if (profile.notifications === false) return [];

  const month = monthKey(now);
  const budgetUpdates =
    profile.budgetNotifications === false
      ? []
      : budgets.flatMap((budget) => {
          if (
            budget.month !== month ||
            budget.notifications === false ||
            budget.amount <= 0
          )
            return [];
          const spent = budgetSpent(budget, transactions);
          const progress = (spent / budget.amount) * 100;
          if (progress < (budget.alertThreshold ?? 80)) return [];
          const percentage = progress.toLocaleString("id-ID", {
            maximumFractionDigits: 1,
          });
          return [
            {
              id: `budget:${budget.id}`,
              kind: "budget",
              tone: progress >= 100 ? "danger" : "warning",
              title:
                progress > 100
                  ? `Budget ${budget.name} terlewati`
                  : progress === 100
                    ? `Batas ${budget.name} tercapai`
                    : `${budget.name} mendekati batas`,
              description: `${formatMoney(spent)} dari ${formatMoney(budget.amount)} terpakai (${percentage}%). Tinjau kembali rencana belanjamu.`,
              to: `/budgets/${budget.id}/edit`,
            },
          ];
        });

  const goalUpdates = goals.flatMap((goal) => {
    if (goal.saved <= 0 || goal.target <= 0) return [];
    const achieved = goal.saved >= goal.target;
    const progress = ((goal.saved / goal.target) * 100).toLocaleString(
      "id-ID",
      { maximumFractionDigits: 1 },
    );
    return [
      {
        id: `goal:${goal.id}`,
        kind: "goal",
        tone: achieved ? "success" : "info",
        title: achieved
          ? `Target ${goal.name} tercapai`
          : `${goal.name} semakin dekat`,
        description: achieved
          ? `${formatMoney(goal.saved)} sudah terkumpul dari target ${formatMoney(goal.target)}. Rayakan langkah baikmu!`
          : `${formatMoney(goal.saved)} dari ${formatMoney(goal.target)} sudah terkumpul (${progress}%). Selangkah lagi menuju rencanamu.`,
        to: "/goals",
      },
    ];
  });

  return [...budgetUpdates, ...goalUpdates];
}
