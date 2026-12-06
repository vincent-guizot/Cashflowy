import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { APP_PATH, PERIOD_TYPES, authorized, bool, choice, date, fail, fingerprint, id, keys, money, numberRange, periodKey, periodRange, text, total, url, validateTemplate, walletEffects, summaryEffects } from './domain.js';
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS, DEFAULT_BUDGET_SETTINGS } from './defaults.js';

const stamp = () => FieldValue.serverTimestamp();
const timestamp = value => Timestamp.fromDate(date(value));
const snapshotData = snapshot => snapshot.exists ? snapshot.data() : null;
const required = value => { if (!value) fail('Data tidak ditemukan.', 'not-found'); return value; };
const emptySummary = key => ({ periodKey: key, totalIncome: 0, totalExpense: 0, netCashFlow: 0, transactionCount: 0 });
const zeroReferences = () => ({ transactions: 0, contributions: 0 });
const withTimes = (record, before) => ({ ...record, createdAt: before?.createdAt || stamp(), updatedAt: stamp() });
const editableId = (payload, requestId) => payload.id ? id(payload.id) : 'r-' + fingerprint(requestId).slice(0, 32);

/** The only financial write boundary. Firebase callable authenticates the supplied auth. */
export function createCommandService(db) {
  return async function executeCommand({ auth, requestId, action, payload = {} }) {
    const uid = authorized(auth);
    id(requestId, 'ID permintaan');
    text(action, 'Operasi', 40);
    const handlers = { initialize, saveProfile, saveWallet, deleteWallet, saveTransaction, deleteTransaction, saveBudget, deleteBudget, saveGoal, deleteGoal, saveContribution, deleteContribution, saveCategory, deleteCategory, saveTemplate, deleteTemplate, copySystemTemplate, saveSettings, saveBudgetSettings, markNotificationRead, deleteNotification };
    if (!Object.hasOwn(handlers, action)) fail('Operasi tidak dikenal.');
    const hash = fingerprint({ action, payload });
    const userRef = db.doc(`${APP_PATH}/users/${uid}`);
    const receiptRef = userRef.collection('operationReceipts').doc(requestId);
    return db.runTransaction(async transaction => {
      // Reading and writing the same user doc serializes every mutation, including
      // query-dependent budget creation vs a concurrent expense mutation.
      const [userSnapshot, receiptSnapshot] = await transaction.getAll(userRef, receiptRef);
      if (receiptSnapshot.exists) {
        if (receiptSnapshot.data().hash !== hash) fail('ID permintaan sudah dipakai untuk data berbeda.', 'already-exists');
        return receiptSnapshot.data().result;
      }
      const writes = new Map();
      const cache = new Map([[userRef.path, userSnapshot]]);
      const ctx = {
        db, uid, auth, requestId, userRef, user: snapshotData(userSnapshot),
        collection: name => userRef.collection(name),
        ref: (name, recordId) => userRef.collection(name).doc(id(recordId, 'ID', name === 'notifications' ? 128 : 120)),
        async read(ref) {
          if (!cache.has(ref.path)) cache.set(ref.path, await transaction.get(ref));
          return snapshotData(cache.get(ref.path));
        },
        async query(query) {
          const snapshots = await transaction.get(query);
          for (const item of snapshots.docs) cache.set(item.ref.path, item);
          return snapshots.docs.map(item => ({ ...item.data(), id: item.id, ref: item.ref }));
        },
        set(ref, data, merge = false) {
          const previous = writes.get(ref.path);
          if (merge && previous && !previous.remove) writes.set(ref.path, { ref, data: { ...previous.data, ...data }, merge: previous.merge });
          else writes.set(ref.path, { ref, data, merge });
        },
        remove(ref) { writes.set(ref.path, { ref, remove: true }); },
        audit: null,
      };
      if (!ctx.user && action !== 'initialize') fail('Inisialisasi akun terlebih dahulu.', 'failed-precondition');
      const result = await handlers[action](ctx, payload);
      if (action !== 'initialize') ctx.set(userRef, { updatedAt: stamp() }, true);
      for (const write of writes.values()) {
        if (write.remove) transaction.delete(write.ref);
        else if (write.merge) transaction.set(write.ref, write.data, { merge: true });
        else transaction.set(write.ref, write.data);
      }
      transaction.create(receiptRef, { action, hash, result, ...(ctx.audit ? { audit: ctx.audit } : {}), createdAt: stamp() });
      return result;
    }, { maxAttempts: 8 });
  };
}

