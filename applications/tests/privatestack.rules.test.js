import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import { directCashflowyCommand } from "../src/services/firestore/direct-transactions.js";

let environment;
const applications = ["cashflowy", "mouthjournal"];
const tokenFor = (app) => ({
  email: "alice@example.test",
  privatestackApps: { [app]: true },
});
const databaseFor = (app, uid = "alice") =>
  environment.authenticatedContext(uid, tokenFor(app)).firestore();
const wallet = (overrides = {}) => ({
  name: "Tunai",
  initialBalance: 100000,
  currentBalance: 100000,
  type: "cash",
  provider: null,
  currency: "IDR",
  icon: "wallet",
  color: "#ff913d",
  isActive: true,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...overrides,
});
const profile = (uid = "alice") => ({
  uid,
  email: `${uid}@example.test`,
  displayName: uid,
  createdAt: "2026-12-05T00:00:00.000Z",
});
const wishlist = () => ({
  id: "place-1",
  userId: "alice",
  placeId: "place-1",
  placeName: "Kafe Jakarta",
  placeAddress: "Jakarta",
  mainCategory: "food",
  subCategory: "cafe",
  subCategoryLabel: "Kafe",
  latitude: -6.2,
  longitude: 106.8,
  createdAt: "2026-12-05T00:00:00.000Z",
});
const record = (db, app, uid = "alice") =>
  app === "cashflowy"
    ? doc(db, "apps", app, "users", uid, "wallets", "cash")
    : doc(db, "apps", app, "users", uid);
const validData = (app) => (app === "cashflowy" ? wallet() : profile());

beforeAll(async () => {
  const address = process.env.FIRESTORE_EMULATOR_HOST;
  if (!address) {
    throw new Error(
      "TownHall rules tests require the local Firestore emulator.",
    );
  }
  const [host, port] = address.split(":");
  environment = await initializeTestEnvironment({
    projectId: "demo-cashflowy",
    firestore: {
      host,
      port: Number(port),
      rules: readFileSync(
        new URL("../src/firebase/privatestack/firestore.rules", import.meta.url),
        "utf8",
      ),
    },
  });
});

beforeEach(async () => {
  await environment.clearFirestore();
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    for (const uid of ["alice", "bob"]) {
      await setDoc(record(db, "cashflowy", uid), wallet());
      await setDoc(record(db, "mouthjournal", uid), profile(uid));
    }
  });
});

afterAll(async () => {
  await environment?.cleanup();
});

