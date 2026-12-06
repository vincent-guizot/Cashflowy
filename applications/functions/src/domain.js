import { createHash } from 'node:crypto';

export const MAX_MONEY = 9_000_000_000_000;
export const APP_PATH = 'apps/cashflowy';
export const PERIOD_TYPES = ['daily', 'weekly', 'monthly', 'yearly'];

export class CommandError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
export const fail = (message, code = 'invalid-argument') => { throw new CommandError(code, message); };
export function object(value, label = 'Data') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${label} tidak valid.`);
  return value;
}
export function keys(value, allowed, required = []) {
  object(value);
  if (Object.keys(value).some(key => !allowed.includes(key))) fail('Field tidak dikenal atau dikelola server.');
  if (required.some(key => !(key in value))) fail('Data wajib belum lengkap.');
}
export function text(value, label, maximum = 100, allowEmpty = false) {
  if (typeof value !== 'string' || value.length > maximum || (!allowEmpty && !value.trim())) fail(`${label} tidak valid.`);
  return value.trim();
}
export function id(value, label = 'ID', maximum = 120) {
  if (typeof value !== 'string' || value.length > maximum || !/^[A-Za-z0-9_.:-]+$/.test(value) || value === '.' || value === '..') fail(`${label} tidak valid.`);
  return value;
}
export function money(value, positive = true) {
  if (!Number.isSafeInteger(value) || Math.abs(value) > MAX_MONEY || (positive && value <= 0)) fail('Nominal harus berupa rupiah bulat dalam batas yang diizinkan.');
  return value;
}
export function total(...values) {
  if (values.some(value => !Number.isSafeInteger(value))) fail('Akumulasi nominal memerlukan integer aman.', 'out-of-range');
  const result = values.reduce((sum, value) => sum + BigInt(value), 0n);
  const maximum = BigInt(Number.MAX_SAFE_INTEGER);
  if (result > maximum || result < -maximum) fail('Akumulasi nominal melampaui batas integer aman.', 'out-of-range');
  return Number(result);
}
export function choice(value, values, label = 'Pilihan') {
  if (!values.includes(value)) fail(`${label} tidak valid.`);
  return value;
}
export function bool(value, fallback = true) {
  if (value === undefined) return fallback;
  if (typeof value !== 'boolean') fail('Nilai boolean tidak valid.');
  return value;
}
export function numberRange(value, minimum, maximum, label = 'Nilai') {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum || value > maximum) fail(`${label} tidak valid.`);
  return value;
}
export function date(value, nullable = false) {
  if (nullable && (value === null || value === undefined || value === '')) return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)) fail('Tanggal harus berupa ISO dengan zona waktu.');
  const day = value.slice(0, 10);
  const check = new Date(day + 'T12:00:00Z');
  const result = new Date(value.length === 10 ? value + 'T00:00:00+07:00' : value);
  if (Number.isNaN(result.getTime()) || Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== day || check.getUTCFullYear() < 1900 || check.getUTCFullYear() > 2200) fail('Tanggal kalender tidak valid.');
  return result;
}
export function url(value, label = 'URL') {
  if (value === null || value === undefined || value === '') return null;
  const parsed = text(value, label, 2048);
  try { if (new URL(parsed).protocol !== 'https:') fail(`${label} harus HTTPS.`); }
  catch { fail(`${label} tidak valid.`); }
  return parsed;
}
export function isoDate(value) {
  const instant = value?.toDate ? value.toDate() : value instanceof Date ? value : date(value);
  return new Date(instant.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
export function periodKey(value, type = 'monthly') {
  const day = isoDate(value);
  if (type === 'daily') return day;
  if (type === 'monthly') return day.slice(0, 7);
  if (type === 'yearly') return day.slice(0, 4);
  choice(type, PERIOD_TYPES);
  const instant = new Date(day + 'T00:00:00Z');
  const weekday = instant.getUTCDay() || 7;
  instant.setUTCDate(instant.getUTCDate() + 4 - weekday);
  const year = instant.getUTCFullYear();
  const week = Math.ceil((((instant - new Date(Date.UTC(year, 0, 1))) / 86400000) + 1) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}
export function periodRange(type, value) {
  choice(type, PERIOD_TYPES, 'Periode');
  text(value, 'Kunci periode', 10);
  let start, end;
  if (type === 'daily') {
    start = date(value);
    end = new Date(start.getTime() + 86400000);
  } else if (type === 'weekly') {
    if (!/^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/.test(value)) fail('Minggu ISO tidak valid.');
    const [year, week] = [Number(value.slice(0, 4)), Number(value.slice(6))];
    if (year < 1900 || year > 2200) fail('Periode di luar batas.');
    const jan4 = new Date(Date.UTC(year, 0, 4));
    const monday = 4 - ((jan4.getUTCDay() || 7) - 1) + (week - 1) * 7;
    start = new Date(Date.UTC(year, 0, monday) - 7 * 3600000);
    end = new Date(start.getTime() + 7 * 86400000);
    if (periodKey(start, type) !== value) fail('Minggu tidak tersedia dalam tahun ISO ini.');
  } else {
    const pattern = type === 'monthly' ? /^\d{4}-(0[1-9]|1[0-2])$/ : /^\d{4}$/;
    if (!pattern.test(value)) fail('Kunci periode tidak valid.');
    const year = Number(value.slice(0, 4));
    if (year < 1900 || year > 2200) fail('Periode di luar batas.');
    const month = type === 'monthly' ? Number(value.slice(5)) - 1 : 0;
    start = new Date(Date.UTC(year, month, 1) - 7 * 3600000);
    end = new Date(Date.UTC(type === 'yearly' ? year + 1 : year, type === 'monthly' ? month + 1 : 0, 1) - 7 * 3600000);
  }
  if (start.getUTCFullYear() < 1899 || end.getUTCFullYear() > 2201) fail('Periode di luar batas.');
  return { start, end };
}
export function stableJson(value) {
  if (Array.isArray(value)) return '[' + value.map(stableJson).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + stableJson(value[key])).join(',') + '}';
  return JSON.stringify(value);
}
export const fingerprint = value => createHash('sha256').update(stableJson(value)).digest('hex');
export function authorized(auth) {
  if (!auth?.uid) fail('Masuk ke akun terlebih dahulu.', 'unauthenticated');
  if (typeof auth.uid !== 'string' || auth.uid.length > 128 || auth.uid.includes('/') || ['.', '..'].includes(auth.uid)) fail('UID tidak valid.');
  if (!auth.token?.privatestackApps || Array.isArray(auth.token.privatestackApps) || typeof auth.token.privatestackApps !== 'object' || auth.token.privatestackApps.cashflowy !== true) fail('Akun belum memiliki izin Cashflowy.', 'permission-denied');
  return auth.uid;
}
export function walletEffects(record, sign = 1) {
  if (!record) return {};
  if (record.type === 'transfer') return { [record.fromWalletId]: -record.amount * sign, [record.toWalletId]: record.amount * sign };
  return { [record.walletId]: (record.type === 'income' ? 1 : -1) * record.amount * sign };
}
export function summaryEffects(record, sign = 1) {
  return { totalIncome: record?.type === 'income' ? record.amount * sign : 0, totalExpense: record?.type === 'expense' ? record.amount * sign : 0, transactionCount: record ? sign : 0 };
}
export function validateTemplate(value) {
  const categories = value;
  if (!Array.isArray(categories) || categories.length < 1 || categories.length > 30) fail('Kategori template tidak valid.');
  const seen = new Set();
  let percentage = 0;
  const result = categories.map(entry => {
    keys(entry, ['categoryId', 'percentage'], ['categoryId', 'percentage']);
    const categoryId = id(entry.categoryId, 'Kategori');
    if (seen.has(categoryId)) fail('Kategori template tidak boleh berulang.');
    seen.add(categoryId);
    percentage += numberRange(entry.percentage, 0.01, 100, 'Persentase');
    return { categoryId, percentage: entry.percentage };
  });
  if (Math.abs(percentage - 100) > 0.000001) fail('Persentase template harus berjumlah 100.');
  return result;
}