async function initialize(ctx, payload) {
  keys(payload, ['fullName']);
  const fullName = payload.fullName === undefined ? text(ctx.auth.token?.name || 'Pengguna Cashflowy', 'Nama', 100) : text(payload.fullName, 'Nama', 100);
  const defaultRefs = DEFAULT_CATEGORIES.map(category => ctx.ref('categories', category.id));
  const settingsRef = ctx.ref('settings', 'general');
  const budgetSettingsRef = ctx.ref('budgetSettings', 'default');
  const states = await Promise.all([...defaultRefs, settingsRef, budgetSettingsRef].map(ref => ctx.read(ref)));
  for (let i = 0; i < DEFAULT_CATEGORIES.length; i += 1) {
    if (!states[i]) {
      const category = { ...DEFAULT_CATEGORIES[i] };
      delete category.id;
      ctx.set(defaultRefs[i], withTimes(category));
    }
  }
  if (!states[DEFAULT_CATEGORIES.length]) ctx.set(settingsRef, { ...DEFAULT_SETTINGS, updatedAt: stamp() });
  if (!states[DEFAULT_CATEGORIES.length + 1]) ctx.set(budgetSettingsRef, { ...DEFAULT_BUDGET_SETTINGS, updatedAt: stamp() });
  if (!ctx.user) ctx.set(ctx.userRef, { uid: ctx.uid, fullName, email: typeof ctx.auth.token?.email === 'string' ? ctx.auth.token.email : '', photoURL: null, currency: 'IDR', language: 'id', createdAt: stamp(), updatedAt: stamp() });
  else ctx.set(ctx.userRef, { updatedAt: stamp() }, true);
  return { id: ctx.uid, initialized: true };
}

async function saveProfile(ctx, payload) {
  keys(payload, ['fullName', 'photoURL', 'language', 'currency']);
  const next = {};
  if ('fullName' in payload) next.fullName = text(payload.fullName, 'Nama', 100);
  if ('photoURL' in payload) next.photoURL = url(payload.photoURL, 'Foto profil');
  if ('language' in payload) next.language = choice(payload.language, ['id', 'en'], 'Bahasa');
  if ('currency' in payload) next.currency = choice(payload.currency, ['IDR'], 'Mata uang');
  ctx.set(ctx.userRef, { ...next, updatedAt: stamp() }, true);
  return { id: ctx.uid };
}

async function saveWallet(ctx, payload) {
  keys(payload, ['id', 'name', 'type', 'provider', 'initialBalance', 'icon', 'color', 'isActive'], ['name', 'type', 'initialBalance', 'color']);
  const recordId = editableId(payload, ctx.requestId);
  const ref = ctx.ref('wallets', recordId);
  const before = await ctx.read(ref);
  if (before && (!Number.isSafeInteger(before.currentBalance) || !Number.isSafeInteger(before.initialBalance))) fail('Wallet memerlukan migrasi skema sebelum diperbarui.', 'failed-precondition');
  const initialBalance = money(payload.initialBalance, false);
  const next = withTimes({ name: text(payload.name, 'Nama wallet', 80), type: choice(payload.type, ['cash', 'bank', 'e_wallet', 'credit_card']), provider: payload.provider == null ? null : text(payload.provider, 'Penyedia', 100, true), initialBalance, currentBalance: total(before?.currentBalance || 0, initialBalance, -(before?.initialBalance || 0)), currency: 'IDR', icon: text(payload.icon || 'wallet', 'Ikon', 40), color: text(payload.color, 'Warna', 40), isActive: bool(payload.isActive, before?.isActive ?? true) }, before);
  ctx.set(ref, next);
  ctx.audit = { before: before || null, after: next };
  return { id: recordId };
}