describe("TownHall shared Firestore rules", () => {
  it("allows Cashflowy owner reads and reserves mutations for its backend", async () => {
    const db = databaseFor("cashflowy");
    const target = record(db, "cashflowy");
    await assertSucceeds(getDoc(target));
    const result = await assertSucceeds(
      getDocs(collection(db, "apps", "cashflowy", "users", "alice", "wallets")),
    );
    expect(result.size).toBe(1);
    await assertFails(setDoc(target, wallet({ name: "Dompet" })));
    await assertFails(
      updateDoc(target, {
        currentBalance: 150000,
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(deleteDoc(target));
  });

  it("allows MouthJournal owner CRUD and collection queries with its entitlement", async () => {
    const db = databaseFor("mouthjournal");
    const target = record(db, "mouthjournal");
    await assertSucceeds(getDoc(target));
    await assertSucceeds(setDoc(target, profile()));
    await assertSucceeds(updateDoc(target, { displayName: "Alice" }));
    const item = doc(
      db,
      "apps",
      "mouthjournal",
      "users",
      "alice",
      "wishlist",
      "place-1",
    );
    await assertSucceeds(setDoc(item, wishlist()));
    const result = await assertSucceeds(
      getDocs(
        collection(db, "apps", "mouthjournal", "users", "alice", "wishlist"),
      ),
    );
    expect(result.size).toBe(1);
    await assertSucceeds(deleteDoc(item));
    await assertSucceeds(deleteDoc(target));
  });

  it.each(applications)("denies anonymous access to %s", async (app) => {
    const db = environment.unauthenticatedContext().firestore();
    await assertFails(getDoc(record(db, app)));
    await assertFails(setDoc(record(db, app), validData(app)));
    await assertFails(deleteDoc(record(db, app)));
  });

  it.each(applications)(
    "denies an authenticated owner without the %s entitlement",
    async (app) => {
      for (const claims of [
        {},
        { privatestackApps: {} },
        { privatestackApps: { [app]: false } },
        { privatestackApps: { [app]: "true" } },
        { privatestackApps: app },
      ]) {
        const db = environment
          .authenticatedContext("alice", claims)
          .firestore();
        await assertFails(getDoc(record(db, app)));
        await assertFails(setDoc(record(db, app), validData(app)));
      }
    },
  );

  it.each(applications)(
    "denies %s credentials access to the other app for the same UID",
    async (app) => {
      const db = databaseFor(app);
      const other = applications.find((candidate) => candidate !== app);
      await assertFails(getDoc(record(db, other)));
      await assertFails(setDoc(record(db, other), validData(other)));
      await assertFails(deleteDoc(record(db, other)));
      const child = other === "cashflowy" ? "wallets" : "wishlist";
      await assertFails(
        getDocs(collection(db, "apps", other, "users", "alice", child)),
      );
    },
  );

  it.each(applications)(
    "denies cross-user access even with a valid %s entitlement",
    async (app) => {
      const db = databaseFor(app, "bob");
      await assertFails(getDoc(record(db, app)));
      await assertFails(setDoc(record(db, app), validData(app)));
      await assertFails(deleteDoc(record(db, app)));
    },
  );

  it("allows an explicitly authorized user of both apps to access only their own data", async () => {
    const db = environment
      .authenticatedContext("alice", {
        email: "alice@example.test",
        privatestackApps: { cashflowy: true, mouthjournal: true },
      })
      .firestore();
    for (const app of applications) {
      await assertSucceeds(getDoc(record(db, app)));
      await assertFails(getDoc(record(db, app, "bob")));
    }
  });

  it("denies legacy, unknown application, and undeclared nested paths", async () => {
    const db = environment
      .authenticatedContext("alice", {
        privatestackApps: { cashflowy: true, mouthjournal: true },
      })
      .firestore();
    for (const path of [
      ["users", "alice"],
      ["users", "alice", "wallets", "cash"],
      ["apps", "other", "users", "alice"],
      ["apps", "cashflowy", "users", "alice", "admin", "settings"],
      [
        "apps",
        "cashflowy",
        "users",
        "alice",
        "wallets",
        "cash",
        "private",
        "extra",
      ],
    ]) {
      await assertFails(getDoc(doc(db, ...path)));
      await assertFails(setDoc(doc(db, ...path), { value: true }));
    }
  });

  it("does not let clients grant entitlements by writing Firestore documents", async () => {
    const db = environment.authenticatedContext("alice").firestore();
    for (const app of applications) {
      await assertFails(
        setDoc(doc(db, "apps", app, "members", "alice"), {
          privatestackApps: { [app]: true },
        }),
      );
      await assertFails(getDoc(record(db, app)));
    }
    const mouthDb = databaseFor("mouthjournal");
    await assertFails(
      updateDoc(record(mouthDb, "mouthjournal"), {
        privatestackApps: { cashflowy: true, mouthjournal: true },
      }),
    );
  });

  it("preserves Cashflowy backend writes and MouthJournal schema validation", async () => {
    const cashDb = databaseFor("cashflowy");
    await assertFails(
      setDoc(record(cashDb, "cashflowy"), wallet({ currentBalance: "1000" })),
    );
    const mouthDb = databaseFor("mouthjournal");
    await assertFails(
      updateDoc(record(mouthDb, "mouthjournal"), {
        email: "someone@example.test",
      }),
    );
    await assertFails(
      updateDoc(record(mouthDb, "mouthjournal"), { role: "admin" }),
    );
  });

  describe("direct Cashflowy transaction transport", () => {
    const base = ["apps", "cashflowy", "users", "alice"];
    const txPath = (db, id) => doc(db, ...base, "transactions", id);
    const receiptPath = (db, id) => doc(db, ...base, "operationReceipts", id);
    const accessPath = (db) => doc(db, "apps/cashflowy/capabilities/directTransactions");
    const expense = {
      id: "lunch",
      type: "expense",
      title: "Makan",
      amount: 35000,
      categoryId: "food",
      walletId: "cash",
      transactionDate: "2026-12-05T12:00:00+07:00",
      notes: "Catatan uji",
    };
    const invoke = (db, action, payload, requestId) =>
      directCashflowyCommand(action, payload, {
        db,
        user: { getIdTokenResult: async () => ({ claims: tokenFor("cashflowy") }) },
        ownerUid: "alice",
        requestId,
        assertOwner: () => {},
      });

    beforeEach(async () => {
      await environment.withSecurityRulesDisabled(async (context) => {
        const db = context.firestore();
        await setDoc(doc(db, ...base, "categories", "food"), {
          type: "expense",
          isActive: true,
        });
      });
    });

    it("updates and removes a legacy record with an immutable receipt and safe retries", async () => {
      const createdAt = Timestamp.fromDate(new Date("2026-12-05T05:00:00Z"));
      const db = databaseFor("cashflowy");
      await assertSucceeds(getDoc(accessPath(db)));
      await expect(invoke(db, "initialize", {}, "check")).resolves.toEqual({ directTransactions: true });

      await environment.withSecurityRulesDisabled(async (context) => {
        await setDoc(txPath(context.firestore(), expense.id), {
          type: expense.type,
          title: expense.title,
          walletId: expense.walletId,
          categoryId: expense.categoryId,
          amount: 15000,
          createdAt,
          transactionDate: createdAt,
        });
      });

      const saved = await invoke(db, "saveTransaction", expense, "update");
      await expect(invoke(db, "saveTransaction", expense, "update")).resolves.toEqual(saved);
      await expect(invoke(db, "saveTransaction", { ...expense, amount: 36000 }, "update"))
        .rejects.toMatchObject({ code: "already-exists" });
      const updated = (await getDoc(txPath(db, expense.id))).data();
      expect(updated).toMatchObject({ amount: 35000, notes: expense.notes, createdAt });
      const receipt = receiptPath(db, "web-write-update");
      expect((await getDoc(receipt)).data()).toMatchObject({
        action: "saveTransaction", before: { amount: 15000 }, after: { amount: 35000 },
      });
      await assertFails(updateDoc(receipt, { before: null }));
      await assertFails(deleteDoc(txPath(db, expense.id)));

      const removal = { id: expense.id };
      await invoke(db, "deleteTransaction", removal, "remove");
      await expect(invoke(db, "deleteTransaction", removal, "retry")).resolves.toEqual(removal);
      expect((await getDoc(txPath(db, expense.id))).exists()).toBe(false);
      expect((await getDoc(receiptPath(db, "web-delete-lunch"))).data()).toMatchObject({
        action: "deleteTransaction", before: { amount: 35000 }, after: null,
      });
      await expect(invoke(db, "saveTransaction", expense, "recreate"))
        .rejects.toMatchObject({ code: "permission-denied" });
    });

    it("creates an owned transaction and denies unaudited, invalid, and cross-account writes", async () => {
      const db = databaseFor("cashflowy");
      const anonymous = environment.unauthenticatedContext().firestore();
      await assertFails(getDoc(accessPath(anonymous)));
      const other = databaseFor("cashflowy", "bob");
      await expect(invoke(other, "saveTransaction", expense, "other-owner"))
        .rejects.toMatchObject({ code: "permission-denied" });
      await expect(invoke(db, "saveTransaction", { ...expense, amount: -100 }, "bad-amount"))
        .rejects.toMatchObject({ code: "permission-denied" });

      await invoke(db, "saveTransaction", expense, "create");
      const transaction = (await getDoc(txPath(db, expense.id))).data();
      await assertFails(updateDoc(txPath(db, expense.id), {
        amount: 1, updatedAt: serverTimestamp(), directWriteId: "no-receipt",
      }));
      await assertFails(setDoc(receiptPath(db, "web-delete-lunch"), {
        id: "lunch", action: "deleteTransaction", before: transaction,
        after: null, createdAt: serverTimestamp(),
      }));
      await assertFails(updateDoc(record(db, "cashflowy"), { currentBalance: 999999 }));
      expect((await getDoc(txPath(db, expense.id))).data().amount).toBe(35000);
    });
  });
});
