import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc } from "firebase/firestore";

let env;
const wallet = (overrides = {}) => ({ name: "Tunai", openingBalance: 100000, kind: "cash", color: "#ff913d", updatedAt: serverTimestamp(), ...overrides });
const transaction = (overrides = {}) => ({ name: "Makan siang", type: "expense", amount: 25000, date: "2026-12-03", categoryId: "food", walletId: "cash", note: "", updatedAt: serverTimestamp(), ...overrides });
const budget = (overrides = {}) => ({ name: "Makan bulan ini", categoryId: "food", amount: 1500000, month: "2026-12", alertThreshold: 80, notifications: true, updatedAt: serverTimestamp(), ...overrides });
const goal = (overrides = {}) => ({ name: "Dana darurat", target: 10000000, saved: 1000000, emoji: "🎯", deadline: "2027-12-03", updatedAt: serverTimestamp(), ...overrides });
const own = () => env.authenticatedContext("alice").firestore();
const ref = (db, name, id = "sample", uid = "alice") => doc(db, "users", uid, name, id);

beforeAll(async () => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Run npm run test:rules; these tests require the isolated Firestore emulator.");
  const [host, rawPort] = process.env.FIRESTORE_EMULATOR_HOST.split(":");
  env = await initializeTestEnvironment({ projectId: "demo-cashflowy", firestore: { host, port: Number(rawPort), rules: readFileSync(new URL("../firebase/firestore.rules", import.meta.url), "utf8") } });
});
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(ref(db, "wallets", "cash"), wallet());
    await setDoc(ref(db, "wallets", "bank"), wallet({ name: "Bank", kind: "bank" }));
    await setDoc(ref(db, "wallets", "bob-wallet", "bob"), wallet());
    await setDoc(ref(db, "transactions"), transaction());
  });
});
afterAll(async () => { await env?.cleanup(); });

describe("Firestore ownership", () => {
  it("allows an owner to read/list, write, and delete their own records", async () => {
    const db = own();
    await assertSucceeds(getDoc(ref(db, "transactions")));
    const result = await assertSucceeds(getDocs(collection(db, "users", "alice", "transactions")));
    expect(result.size).toBe(1);
    await assertSucceeds(setDoc(ref(db, "transactions", "new"), transaction()));
    await assertSucceeds(updateDoc(ref(db, "transactions", "new"), { amount: 30000, updatedAt: serverTimestamp() }));
    await assertSucceeds(deleteDoc(ref(db, "transactions", "new")));
  });
  it("denies cross-user reads, lists, writes, and deletes", async () => {
    const db = env.authenticatedContext("bob").firestore();
    await assertFails(getDoc(ref(db, "transactions")));
    await assertFails(getDocs(collection(db, "users", "alice", "transactions")));
    await assertFails(setDoc(ref(db, "wallets", "new"), wallet()));
    await assertFails(deleteDoc(ref(db, "transactions")));
  });
  it("denies all unauthenticated reads and writes", async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(ref(db, "transactions")));
    await assertFails(setDoc(ref(db, "transactions", "new"), transaction()));
  });
  it("denies unknown collections, user documents, and nested paths", async () => {
    const db = own();
    await assertFails(setDoc(ref(db, "admin"), { role: "admin" }));
    await assertFails(setDoc(doc(db, "users", "alice"), { role: "admin" }));
    await assertFails(setDoc(doc(db, "users", "alice", "wallets", "cash", "private", "extra"), { value: 1 }));
  });
});