async function deleteWallet(ctx, payload) {
  keys(payload, ['id'], ['id']);
  const ref = ctx.ref('wallets', payload.id);
  const before = required(await ctx.read(ref));
  const references = await ctx.read(ctx.ref('walletReferences', payload.id));
  // Queries also protect imported data whose counters have not been established.
  const ledger = await Promise.all(['walletId', 'fromWalletId', 'toWalletId'].map(field => ctx.query(ctx.collection('transactions').where(field, '==', payload.id).limit(1))));
  if ((references?.transactions || 0) > 0 || (references?.contributions || 0) > 0 || ledger.some(items => items.length)) fail('Wallet memiliki riwayat transaksi atau kontribusi; nonaktifkan wallet untuk mempertahankan riwayat.', 'failed-precondition');
  ctx.remove(ref);
  ctx.remove(ctx.ref('walletReferences', payload.id));
  ctx.audit = { before, after: null };
  return { id: payload.id };
}

async function checkedWallet(ctx, walletId, active = true) {
  const wallet = required(await ctx.read(ctx.ref('wallets', walletId)));
  if (active && !wallet.isActive) fail('Wallet tidak aktif.', 'failed-precondition');
  return wallet;
}
async function checkedCategory(ctx, categoryId, type, active = true) {
  const category = required(await ctx.read(ctx.ref('categories', categoryId)));
  if ((active && !category.isActive) || category.type !== type) fail('Kategori tidak aktif atau tidak sesuai jenis transaksi.', 'failed-precondition');
  return category;
}
function parseTransaction(payload) {
  keys(payload, ['id', 'type', 'title', 'amount', 'categoryId', 'walletId', 'fromWalletId', 'toWalletId', 'transactionDate', 'notes', 'attachmentURL'], ['type', 'title', 'amount', 'transactionDate']);
  const type = choice(payload.type, ['income', 'expense', 'transfer']);
  const result = { type, title: text(payload.title, 'Judul', 100), amount: money(payload.amount), categoryId: null, walletId: null, fromWalletId: null, toWalletId: null, transactionDate: timestamp(payload.transactionDate), notes: text(payload.notes ?? '', 'Catatan', 500, true), attachmentURL: url(payload.attachmentURL, 'Lampiran') };
  if (type === 'transfer') {
    result.fromWalletId = id(payload.fromWalletId, 'Wallet sumber');
    result.toWalletId = id(payload.toWalletId, 'Wallet tujuan');
    if (result.fromWalletId === result.toWalletId) fail('Wallet sumber dan tujuan harus berbeda.');
    if (payload.walletId != null || payload.categoryId != null) fail('Transfer tidak memakai walletId atau kategori pemasukan/pengeluaran.');
  } else {
    result.walletId = id(payload.walletId, 'Wallet');
    result.categoryId = id(payload.categoryId, 'Kategori');
    if (payload.fromWalletId != null || payload.toWalletId != null) fail('Pemasukan/pengeluaran tidak memakai wallet transfer.');
  }
  return result;
}
async function saveTransaction(ctx, payload) {
  const recordId = editableId(payload, ctx.requestId);
  const ref = ctx.ref('transactions', recordId);
  const before = await ctx.read(ref);
  const parsed = parseTransaction(payload);
  const historicalWallets = new Set(Object.keys(walletEffects(before)));
  for (const walletId of parsed.type === 'transfer' ? [parsed.fromWalletId, parsed.toWalletId] : [parsed.walletId]) await checkedWallet(ctx, walletId, !historicalWallets.has(walletId));
  if (parsed.categoryId) await checkedCategory(ctx, parsed.categoryId, parsed.type, before?.categoryId !== parsed.categoryId || before?.type !== parsed.type);
  const after = withTimes(parsed, before);
  await applyTransactionEffects(ctx, before, after);
  ctx.set(ref, after);
  ctx.audit = { before: before || null, after };
  return { id: recordId };
}
async function deleteTransaction(ctx, payload) {
  keys(payload, ['id'], ['id']);
  const ref = ctx.ref('transactions', payload.id);
  const before = required(await ctx.read(ref));
  await applyTransactionEffects(ctx, before, null);
  ctx.remove(ref);
  ctx.audit = { before, after: null };
  return { id: payload.id };
}

