import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { createCommandService } from '../src/service.js';
import { seedSystemTemplates } from '../src/seeding.js';

const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!/^(127\.0\.0\.1|localhost):\d+$/.test(host || '')) throw new Error('Backend integration tests require a loopback Firestore emulator.');
const projectId = 'demo-cashflowy';
const app = initializeApp({ projectId }, 'cashflowy-backend-tests');
const db = getFirestore(app);
const execute = createCommandService(db);
const user = uid => ({ uid, token: { email: `${uid}@example.test`, name: 'Pengguna Uji', privatestackApps: { cashflowy: true } } });
const auth = user('alice');
let sequence = 0;
const command = (action, payload = {}, overrides = {}) => execute({ auth, requestId: `request-${++sequence}`, action, payload, ...overrides });
const ref = (collection, id, uid = 'alice') => db.doc(`apps/cashflowy/users/${uid}/${collection}/${id}`);
const read = async (collection, id, uid) => (await ref(collection, id, uid).get()).data();
const createWallet = (id, initialBalance = 0, extra = {}) => command('saveWallet', { id, name: id, type: 'cash', initialBalance, color: '#ff913d', ...extra });
const income = (id, amount, extra = {}) => ({ id, title: id, type: 'income', amount, categoryId: 'salary', walletId: 'bank', transactionDate: '2026-12-05T12:00:00+07:00', notes: '', ...extra });
const expense = (id, amount, extra = {}) => income(id, amount, { type: 'expense', categoryId: 'food', ...extra });
const budget = (id, extra = {}) => ({ id, name: id, categoryId: 'food', periodType: 'monthly', periodKey: '2026-12', amount: 1000, alertThreshold: 80, ...extra });
const goal = (id, extra = {}) => ({ id, name: id, targetAmount: 1000, icon: 'target', ...extra });

beforeEach(async () => {
  const response = await fetch(`http://${host}/emulator/v1/projects/${projectId}/databases/(default)/documents`, { method: 'DELETE' });
  assert.equal(response.ok, true);
  sequence = 0;
  await command('initialize');
});
after(async () => { await db.terminate(); await deleteApp(app); });

