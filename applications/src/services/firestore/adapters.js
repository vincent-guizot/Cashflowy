const jakarta = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
export function localDateTime(value) {
  if (value == null) return "";
  const date =
    typeof value.toDate === "function" ? value.toDate() : new Date(value);
  if (Number.isNaN(date.valueOf()))
    throw new Error("Tanggal data tidak valid.");
  return jakarta.format(date).replace(" ", "T");
}
export function dateForWrite(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate().toISOString();
  const text = String(value);
  const day = text.slice(0, 10);
  const calendar = new Date(day + "T12:00:00Z");
  if (
    !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(
      text,
    ) ||
    !Number.isFinite(calendar.valueOf()) ||
    calendar.toISOString().slice(0, 10) !== day
  )
    throw new Error("Tanggal tidak valid.");
  const qualified = /(?:Z|[+-]\d{2}:\d{2})$/.test(text)
    ? text
    : `${text.length === 10 ? text + "T12:00:00" : text}+07:00`;
  const date = new Date(qualified);
  if (Number.isNaN(date.valueOf())) throw new Error("Tanggal tidak valid.");
  return date.toISOString();
}
export function recordForUI(name, data, id) {
  const result = { ...data, id };
  for (const field of ["createdAt", "updatedAt"])
    if (data[field]) result[field] = localDateTime(data[field]);
  if (name === "transactions")
    return {
      ...result,
      name: data.title,
      date: localDateTime(data.transactionDate),
      note: data.notes,
      walletId: data.type === "transfer" ? data.fromWalletId : data.walletId,
      categoryId: data.type === "transfer" ? "transfer" : data.categoryId,
    };
  if (name === "wallets")
    return {
      ...result,
      openingBalance: data.initialBalance,
      kind: data.type === "e_wallet" ? "ewallet" : data.type,
    };
  if (name === "goals")
    return {
      ...result,
      target: data.targetAmount,
      saved: data.currentAmount,
      emoji: data.icon,
      deadline: data.targetDate
        ? localDateTime(data.targetDate).slice(0, 10)
        : "",
    };
  if (name === "budgets")
    return {
      ...result,
      month: data.periodType === "monthly" ? data.periodKey : "",
      notifications: data.notifications ?? true,
    };
  if (name === "contributions")
    return {
      ...result,
      contributionDate: localDateTime(data.contributionDate),
    };
  return result;
}
export function transactionForWrite(record) {
  const transfer = record.type === "transfer";
  return {
    ...(record.id ? { id: record.id } : {}),
    type: record.type,
    title: record.name,
    amount: Number(record.amount),
    categoryId: transfer ? null : record.categoryId,
    walletId: transfer ? null : record.walletId,
    fromWalletId: transfer ? record.walletId : null,
    toWalletId: transfer ? record.toWalletId : null,
    transactionDate: dateForWrite(record.date),
    notes: record.note || "",
    attachmentURL: record.attachmentURL || null,
  };
}