async function applyTransactionEffects(ctx, before, after) {
  const walletDeltas = new Map(), referenceDeltas = new Map(), summaryDeltas = new Map(), budgetDeltas = new Map();
  for (const [record, sign] of [[before, -1], [after, 1]]) {
    if (!record) continue;
    for (const [walletId, delta] of Object.entries(walletEffects(record, sign))) {
      walletDeltas.set(walletId, total(walletDeltas.get(walletId) || 0, delta));
      referenceDeltas.set(walletId, (referenceDeltas.get(walletId) || 0) + sign);
    }
    const month = periodKey(record.transactionDate);
    const previous = summaryDeltas.get(month) || emptySummary(month);
    const effect = summaryEffects(record, sign);
    for (const key of ['totalIncome', 'totalExpense', 'transactionCount']) previous[key] = total(previous[key], effect[key]);
    summaryDeltas.set(month, previous);
    if (record.type === 'expense') {
      for (const type of PERIOD_TYPES) {
        const key = periodKey(record.transactionDate, type);
        const tuple = `${record.categoryId}|${type}|${key}`;
        const entry = budgetDeltas.get(tuple) || { categoryId: record.categoryId, periodType: type, periodKey: key, delta: 0 };
        entry.delta = total(entry.delta, record.amount * sign);
        budgetDeltas.set(tuple, entry);
      }
    }
  }
  for (const [walletId, delta] of walletDeltas) {
    const ref = ctx.ref('wallets', walletId);
    const wallet = await checkedWallet(ctx, walletId, false);
    const referencesRef = ctx.ref('walletReferences', walletId);
    const references = await ctx.read(referencesRef) || zeroReferences();
    const count = total(references.transactions, referenceDeltas.get(walletId));
    if (count < 0) fail('Referensi wallet tidak konsisten; rekonsiliasi diperlukan.', 'failed-precondition');
    ctx.set(ref, { currentBalance: total(wallet.currentBalance, delta), updatedAt: stamp() }, true);
    ctx.set(referencesRef, { ...references, transactions: count, updatedAt: stamp() });
  }
  for (const [month, delta] of summaryDeltas) {
    const ref = ctx.ref('monthlySummaries', month);
    const previous = await ctx.read(ref) || emptySummary(month);
    const next = { periodKey: month, totalIncome: total(previous.totalIncome, delta.totalIncome), totalExpense: total(previous.totalExpense, delta.totalExpense), transactionCount: total(previous.transactionCount, delta.transactionCount), updatedAt: stamp() };
    if (next.totalIncome < 0 || next.totalExpense < 0 || next.transactionCount < 0) fail('Ringkasan tidak konsisten; rekonsiliasi diperlukan.', 'failed-precondition');
    next.netCashFlow = total(next.totalIncome, -next.totalExpense);
    ctx.set(ref, next);
  }
  const settings = await ctx.read(ctx.ref('settings', 'general')) || DEFAULT_SETTINGS;
  const budgetSettings = await ctx.read(ctx.ref('budgetSettings', 'default')) || DEFAULT_BUDGET_SETTINGS;
  for (const entry of budgetDeltas.values()) {
    if (entry.delta === 0) continue;
    const budgets = await ctx.query(ctx.collection('budgets').where('categoryId', '==', entry.categoryId).where('periodType', '==', entry.periodType).where('periodKey', '==', entry.periodKey).limit(2));
    if (budgets.length > 1) fail('Budget duplikat perlu diselesaikan sebelum mencatat transaksi.', 'failed-precondition');
    for (const budget of budgets) {
      const spent = total(budget.spentAmount, entry.delta);
      if (spent < 0) fail('Pemakaian budget tidak konsisten.', 'failed-precondition');
      const { ref, id: recordId, ...data } = budget;
      ctx.set(ref, { spentAmount: spent, updatedAt: stamp() }, true);
      await budgetNotice(ctx, recordId, { ...data, spentAmount: spent }, settings, budgetSettings);
    }
  }
}