describe('Trusted transaction ledger', { concurrency: false }, () => {
  it('creates income/expense/transfer and never counts transfer as income or expense', async () => {
    await createWallet('bank', 5000);
    await createWallet('cash', 100);
    await command('saveTransaction', income('salary-1', 1000));
    await command('saveTransaction', expense('lunch-1', 200));
    await command('saveTransaction', { id: 'move-1', title: 'ATM', type: 'transfer', amount: 300, fromWalletId: 'bank', toWalletId: 'cash', transactionDate: '2026-12-06T12:00:00+07:00' });
    assert.equal((await read('wallets', 'bank')).currentBalance, 5500);
    assert.equal((await read('wallets', 'cash')).currentBalance, 400);
    const summary = await read('monthlySummaries', '2026-12');
    assert.deepEqual([summary.totalIncome, summary.totalExpense, summary.netCashFlow, summary.transactionCount], [1000, 200, 800, 3]);
  });
  it('reverses edits across wallet, type, category and Jakarta month, then deletes exactly once', async () => {
    await createWallet('bank', 1000);
    await createWallet('cash', 0);
    await command('saveTransaction', income('entry', 500));
    await command('saveTransaction', expense('entry', 300, { walletId: 'cash', transactionDate: '2027-01-01T00:00:00+07:00' }));
    assert.equal((await read('wallets', 'bank')).currentBalance, 1000);
    assert.equal((await read('wallets', 'cash')).currentBalance, -300);
    assert.equal((await read('monthlySummaries', '2026-12')).transactionCount, 0);
    assert.equal((await read('monthlySummaries', '2027-01')).totalExpense, 300);
    const requestId = 'delete-entry';
    await command('deleteTransaction', { id: 'entry' }, { requestId });
    await command('deleteTransaction', { id: 'entry' }, { requestId });
    assert.equal((await read('wallets', 'cash')).currentBalance, 0);
    assert.equal((await read('monthlySummaries', '2027-01')).totalExpense, 0);
    assert.equal((await ref('transactions', 'entry').get()).exists, false);
  });
  it('edits expenses and transfers by reversing the prior financial effect', async () => {
    await createWallet('bank', 5000); await createWallet('cash', 100);
    await command('saveTransaction', expense('e', 500));
    await command('saveTransaction', expense('e', 200));
    const transfer = { id: 't', title: 'Transfer', type: 'transfer', amount: 1000, fromWalletId: 'bank', toWalletId: 'cash', transactionDate: '2026-12-05T12:00:00+07:00' };
    await command('saveTransaction', transfer);
    await command('saveTransaction', { ...transfer, amount: 300, fromWalletId: 'cash', toWalletId: 'bank' });
    assert.equal((await read('wallets', 'bank')).currentBalance, 5100);
    assert.equal((await read('wallets', 'cash')).currentBalance, -200);
    assert.equal((await read('monthlySummaries', '2026-12')).totalExpense, 200);
    await command('deleteTransaction', { id: 't' });
    assert.equal((await read('wallets', 'bank')).currentBalance, 4800);
    assert.equal((await read('wallets', 'cash')).currentBalance, 100);
  });
  it('deduplicates transport retries, rejects reused IDs with changed data, and records audit', async () => {
    await createWallet('bank');
    const payload = income('entry', 500);
    await Promise.all([command('saveTransaction', payload, { requestId: 'same-request' }), command('saveTransaction', payload, { requestId: 'same-request' })]);
    assert.equal((await read('wallets', 'bank')).currentBalance, 500);
    assert.equal((await read('monthlySummaries', '2026-12')).transactionCount, 1);
    await assert.rejects(command('saveTransaction', { ...payload, amount: 600 }, { requestId: 'same-request' }), error => error.code === 'already-exists');
    const receipt = await read('operationReceipts', 'same-request');
    assert.equal(receipt.audit.before, null);
    assert.equal(receipt.audit.after.amount, 500);
    assert.ok(receipt.createdAt.toDate() instanceof Date);
  });
  it('serializes concurrent independent writes without lost wallet or summary updates', async () => {
    await createWallet('bank');
    await Promise.all(Array.from({ length: 8 }, (_, index) => command('saveTransaction', income(`entry-${index}`, 100))));
    assert.equal((await read('wallets', 'bank')).currentBalance, 800);
    assert.equal((await read('monthlySummaries', '2026-12')).transactionCount, 8);
  });
  it('rejects invalid wallet/category references, forged totals, fractional amounts and same-wallet transfer atomically', async () => {
    await createWallet('bank', 1000);
    for (const payload of [income('bad-1', 1.2), income('bad-2', 100, { walletId: 'foreign' }), expense('bad-3', 100, { categoryId: 'salary' }), { ...income('bad-4', 100), currentBalance: 1000000 }, { id: 'bad-5', title: 'Bad', type: 'transfer', amount: 100, fromWalletId: 'bank', toWalletId: 'bank', transactionDate: '2026-12-01T00:00:00+07:00' }]) await assert.rejects(command('saveTransaction', payload));
    assert.equal((await read('wallets', 'bank')).currentBalance, 1000);
    assert.equal((await ref('monthlySummaries', '2026-12').get()).exists, false);
  });
  it('adjusts opening balance difference, protects reference deletion and rejects inactive destinations', async () => {
    await createWallet('bank', 1000);
    await command('saveTransaction', income('entry', 500));
    await createWallet('bank', 1200);
    assert.equal((await read('wallets', 'bank')).currentBalance, 1700);
    await assert.rejects(command('deleteWallet', { id: 'bank' }), error => error.code === 'failed-precondition');
    await createWallet('bank', 1200, { isActive: false });
    await assert.rejects(command('saveTransaction', income('new-entry', 500)), error => error.code === 'failed-precondition');
    await command('deleteTransaction', { id: 'entry' });
    await command('deleteWallet', { id: 'bank' });
    assert.equal((await ref('wallets', 'bank').get()).exists, false);
  });
  it('allows historical corrections with retained inactive references while rejecting new use', async () => {
    await createWallet('bank', 1000);
    await command('saveBudget', budget('food-history'));
    await command('saveTransaction', expense('existing', 100));
    await createWallet('bank', 1000, { isActive: false });
    await command('deleteCategory', { id: 'food' });
    await command('saveTransaction', expense('existing', 150, { notes: 'Koreksi nota lama' }));
    await command('saveBudget', budget('food-history', { amount: 2000 }));
    assert.equal((await read('wallets', 'bank')).currentBalance, 850);
    assert.equal((await read('monthlySummaries', '2026-12')).totalExpense, 150);
    assert.equal((await read('budgets', 'food-history')).spentAmount, 150);
    await assert.rejects(command('saveTransaction', expense('new', 100)), error => error.code === 'failed-precondition');
    await assert.rejects(command('saveBudget', budget('new-period', { periodType: 'yearly', periodKey: '2026' })), error => error.code === 'failed-precondition');
  });
});