describe("Firestore financial validation", () => {
  it.each([-1, 0, 1.5, 9000000000001, "1000"])("rejects invalid transaction amount %s", async (amount) => {
    await assertFails(setDoc(ref(own(), "transactions", "invalid"), transaction({ amount })));
  });
  it("accepts positive whole rupiah amounts at the supported limit", async () => {
    await assertSucceeds(setDoc(ref(own(), "transactions", "limit"), transaction({ amount: 9000000000000 })));
  });
  it("requires an existing wallet belonging to the owner", async () => {
    await assertFails(setDoc(ref(own(), "transactions", "missing"), transaction({ walletId: "missing" })));
    await assertFails(setDoc(ref(own(), "transactions", "foreign"), transaction({ walletId: "bob-wallet" })));
    await assertFails(setDoc(ref(own(), "transactions", "path"), transaction({ walletId: "../bob/wallets/bob-wallet" })));
  });
  it("accepts transfer between two owner wallets and rejects invalid destinations", async () => {
    const db = own();
    await assertSucceeds(setDoc(ref(db, "transactions", "transfer"), transaction({ type: "transfer", categoryId: "transfer", toWalletId: "bank" })));
    for (const toWalletId of ["cash", "missing", "bob-wallet", ""]) {
      await assertFails(setDoc(ref(db, "transactions", "invalid-transfer"), transaction({ type: "transfer", toWalletId })));
    }
    await assertFails(setDoc(ref(db, "transactions", "missing-destination"), transaction({ type: "transfer" })));
  });
  it("rejects missing fields, invalid types, unknown fields, and forged server metadata", async () => {
    const db = own();
    const missing = transaction(); delete missing.name;
    await assertFails(setDoc(ref(db, "transactions", "invalid"), missing));
    await assertFails(setDoc(ref(db, "transactions", "invalid"), transaction({ categoryId: "not-a-category" })));
    await assertFails(setDoc(ref(db, "transactions", "invalid"), transaction({ name: 123 })));
    await assertFails(setDoc(ref(db, "transactions", "invalid"), transaction({ date: "not-a-date" })));
    await assertFails(setDoc(ref(db, "transactions", "invalid"), transaction({ createdAt: serverTimestamp() })));
    await assertFails(setDoc(ref(db, "transactions", "invalid"), transaction({ ownerId: "alice" })));
    await assertFails(setDoc(ref(db, "transactions", "invalid"), transaction({ updatedAt: Timestamp.fromMillis(0) })));
  });
  it("validates wallet balance types and permits negative opening balances", async () => {
    const db = own();
    await assertSucceeds(setDoc(ref(db, "wallets", "debt"), wallet({ openingBalance: -1000 })));
    for (const openingBalance of [0.5, 9000000000001, -9000000000001, "1000"]) {
      await assertFails(setDoc(ref(db, "wallets", "invalid"), wallet({ openingBalance })));
    }
    await assertFails(setDoc(ref(db, "wallets", "invalid"), wallet({ kind: "unsupported" })));
  });
  it("accepts valid budgets and goals, rejects invalid amounts and settings", async () => {
    const db = own();
    await assertSucceeds(setDoc(ref(db, "budgets"), budget()));
    await assertSucceeds(setDoc(ref(db, "goals"), goal()));
    await assertFails(setDoc(ref(db, "budgets"), budget({ amount: -1 })));
    await assertFails(setDoc(ref(db, "budgets"), budget({ alertThreshold: 101 })));
    await assertFails(setDoc(ref(db, "budgets"), budget({ month: "2026-13" })));
    await assertFails(setDoc(ref(db, "goals"), goal({ target: 1.5 })));
    await assertFails(setDoc(ref(db, "goals"), goal({ saved: -1 })));
  });
});

describe("Firestore profile", () => {
  it("allows only the settings document with valid preference keys and types", async () => {
    const db = own();
    await assertSucceeds(setDoc(ref(db, "profile", "settings"), { name: "Alice", currency: "IDR", notifications: true, budgetThreshold: 80, budgetMonthlySummary: true, updatedAt: serverTimestamp() }));
    await assertSucceeds(getDoc(ref(db, "profile", "settings")));
    await assertFails(getDoc(ref(db, "profile", "another")));
    await assertFails(setDoc(ref(db, "profile", "another"), { name: "Alice", updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref(db, "profile", "settings"), { role: "admin", updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref(db, "profile", "settings"), { notifications: "true", updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref(db, "profile", "settings"), { currency: "USD", updatedAt: serverTimestamp() }));
  });
});