async function budgetNotice(ctx, recordId, budget, settings, preferences) {
  const ref = ctx.ref('notifications', `budget-${recordId}`);
  const current = await ctx.read(ref);
  const ratio = budget.spentAmount / budget.amount * 100;
  const eligible = budget.isActive && budget.notifications !== false && settings.notificationEnabled && preferences.budgetReminderEnabled && (ratio < 100 || preferences.overspendingAlertEnabled) && ratio >= budget.alertThreshold;
  if (!eligible) { if (current) ctx.remove(ref); return; }
  const title = ratio >= 100 ? `Budget ${budget.name} mencapai batas` : `${budget.name} mendekati batas`;
  const message = `${budget.spentAmount.toLocaleString('id-ID')} dari ${budget.amount.toLocaleString('id-ID')} rupiah terpakai (${Math.round(ratio)}%).`;
  ctx.set(ref, { title, message, type: `budget:${recordId}`, isRead: current?.title === title && current?.message === message ? current.isRead : false, createdAt: current?.createdAt || stamp() });
}

async function saveBudget(ctx, payload) {
  keys(payload, ['id', 'name', 'categoryId', 'periodType', 'periodKey', 'amount', 'alertThreshold', 'isActive', 'notifications'], ['name', 'categoryId', 'periodType', 'periodKey', 'amount', 'alertThreshold']);
  const recordId = editableId(payload, ctx.requestId);
  const ref = ctx.ref('budgets', recordId);
  const before = await ctx.read(ref);
  const categoryId = id(payload.categoryId, 'Kategori');
  await checkedCategory(ctx, categoryId, 'expense', before?.categoryId !== categoryId);
  const range = periodRange(payload.periodType, payload.periodKey);
  const duplicate = await ctx.query(ctx.collection('budgets').where('categoryId', '==', categoryId).where('periodType', '==', payload.periodType).where('periodKey', '==', payload.periodKey).limit(2));
  if (duplicate.some(item => item.id !== recordId)) fail('Budget kategori dan periode tersebut sudah ada.', 'already-exists');
  const expenses = await ctx.query(ctx.collection('transactions').where('type', '==', 'expense').where('categoryId', '==', categoryId).where('transactionDate', '>=', Timestamp.fromDate(range.start)).where('transactionDate', '<', Timestamp.fromDate(range.end)));
  const spentAmount = expenses.reduce((sum, item) => total(sum, item.amount), 0);
  const next = withTimes({ name: text(payload.name, 'Nama budget', 100), categoryId, periodType: payload.periodType, periodKey: payload.periodKey, amount: money(payload.amount), spentAmount, alertThreshold: numberRange(payload.alertThreshold, 1, 100, 'Ambang budget'), isActive: bool(payload.isActive, before?.isActive ?? true), notifications: bool(payload.notifications, before?.notifications ?? true) }, before);
  const settings = await ctx.read(ctx.ref('settings', 'general')) || DEFAULT_SETTINGS;
  const preferences = await ctx.read(ctx.ref('budgetSettings', 'default')) || DEFAULT_BUDGET_SETTINGS;
  await budgetNotice(ctx, recordId, next, settings, preferences);
  ctx.set(ref, next);
  ctx.audit = { before: before || null, after: next };
  return { id: recordId };
}
async function deleteBudget(ctx, payload) {
  keys(payload, ['id'], ['id']);
  const ref = ctx.ref('budgets', payload.id);
  const before = required(await ctx.read(ref));
  ctx.remove(ref);
  ctx.remove(ctx.ref('notifications', `budget-${payload.id}`));
  ctx.audit = { before, after: null };
  return { id: payload.id };
}

