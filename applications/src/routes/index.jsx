import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import MobileShell from "@/layouts/MobileShell";
import {
  HomePage,
  NotFoundPage,
  RecentTransactionsPage,
  FinancialSummaryPage,
  CashFlowOverviewPage,
} from "@/pages/dashboard/DashboardPages";

const load = (file, name) =>
  lazy(() => file().then((module) => ({ default: module[name] })));
const auth = () => import("@/pages/auth/AuthPages");
const onboarding = () => import("@/pages/onboarding/OnboardingPages");
const transactions = () => import("@/pages/transactions/TransactionPages");
const wallets = () => import("@/pages/wallets/WalletPages");
const reports = () => import("@/pages/reports/ReportPages");
const budgets = () => import("@/pages/budgets/BudgetPages");
const Login = load(auth, "LoginPage"),
  Register = load(auth, "RegisterPage"),
  Forgot = load(auth, "ForgotPasswordPage"),
  Setup = load(auth, "SetupPage");
const Splash = load(onboarding, "SplashPage"),
  Onboarding = load(onboarding, "OnboardingPage");
const Profile = load(
    () => import("@/pages/profile/ProfilePages"),
    "ProfilePage",
  ),
  Goals = load(() => import("@/pages/goals/GoalPages"), "GoalsPage");
const Notifications = load(
  () => import("@/pages/notifications/NotificationsPage"),
  "NotificationsPage",
);
const Categories = load(
  () => import("@/pages/categories/CategoriesPage"),
  "CategoriesPage",
);
const routeEntries = [
  ["/splash", Splash],
  ["/onboarding/:step", Onboarding],
  ["/login", Login],
  ["/register", Register],
  ["/forgot-password", Forgot],
  ["/setup", Setup],
  ["/profile", Profile],
  ["/goals", Goals],
  ["/notifications", Notifications],
  ["/categories", Categories],
  ...[
    ["/transactions", "TransactionsPage"],
    ["/transactions/new", "TransactionFormPage"],
    ["/transactions/search", "TransactionSearchPage"],
    ["/transactions/filter", "TransactionFilterPage"],
    ["/transactions/:id", "TransactionDetailPage"],
    ["/transactions/:id/edit", "TransactionFormPage"],
  ].map(([path, name]) => [path, load(transactions, name)]),
  ...[
    ["/wallets", "WalletsPage"],
    ["/wallets/:id", "WalletDetailPage"],
  ].map(([path, name]) => [path, load(wallets, name)]),
  ...[
    ["/reports", "ReportsPage"],
    ["/reports/income", "IncomeReportPage"],
    ["/reports/expense", "ExpenseReportPage"],
    ["/reports/cash-flow", "CashFlowReportPage"],
    ["/reports/comparison", "ComparisonReportPage"],
    ["/reports/categories", "CategoryReportPage"],
    ["/reports/custom", "CustomReportPage"],
  ].map(([path, name]) => [path, load(reports, name)]),
  ...[
    ["/budgets", "BudgetOverviewPage"],
    ["/budgets/new", "BudgetFormPage"],
    ["/budgets/:id/edit", "BudgetFormPage"],
    ["/budgets/alerts", "BudgetAlertsPage"],
    ["/budgets/history", "BudgetHistoryPage"],
    ["/budgets/calendar", "BudgetCalendarPage"],
    ["/budgets/settings", "BudgetSettingsPage"],
    ["/budgets/templates", "BudgetTemplatesPage"],
  ].map(([path, name]) => [path, load(budgets, name)]),
];
export function AppRoutes() {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          className="grid min-h-dvh place-items-center bg-orange-50 text-orange-600"
        >
          Menyiapkan Cashflowy…
        </div>
      }
    >
      <Routes>
        <Route element={<MobileShell />}>
          <Route index element={<HomePage />} />
          {routeEntries.map(([path, Component]) => (
            <Route key={path} path={path} element={<Component />} />
          ))}
          <Route
            path="/recent-transactions"
            element={<RecentTransactionsPage />}
          />
          <Route path="/financial-summary" element={<FinancialSummaryPage />} />
          <Route path="/cash-flow" element={<CashFlowOverviewPage />} />
          <Route
            path="/budget/settings"
            element={<Navigate to="/budgets/settings" replace />}
          />
          <Route path="/budget" element={<Navigate to="/budgets" replace />} />
          <Route
            path="/reports/category"
            element={<Navigate to="/reports/categories" replace />}
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
