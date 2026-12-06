import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { authorized, date, fingerprint, id, money, periodKey, periodRange, summaryEffects, total, validateTemplate, walletEffects } from '../src/domain.js';
import { SYSTEM_TEMPLATES } from '../src/defaults.js';
import { createCallableHandler } from '../src/callable-handler.js';

describe('Financial input and periods', () => {
  it('rejects fractional, unsafe and non-finite rupiah while permitting signed opening balance', () => {
    for (const value of [NaN, Infinity, 0, -1, 1.2, 9_000_000_000_001, '100']) assert.throws(() => money(value));
    assert.equal(money(-50, false), -50);
    assert.equal(money(100), 100);
    assert.throws(() => total(Number.MAX_SAFE_INTEGER, 1));
    assert.equal(total(Number.MAX_SAFE_INTEGER, 2, -2), Number.MAX_SAFE_INTEGER);
    assert.equal(total(-Number.MAX_SAFE_INTEGER, -2, 2), -Number.MAX_SAFE_INTEGER);
    assert.throws(() => total(Number.MAX_SAFE_INTEGER + 1, -1));
  });
  it('validates real calendar dates and uses Jakarta month/year boundaries', () => {
    assert.throws(() => date('2026-02-30'));
    assert.throws(() => date('2026-12-01T01:00:00'));
    assert.equal(periodKey('2026-11-30T17:00:00Z'), '2026-12');
    assert.equal(periodKey('2027-01-01T00:00:00+07:00', 'weekly'), '2026-W53');
    assert.equal(periodRange('monthly', '2026-12').start.toISOString(), '2026-11-30T17:00:00.000Z');
    assert.equal(periodRange('monthly', '2026-12').end.toISOString(), '2026-12-31T17:00:00.000Z');
    assert.equal(periodRange('weekly', '2026-W53').start.toISOString(), '2026-12-27T17:00:00.000Z');
    assert.throws(() => periodRange('weekly', '2025-W53'));
    for (const key of ['0000', '0099', '1899', '2201']) {
      assert.throws(() => periodRange('yearly', key));
      assert.throws(() => periodRange('monthly', key + '-01'));
      assert.throws(() => periodRange('weekly', key + '-W01'));
    }
  });
  it('rejects reserved dot IDs while allowing the notification prefix length', () => {
    assert.throws(() => id('.'));
    assert.throws(() => id('..'));
    assert.throws(() => id('x'.repeat(121)));
    assert.equal(id('budget-' + 'x'.repeat(120), 'Notifikasi', 128).length, 127);
  });
  it('treats transfer as a neutral total cash flow and reversible wallet movement', () => {
    const transfer = { type: 'transfer', amount: 120, fromWalletId: 'a', toWalletId: 'b' };
    assert.deepEqual(walletEffects(transfer), { a: -120, b: 120 });
    assert.deepEqual(walletEffects(transfer, -1), { a: 120, b: -120 });
    assert.deepEqual(summaryEffects(transfer), { totalIncome: 0, totalExpense: 0, transactionCount: 1 });
    assert.deepEqual(summaryEffects({ type: 'expense', amount: 80 }, -1), { totalIncome: 0, totalExpense: -80, transactionCount: -1 });
  });
  it('hashes semantically equal payload keys consistently and rejects template duplicates', () => {
    assert.equal(fingerprint({ b: 2, a: { d: 3, c: 4 } }), fingerprint({ a: { c: 4, d: 3 }, b: 2 }));
    assert.throws(() => validateTemplate([{ categoryId: 'food', percentage: 50 }, { categoryId: 'food', percentage: 50 }]));
    assert.throws(() => validateTemplate([{ categoryId: 'food', percentage: 90 }]));
    assert.equal(SYSTEM_TEMPLATES.length, 7);
    for (const template of SYSTEM_TEMPLATES) assert.deepEqual(validateTemplate(template.categories), template.categories);
  });
});
describe('Callable authorization boundary', () => {
  it('requires a signed UID and explicit Cashflowy entitlement', () => {
    assert.throws(() => authorized(null), error => error.code === 'unauthenticated');
    for (const token of [{}, { privatestackApps: { mouthjournal: true } }, { privatestackApps: { cashflowy: 'true' } }]) assert.throws(() => authorized({ uid: 'alice', token }), error => error.code === 'permission-denied');
    assert.equal(authorized({ uid: 'alice', token: { privatestackApps: { cashflowy: true } } }), 'alice');
  });
  it('takes auth only from callable context and rejects a forged top-level auth or UID', async () => {
    let captured;
    const handler = createCallableHandler(async command => { captured = command; return { id: 'ok' }; });
    const auth = { uid: 'alice' };
    assert.deepEqual(await handler({ auth, data: { requestId: 'request-1', action: 'initialize', payload: {} } }), { id: 'ok' });
    assert.equal(captured.auth, auth);
    await assert.rejects(handler({ auth, data: { requestId: 'request-1', action: 'initialize', uid: 'bob' } }), error => error.code === 'invalid-argument');
    await assert.rejects(handler({ auth, data: { requestId: 'request-1', action: 'initialize', auth: { uid: 'bob' } } }), error => error.code === 'invalid-argument');
  });
  it('checks an expected UID without forwarding it as authorization or a document path', async () => {
    let captured;
    const auth = { uid: 'alice' };
    const handler = createCallableHandler(async command => { captured = command; return { id: 'alice' }; });
    assert.deepEqual(await handler({ auth, data: { requestId: 'request-1', action: 'initialize', expectedUid: 'alice', payload: {} } }), { id: 'alice' });
    assert.equal(captured.auth, auth);
    assert.equal(Object.hasOwn(captured, 'expectedUid'), false);
  });
  it('rejects a stale form when the signed account changes before executing any write', async () => {
    let calls = 0;
    const handler = createCallableHandler(async () => { calls += 1; return { id: 'should-not-run' }; });
    const data = { requestId: 'stale-form', action: 'saveWallet', expectedUid: 'alice', payload: { name: 'Akun Alice' } };
    await assert.rejects(handler({ auth: { uid: 'bob' }, data }), error => error.code === 'failed-precondition');
    await assert.rejects(handler({ data }), error => error.code === 'unauthenticated');
    assert.equal(calls, 0);
  });
  it('rejects malformed expected UID values before executing the command', async () => {
    let calls = 0;
    const handler = createCallableHandler(async () => { calls += 1; return { id: 'should-not-run' }; });
    for (const expectedUid of ['', null, 1, [], {}, '.', '..', 'alice/profile', 'a'.repeat(129)]) {
      await assert.rejects(handler({ auth: { uid: 'alice' }, data: { requestId: 'request', action: 'initialize', expectedUid } }), error => error.code === 'invalid-argument');
    }
    assert.equal(calls, 0);
  });
});