async function goalNotice(ctx, recordId, goal) {
  const ref = ctx.ref('notifications', `goal-${recordId}`);
  const current = await ctx.read(ref);
  const settings = await ctx.read(ctx.ref('settings', 'general')) || DEFAULT_SETTINGS;
  if (goal.status !== 'completed' || !settings.notificationEnabled) { if (current) ctx.remove(ref); return; }
  ctx.set(ref, { title: `Target ${goal.name} tercapai`, message: `${goal.currentAmount.toLocaleString('id-ID')} rupiah sudah terkumpul.`, type: `goal:${recordId}`, isRead: current?.isRead || false, createdAt: current?.createdAt || stamp() });
}
async function saveGoal(ctx, payload) {
  keys(payload, ['id', 'name', 'targetAmount', 'targetDate', 'icon', 'color', 'status', 'initialContribution'], ['name', 'targetAmount', 'icon']);
  const recordId = editableId(payload, ctx.requestId);
  const ref = ctx.ref('savingGoals', recordId);
  const before = await ctx.read(ref);
  if (before && payload.initialContribution !== undefined) fail('Progres tujuan hanya diubah melalui kontribusi.');
  const initial = payload.initialContribution === undefined ? 0 : money(payload.initialContribution, false);
  if (initial < 0) fail('Kontribusi awal tidak boleh negatif.');
  const currentAmount = before?.currentAmount || initial;
  const targetAmount = money(payload.targetAmount);
  if (payload.status !== undefined) choice(payload.status, ['active', 'completed', 'cancelled']);
  const cancelled = (payload.status ?? before?.status) === 'cancelled';
  const targetDate = date(payload.targetDate, true);
  const next = withTimes({ name: text(payload.name, 'Nama tujuan', 100), targetAmount, currentAmount, targetDate: targetDate ? Timestamp.fromDate(targetDate) : null, icon: text(payload.icon, 'Ikon', 40), color: text(payload.color || before?.color || '#ffab3d', 'Warna', 40), status: cancelled ? 'cancelled' : currentAmount >= targetAmount ? 'completed' : 'active' }, before);
  if (initial > 0 && !before) ctx.set(ref.collection('goalContributions').doc('initial'), { amount: initial, contributionDate: stamp(), walletId: null, notes: 'Kontribusi awal', createdAt: stamp() });
  await goalNotice(ctx, recordId, next);
  ctx.set(ref, next);
  ctx.audit = { before: before || null, after: next };
  return { id: recordId };
}
async function deleteGoal(ctx, payload) {
  keys(payload, ['id'], ['id']);
  const ref = ctx.ref('savingGoals', payload.id);
  const before = required(await ctx.read(ref));
  ctx.set(ref, { status: 'cancelled', updatedAt: stamp() }, true);
  ctx.remove(ctx.ref('notifications', `goal-${payload.id}`));
  ctx.audit = { before, after: { ...before, status: 'cancelled' } };
  return { id: payload.id, archived: true };
}

