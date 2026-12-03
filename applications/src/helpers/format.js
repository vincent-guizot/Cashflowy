import { format, isValid, parseISO } from "date-fns";
import { id } from "date-fns/locale";
export const formatMoney = (value = 0) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
export function formatDate(value, pattern = "d MMM yyyy") {
  const date = value instanceof Date ? value : parseISO(String(value || ""));
  return isValid(date) ? format(date, pattern, { locale: id }) : "—";
}
export function today() {
  return format(new Date(), "yyyy-MM-dd");
}
