const DAY = 86_400_000;
const isoDate = (date) => date.toISOString().slice(0, 10);

export const BUDGET_PERIODS = [
  { id: "daily", label: "Harian" },
  { id: "weekly", label: "Mingguan" },
  { id: "monthly", label: "Bulanan" },
  { id: "yearly", label: "Tahunan" },
];

function calendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  if (Number(value.slice(0, 4)) < 1900 || Number(value.slice(0, 4)) > 2200)
    return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && isoDate(date) === value
    ? date
    : null;
}

function weekKey(date) {
  const thursday = new Date(date);
  thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
  const year = thursday.getUTCFullYear();
  const week = Math.ceil(((thursday - Date.UTC(year, 0, 1)) / DAY + 1) / 7);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

export function currentBudgetDate() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type) => parts.find((entry) => entry.type === type).value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function budgetPeriodKey(type, value = currentBudgetDate()) {
  const date = calendarDate(value);
  if (!date) return "";
  if (type === "daily") return value;
  if (type === "weekly") return weekKey(date);
  if (type === "monthly") return value.slice(0, 7);
  if (type === "yearly") return value.slice(0, 4);
  return "";
}

export function budgetPeriodRange(type, key) {
  const year = Number(String(key).slice(0, 4));
  if (!Number.isInteger(year) || year < 1900 || year > 2200) return null;
  let start;
  let end;
  if (type === "daily") {
    start = calendarDate(key);
    if (start) end = new Date(start.getTime() + DAY);
  } else if (type === "monthly" && /^\d{4}-(0[1-9]|1[0-2])$/.test(key)) {
    start = calendarDate(`${key}-01`);
    if (start)
      end = new Date(
        Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1),
      );
  } else if (type === "yearly" && /^[1-9]\d{3}$/.test(key)) {
    start = calendarDate(`${key}-01-01`);
    end = new Date(Date.UTC(Number(key) + 1, 0, 1));
  } else if (
    type === "weekly" &&
    /^[1-9]\d{3}-W(0[1-9]|[1-4]\d|5[0-3])$/.test(key)
  ) {
    const year = Number(key.slice(0, 4));
    const fourth = new Date(Date.UTC(year, 0, 4));
    start = new Date(
      fourth.getTime() +
        (1 - (fourth.getUTCDay() || 7) + (Number(key.slice(-2)) - 1) * 7) * DAY,
    );
    if (weekKey(start) !== key) return null;
    end = new Date(start.getTime() + 7 * DAY);
  }
  return start && end ? { start: isoDate(start), end: isoDate(end) } : null;
}

export function budgetInMonth(budget, month) {
  const range = budgetPeriodRange(
    budget.periodType || "monthly",
    budget.periodKey || budget.month,
  );
  const selected = budgetPeriodRange("monthly", month);
  return Boolean(
    range &&
    selected &&
    range.start < selected.end &&
    range.end > selected.start,
  );
}

export function budgetPeriodLabel(budget) {
  const type = budget.periodType || "monthly";
  const key = budget.periodKey || budget.month;
  const range = budgetPeriodRange(type, key);
  if (!range) return "Periode belum dipilih";
  if (type === "weekly")
    return `Minggu ${Number(key.slice(-2))} · ${key.slice(0, 4)}`;
  if (type === "yearly") return `Tahun ${key}`;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC",
    ...(type === "daily" ? { day: "numeric" } : {}),
    month: "long",
    year: "numeric",
  }).format(new Date(`${range.start}T12:00:00Z`));
}