describe('Budgets and goal contribution consistency', { concurrency: false }, () => {
  it('initializes budget spent from ledger and maintains daily/weekly/monthly/yearly periods on edit/delete', async () => {
    await createWallet('bank');
    await command('saveTransaction', expense('entry', 300));
    for (const [periodType, periodKey] of [['daily', '2026-12-05'], ['weekly', '2026-W49'], ['monthly', '2026-12'], ['yearly', '2026']]) {
      await command('saveBudget', budget(periodType, { periodType, periodKey }));
      assert.equal((await read('budgets', periodType)).spentAmount, 300);
    }
    await command('saveTransaction', expense('entry', 850));
    for (const period of ['daily', 'weekly', 'monthly', 'yearly']) assert.equal((await read('budgets', period)).spentAmount, 850);
    assert.equal((await read('notifications', 'budget-monthly')).isRead, false);
    await command('markNotificationRead', { id: 'budget-monthly', isRead: true });
    assert.equal((await read('notifications', 'budget-monthly')).isRead, true);
    await command('deleteTransaction', { id: 'entry' });
    for (const period of ['daily', 'weekly', 'monthly', 'yearly']) assert.equal((await read('budgets', period)).spentAmount, 0);
    assert.equal((await ref('notifications', 'budget-monthly').get()).exists, false);
  });
  it('prevents concurrent duplicate budgets and preserves accuracy when budget creation races an expense', async () => {
    await createWallet('bank');
    const results = await Promise.allSettled([command('saveBudget', budget('a')), command('saveBudget', budget('b'))]);
    assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
    const id = results[0].status === 'fulfilled' ? 'a' : 'b';
    await Promise.all([command('saveTransaction', expense('e', 900)), command('saveBudget', budget(id, { amount: 2000 }))]);
    assert.equal((await read('budgets', id)).spentAmount, 900);
  });
  it('serializes a newly created period budget against a simultaneous ledger insert', async () => {
    await createWallet('bank');
    await Promise.all([
      command('saveTransaction', expense('new-expense', 350)),
      command('saveBudget', budget('new-daily', { periodType: 'daily', periodKey: '2026-12-05' })),
    ]);
    assert.equal((await read('budgets', 'new-daily')).spentAmount, 350);
    assert.equal((await read('wallets', 'bank')).currentBalance, -350);
    assert.equal((await read('monthlySummaries', '2026-12')).totalExpense, 350);
  });
  it('moves expenses across category/month budgets and respects notification preferences', async () => {
    await createWallet('bank');
    await command('saveBudget', budget('food'));
    await command('saveBudget', budget('transport', { categoryId: 'transport', periodKey: '2027-01' }));
    await command('saveTransaction', expense('e', 900));
    await command('saveSettings', { notificationEnabled: false });
    await command('saveTransaction', expense('e', 900, { categoryId: 'transport', transactionDate: '2027-01-05T12:00:00+07:00' }));
    assert.equal((await read('budgets', 'food')).spentAmount, 0);
    assert.equal((await read('budgets', 'transport')).spentAmount, 900);
    assert.equal((await ref('notifications', 'budget-food').get()).exists, false);
    assert.equal((await ref('notifications', 'budget-transport').get()).exists, false);
  });
  it('records initial/concurrent/edit/delete goal contributions without moving wallet balance', async () => {
    await createWallet('bank', 5000);
    await command('saveGoal', goal('trip', { initialContribution: 100 }));
    assert.equal((await read('savingGoals', 'trip')).currentAmount, 100);
    await Promise.all(['a', 'b'].map(id => command('saveContribution', { goalId: 'trip', id, amount: 500, contributionDate: '2026-12-05T12:00:00+07:00', walletId: 'bank' })));
    assert.equal((await read('savingGoals', 'trip')).currentAmount, 1100);
    assert.equal((await read('savingGoals', 'trip')).status, 'completed');
    assert.equal((await read('wallets', 'bank')).currentBalance, 5000);
    await assert.rejects(command('deleteWallet', { id: 'bank' }));
    await createWallet('bank', 5000, { isActive: false });
    await command('saveContribution', { goalId: 'trip', id: 'a', amount: 100, contributionDate: '2026-12-05T12:00:00+07:00', walletId: 'bank' });
    assert.equal((await read('savingGoals', 'trip')).currentAmount, 700);
    assert.equal((await read('savingGoals', 'trip')).status, 'active');
    await command('deleteContribution', { goalId: 'trip', id: 'b' });
    assert.equal((await read('savingGoals', 'trip')).currentAmount, 200);
    await assert.rejects(command('saveGoal', { ...goal('trip'), initialContribution: 500 }));
    await command('deleteGoal', { id: 'trip' });
    assert.equal((await read('savingGoals', 'trip')).status, 'cancelled');
    assert.equal((await ref('savingGoals', 'trip').collection('goalContributions').doc('initial').get()).exists, true);
  });
  it('supports valid maximum-length budget and goal IDs including notification read state', async () => {
    await createWallet('bank');
    const budgetId = 'b'.repeat(120);
    const goalId = 'g'.repeat(120);
    await command('saveBudget', budget(budgetId, { name: 'Budget panjang' }));
    await command('saveTransaction', expense('expense', 900));
    await command('markNotificationRead', { id: 'budget-' + budgetId, isRead: true });
    assert.equal((await read('notifications', 'budget-' + budgetId)).isRead, true);
    await command('saveGoal', goal(goalId, { name: 'Tujuan panjang', initialContribution: 1000 }));
    await command('markNotificationRead', { id: 'goal-' + goalId, isRead: true });
    assert.equal((await read('notifications', 'goal-' + goalId)).isRead, true);
  });
  it('deletes budget metadata without altering its transaction history or monthly totals', async () => {
    await createWallet('bank');
    await command('saveBudget', budget('food'));
    await command('saveTransaction', expense('expense', 900));
    await command('deleteBudget', { id: 'food' });
    assert.equal((await ref('budgets', 'food').get()).exists, false);
    assert.equal((await ref('notifications', 'budget-food').get()).exists, false);
    assert.equal((await ref('transactions', 'expense').get()).exists, true);
    assert.equal((await read('wallets', 'bank')).currentBalance, -900);
    assert.equal((await read('monthlySummaries', '2026-12')).totalExpense, 900);
  });
});