async function saveContribution(ctx, payload) {
  keys(payload, ['goalId', 'id', 'amount', 'contributionDate', 'walletId', 'notes'], ['goalId', 'amount', 'contributionDate']);
  const goalId = id(payload.goalId, 'Tujuan');
  const recordId = editableId(payload, ctx.requestId);
  const goalRef = ctx.ref('savingGoals', goalId);
  const goal = required(await ctx.read(goalRef));
  if (goal.status === 'cancelled') fail('Aktifkan kembali tujuan sebelum menambah kontribusi.', 'failed-precondition');
  const ref = goalRef.collection('goalContributions').doc(recordId);
  const before = await ctx.read(ref);
  const walletId = payload.walletId == null ? null : id(payload.walletId, 'Wallet');
  if (walletId) await checkedWallet(ctx, walletId, before?.walletId !== walletId);
  const next = withTimes({ amount: money(payload.amount), contributionDate: timestamp(payload.contributionDate), walletId, notes: text(payload.notes ?? '', 'Catatan', 500, true) }, before);
  await applyContribution(ctx, goalId, goal, before, next);
  ctx.set(ref, next);
  ctx.audit = { before: before || null, after: next };
  return { id: recordId };
}
async function deleteContribution(ctx, payload) {
  keys(payload, ['goalId', 'id'], ['goalId', 'id']);
  const goalId = id(payload.goalId, 'Tujuan');
  const goalRef = ctx.ref('savingGoals', goalId);
  const goal = required(await ctx.read(goalRef));
  const ref = goalRef.collection('goalContributions').doc(id(payload.id));
  const before = required(await ctx.read(ref));
  await applyContribution(ctx, goalId, goal, before, null);
  ctx.remove(ref);
  ctx.audit = { before, after: null };
  return { id: payload.id };
}
async function applyContribution(ctx, goalId, goal, before, after) {
  const currentAmount = total(goal.currentAmount, -(before?.amount || 0), after?.amount || 0);
  if (currentAmount < 0) fail('Progres tujuan tidak konsisten.', 'failed-precondition');
  const next = { ...goal, currentAmount, status: goal.status === 'cancelled' ? 'cancelled' : currentAmount >= goal.targetAmount ? 'completed' : 'active' };
  const changes = new Map();
  if (before?.walletId) changes.set(before.walletId, -1);
  if (after?.walletId) changes.set(after.walletId, (changes.get(after.walletId) || 0) + 1);
  for (const [walletId, delta] of changes) {
    const ref = ctx.ref('walletReferences', walletId);
    const counts = await ctx.read(ref) || zeroReferences();
    const contributions = total(counts.contributions, delta);
    if (contributions < 0) fail('Referensi kontribusi tidak konsisten.', 'failed-precondition');
    ctx.set(ref, { ...counts, contributions, updatedAt: stamp() });
  }
  await goalNotice(ctx, goalId, next);
  ctx.set(ctx.ref('savingGoals', goalId), { currentAmount, status: next.status, updatedAt: stamp() }, true);
}

async function saveCategory(ctx, payload) {
  keys(payload, ['id', 'name', 'type', 'icon', 'color', 'isActive', 'sortOrder'], ['name', 'type', 'icon', 'color']);
  const recordId = editableId(payload, ctx.requestId);
  const ref = ctx.ref('categories', recordId);
  const before = await ctx.read(ref);
  const type = choice(payload.type, ['income', 'expense']);
  if (before && before.type !== type) {
    fail('Jenis kategori tidak dapat diubah. Buat kategori baru agar referensi transaksi, budget, dan template tetap konsisten.', 'failed-precondition');
  }
  const next = withTimes({ name: text(payload.name, 'Nama kategori', 80), type, icon: text(payload.icon, 'Ikon', 40), color: text(payload.color, 'Warna', 40), isDefault: before?.isDefault || false, isActive: bool(payload.isActive, before?.isActive ?? true), sortOrder: payload.sortOrder === undefined ? before?.sortOrder || 0 : numberRange(payload.sortOrder, 0, 100000, 'Urutan') }, before);
  if (!Number.isInteger(next.sortOrder)) fail('Urutan kategori harus bulat.');
  ctx.set(ref, next);
  return { id: recordId };
}
async function deleteCategory(ctx, payload) {
  keys(payload, ['id'], ['id']);
  const ref = ctx.ref('categories', payload.id);
  required(await ctx.read(ref));
  // Templates contain allocations in maps; retain the referenced category rather
  // than deleting it or scanning every template to discover references.
  ctx.set(ref, { isActive: false, updatedAt: stamp() }, true);
  return { id: payload.id, deactivated: true };
}

