import { format, isValid } from "date-fns";
import { id } from "date-fns/locale";

export function parseLocalDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  const result = new Date(0);
  result.setFullYear(year, month - 1, day);
  result.setHours(12, 0, 0, 0);
  return isValid(result) &&
    result.getFullYear() === year &&
    result.getMonth() === month - 1 &&
    result.getDate() === day
    ? result
    : undefined;
}
export function parseLocalMonth(value) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value || "")
    ? parseLocalDate(value + "-01")
    : undefined;
}
export function localDateValue(date) {
  return format(date, "yyyy-MM-dd");
}
export function localMonthValue(date) {
  return format(date, "yyyy-MM");
}
export function dateLabel(value, compact = false) {
  const date = parseLocalDate(value);
  return date
    ? format(date, compact ? "d MMM yyyy" : "d MMMM yyyy", { locale: id })
    : "";
}
export function monthLabel(value, compact = true) {
  const date = parseLocalMonth(value);
  return date
    ? format(date, compact ? "MMM yyyy" : "MMMM yyyy", { locale: id })
    : "";
}
export const MONTH_NAMES = Array.from({ length: 12 }, (_, month) =>
  format(new Date(2024, month, 1), "MMMM", { locale: id }),
);