describe('Initialization, catalogs and authorization', { concurrency: false }, () => {
  it('seeds defaults once without overwriting custom profile/categories/preferences or creating wallets', async () => {
    await command('saveProfile', { fullName: 'Nama Pilihan' });
    await command('saveSettings', { theme: 'dark', notificationEnabled: false });
    await command('saveCategory', { id: 'food', name: 'Makanan Pilihan', type: 'expense', icon: 'food', color: '#123456' });
    await command('initialize', { fullName: 'Should not overwrite' });
    assert.equal((await db.doc('apps/cashflowy/users/alice').get()).data().fullName, 'Nama Pilihan');
    assert.equal((await read('settings', 'general')).theme, 'dark');
    assert.equal((await read('categories', 'food')).name, 'Makanan Pilihan');
    assert.equal((await db.collection('apps/cashflowy/users/alice/wallets').get()).size, 0);
  });
  it('seeds seven master templates separately and idempotently, copies without overwriting customization', async () => {
    const dry = await seedSystemTemplates(db);
    assert.equal(dry.wouldCreate.length, 7);
    assert.equal((await db.collection('apps/cashflowy/systemBudgetTemplates').get()).size, 0);
    await seedSystemTemplates(db, { apply: true });
    assert.equal((await seedSystemTemplates(db, { apply: true })).created.length, 0);
    await db.doc('apps/cashflowy/systemBudgetTemplates/event').update({ name: 'Katalog disesuaikan administrator' });
    await seedSystemTemplates(db, { apply: true });
    assert.equal((await db.doc('apps/cashflowy/systemBudgetTemplates/event').get()).data().name, 'Katalog disesuaikan administrator');
    await command('copySystemTemplate', { templateId: 'personal' });
    const copied = await read('budgetTemplates', 'system-personal');
    await command('saveTemplate', { ...Object.fromEntries(['name', 'description', 'type', 'categories'].map(key => [key, copied[key]])), id: 'system-personal', name: 'Pilihan Saya' });
    await command('copySystemTemplate', { templateId: 'personal' });
    assert.equal((await read('budgetTemplates', 'system-personal')).name, 'Pilihan Saya');
    assert.equal((await read('budgetTemplates', 'system-personal')).isDefault, false);
  });
  it('allows custom categories but protects historical category type and server-managed fields', async () => {
    await createWallet('bank');
    await command('saveCategory', { id: 'hobby', name: 'Hobi', type: 'expense', icon: 'star', color: '#123456' });
    await command('saveTransaction', expense('h', 50, { categoryId: 'hobby' }));
    await assert.rejects(command('saveCategory', { id: 'hobby', name: 'Hobi', type: 'income', icon: 'star', color: '#123456' }));
    await command('deleteCategory', { id: 'hobby' });
    assert.equal((await read('categories', 'hobby')).isActive, false);
    await assert.rejects(command('saveWallet', { id: 'forged', name: 'Forged', type: 'cash', initialBalance: 0, currentBalance: 10000, color: '#123456' }));
    await assert.rejects(command('saveGoal', { ...goal('forged'), currentAmount: 10000 }));
    await assert.rejects(command('saveBudget', { ...budget('forged'), spentAmount: 0 }));
  });
  it('keeps a category referenced only by a template and forbids changing its accounting type', async () => {
    await command('saveCategory', { id: 'hobby', name: 'Hobi', type: 'expense', icon: 'star', color: '#123456' });
    await command('saveTemplate', { id: 'hobby-plan', name: 'Rencana Hobi', description: '', type: 'custom', categories: [{ categoryId: 'hobby', percentage: 100 }] });
    await assert.rejects(command('saveCategory', { id: 'hobby', name: 'Hobi', type: 'income', icon: 'star', color: '#123456' }), error => error.code === 'failed-precondition');
    const result = await command('deleteCategory', { id: 'hobby' });
    assert.equal(result.deactivated, true);
    assert.equal((await read('categories', 'hobby')).isActive, false);
    assert.equal((await read('budgetTemplates', 'hobby-plan')).categories[0].categoryId, 'hobby');
    await command('deleteTemplate', { id: 'hobby-plan' });
    assert.equal((await ref('budgetTemplates', 'hobby-plan').get()).exists, false);
  });
  it('rejects anonymous/foreign app access and never lets a payload choose another UID', async () => {
    await assert.rejects(command('initialize', {}, { auth: null }), error => error.code === 'unauthenticated');
    await assert.rejects(command('initialize', {}, { auth: { uid: 'alice', token: { privatestackApps: { mouthjournal: true } } } }), error => error.code === 'permission-denied');
    await assert.rejects(command('initialize', { uid: 'bob' }));
    await command('initialize', {}, { auth: user('bob') });
    await createWallet('bank');
    await assert.rejects(command('saveTransaction', income('stolen', 100), { auth: user('bob') }), error => error.code === 'not-found');
    assert.equal((await ref('transactions', 'stolen', 'bob').get()).exists, false);
    assert.equal((await read('wallets', 'bank')).currentBalance, 0);
  });
});