async function saveTemplate(ctx, payload) {
  keys(payload, ['id', 'name', 'description', 'type', 'categories'], ['name', 'description', 'type', 'categories']);
  const recordId = editableId(payload, ctx.requestId);
  const ref = ctx.ref('budgetTemplates', recordId);
  const before = await ctx.read(ref);
  const categories = validateTemplate(payload.categories);
  for (const category of categories) await checkedCategory(ctx, category.categoryId, 'expense');
  ctx.set(ref, withTimes({ name: text(payload.name, 'Nama template', 100), description: text(payload.description, 'Deskripsi', 500, true), type: text(payload.type, 'Jenis template', 60), categories, isDefault: false }, before));
  return { id: recordId };
}
async function deleteTemplate(ctx, payload) {
  keys(payload, ['id'], ['id']);
  const ref = ctx.ref('budgetTemplates', payload.id);
  required(await ctx.read(ref));
  ctx.remove(ref);
  return { id: payload.id };
}
async function copySystemTemplate(ctx, payload) {
  keys(payload, ['templateId', 'id'], ['templateId']);
  const templateId = id(payload.templateId, 'Template');
  const source = required(await ctx.read(ctx.db.doc(`${APP_PATH}/systemBudgetTemplates/${templateId}`)));
  const readableId = `system-${templateId}`;
  const recordId = payload.id ? id(payload.id) : readableId.length <= 120 ? readableId : `system-${fingerprint(templateId).slice(0, 32)}`;
  const ref = ctx.ref('budgetTemplates', recordId);
  const existing = await ctx.read(ref);
  if (!existing) {
    const categories = validateTemplate(source.categories);
    for (const category of categories) await checkedCategory(ctx, category.categoryId, 'expense');
    ctx.set(ref, withTimes({ name: text(source.name, 'Template', 100), description: text(source.description, 'Deskripsi', 500, true), type: text(source.type, 'Jenis', 60), categories, isDefault: false }));
  }
  return { id: recordId };
}

async function saveSettings(ctx, payload) {
  keys(payload, ['theme', 'language', 'currency', 'notificationEnabled']);
  const ref = ctx.ref('settings', 'general');
  const before = await ctx.read(ref) || DEFAULT_SETTINGS;
  const next = { ...before };
  if ('theme' in payload) next.theme = choice(payload.theme, ['light', 'dark', 'system']);
  if ('language' in payload) next.language = choice(payload.language, ['id', 'en']);
  if ('currency' in payload) next.currency = choice(payload.currency, ['IDR']);
  if ('notificationEnabled' in payload) next.notificationEnabled = bool(payload.notificationEnabled);
  ctx.set(ref, { ...next, updatedAt: stamp() });
  return { id: 'general' };
}
async function saveBudgetSettings(ctx, payload) {
  keys(payload, ['defaultPeriod', 'warningThreshold', 'overBudgetTolerance', 'budgetReminderEnabled', 'overspendingAlertEnabled', 'monthlySummaryEnabled']);
  const ref = ctx.ref('budgetSettings', 'default');
  const before = await ctx.read(ref) || DEFAULT_BUDGET_SETTINGS;
  const next = { ...before };
  if ('defaultPeriod' in payload) next.defaultPeriod = choice(payload.defaultPeriod, PERIOD_TYPES);
  if ('warningThreshold' in payload) next.warningThreshold = numberRange(payload.warningThreshold, 1, 100);
  if ('overBudgetTolerance' in payload) next.overBudgetTolerance = numberRange(payload.overBudgetTolerance, 0, 100);
  for (const field of ['budgetReminderEnabled', 'overspendingAlertEnabled', 'monthlySummaryEnabled']) if (field in payload) next[field] = bool(payload[field]);
  ctx.set(ref, { ...next, updatedAt: stamp() });
  return { id: 'default' };
}
async function markNotificationRead(ctx, payload) {
  keys(payload, ['id', 'isRead'], ['id', 'isRead']);
  const ref = ctx.ref('notifications', payload.id);
  required(await ctx.read(ref));
  ctx.set(ref, { isRead: bool(payload.isRead) }, true);
  return { id: payload.id };
}
async function deleteNotification(ctx, payload) {
  keys(payload, ['id'], ['id']);
  const ref = ctx.ref('notifications', payload.id);
  required(await ctx.read(ref));
  ctx.remove(ref);
  return { id: payload.id };
}
