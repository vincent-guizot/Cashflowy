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
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";

let environment;
const claims = {
  email: "alice@example.test",
  privatestackApps: { cashflowy: true },
};
const own = () => environment.authenticatedContext("alice", claims).firestore();
const user = (db, uid = "alice") => doc(db, "apps", "cashflowy", "users", uid);
const record = (db, name, id = "sample", uid = "alice") =>
  doc(user(db, uid), name, id);
const stamp = Timestamp.fromDate(new Date("2026-12-05T00:00:00.000Z"));
const profile = {
  uid: "alice",
  fullName: "Alice",
  email: "alice@example.test",
  photoURL: null,
  currency: "IDR",
  language: "id",
  createdAt: stamp,
  updatedAt: stamp,
};
const documents = {
  wallets: {
    name: "Tunai",
    type: "cash",
    provider: null,
    initialBalance: 100000,
    currentBalance: 75000,
    currency: "IDR",
    icon: "wallet",
    color: "#ff913d",
    isActive: true,
    createdAt: stamp,
    updatedAt: stamp,
  },
  transactions: {
    type: "expense",
    title: "Makan",
    amount: 25000,
    categoryId: "food",
    walletId: "sample",
    fromWalletId: null,
    toWalletId: null,
    transactionDate: stamp,
    notes: "",
    attachmentURL: null,
    createdAt: stamp,
    updatedAt: stamp,
  },
  categories: {
    name: "Makanan",
    type: "expense",
    icon: "utensils",
    color: "#ff913d",
    isDefault: true,
    isActive: true,
    sortOrder: 1,
    createdAt: stamp,
    updatedAt: stamp,
  },
  budgets: {
    name: "Makan bulanan",
    categoryId: "food",
    periodType: "monthly",
    periodKey: "2026-12",
    amount: 100000,
    spentAmount: 25000,
    alertThreshold: 80,
    isActive: true,
    createdAt: stamp,
    updatedAt: stamp,
  },
  budgetTemplates: {
    name: "Pribadi",
    description: "Budget pribadi",
    type: "personal",
    categories: [{ categoryId: "food", percentage: 100 }],
    isDefault: false,
    createdAt: stamp,
    updatedAt: stamp,
  },
  savingGoals: {
    name: "Dana darurat",
    targetAmount: 1000000,
    currentAmount: 50000,
    targetDate: null,
    icon: "target",
    color: "#ff913d",
    status: "active",
    createdAt: stamp,
    updatedAt: stamp,
  },
  notifications: {
    title: "Budget mendekati batas",
    message: "Periksa budgetmu",
    type: "budget",
    isRead: false,
    createdAt: stamp,
  },
  monthlySummaries: {
    periodKey: "2026-12",
    totalIncome: 0,
    totalExpense: 25000,
    netCashFlow: -25000,
    transactionCount: 1,
    updatedAt: stamp,
  },
};
const settings = {
  theme: "system",
  language: "id",
  currency: "IDR",
  notificationEnabled: true,
  updatedAt: stamp,
};
const budgetSettings = {
  defaultPeriod: "monthly",
  warningThreshold: 80,
  overBudgetTolerance: 0,
  budgetReminderEnabled: true,
  overspendingAlertEnabled: true,
  monthlySummaryEnabled: true,
  updatedAt: stamp,
};
const contribution = {
  amount: 50000,
  contributionDate: stamp,
  walletId: "sample",
  notes: "Tabungan awal",
  createdAt: stamp,
};
const contributionRef = (db, uid = "alice") =>
  doc(record(db, "savingGoals", "sample", uid), "goalContributions", "sample");
const systemTemplate = (db) =>
  doc(db, "apps", "cashflowy", "systemBudgetTemplates", "personal");
const mutationTargets = [
  ...Object.entries(documents).map(([name, data]) => ({
    name,
    data,
    ref: (db) => record(db, name),
  })),
  { name: "profile", data: profile, ref: user },
  {
    name: "settings",
    data: settings,
    ref: (db) => record(db, "settings", "general"),
  },
  {
    name: "budgetSettings",
    data: budgetSettings,
    ref: (db) => record(db, "budgetSettings", "default"),
  },
  { name: "goalContributions", data: contribution, ref: contributionRef },
];

beforeAll(async () => {
  const endpoint = process.env.FIRESTORE_EMULATOR_HOST;
  const local = endpoint?.match(/^(127[.]0[.]0[.]1|localhost):([0-9]+)$/);
  if (!local)
    throw new Error(
      "Run npm run test:rules with the loopback Firestore emulator.",
    );
  environment = await initializeTestEnvironment({
    projectId: "demo-cashflowy",
    firestore: {
      host: local[1],
      port: Number(local[2]),
      rules: readFileSync(
        new URL("../src/firebase/firestore.rules", import.meta.url),
        "utf8",
      ),
    },
  });
});
beforeEach(async () => {
  await environment.clearFirestore();
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await Promise.all([
      setDoc(user(db), profile),
      setDoc(user(db, "bob"), {
        ...profile,
        uid: "bob",
        email: "bob@example.test",
      }),
      ...Object.entries(documents).map(([name, data]) =>
        setDoc(record(db, name), data),
      ),
      setDoc(record(db, "wallets", "sample", "bob"), documents.wallets),
      setDoc(record(db, "settings", "general"), settings),
      setDoc(record(db, "budgetSettings", "default"), budgetSettings),
      setDoc(contributionRef(db), contribution),
      setDoc(record(db, "walletReferences", "sample"), {
        transactions: 1,
        contributions: 1,
      }),
      setDoc(record(db, "operationReceipts", "request-1"), {
        requestHash: "internal",
        result: { id: "sample" },
        createdAt: stamp,
      }),
      setDoc(systemTemplate(db), {
        ...documents.budgetTemplates,
        isDefault: true,
      }),
    ]);
  });
});
afterAll(async () => {
  await environment?.cleanup();
});

describe("Cashflowy V1 canonical reads", () => {
  it.each(Object.keys(documents))(
    "allows an entitled owner to read and list %s",
    async (name) => {
      const db = own();
      expect((await assertSucceeds(getDoc(record(db, name)))).exists()).toBe(
        true,
      );
      expect(
        (await assertSucceeds(getDocs(collection(user(db), name)))).size,
      ).toBe(1);
    },
  );
  it("allows only the owner's profile document and refuses user-directory listing", async () => {
    const db = own();
    expect((await assertSucceeds(getDoc(user(db)))).data().uid).toBe("alice");
    await assertFails(getDocs(collection(db, "apps", "cashflowy", "users")));
  });
  it("does not let a new authenticated owner create its own profile directly", async () => {
    const db = environment
      .authenticatedContext("new-owner", claims)
      .firestore();
    await assertFails(
      setDoc(user(db, "new-owner"), { ...profile, uid: "new-owner" }),
    );
  });
  it("reads canonical singleton preferences and refuses undeclared setting IDs", async () => {
    const db = own();
    expect(
      (await assertSucceeds(getDoc(record(db, "settings", "general")))).data()
        .currency,
    ).toBe("IDR");
    expect(
      (
        await assertSucceeds(getDoc(record(db, "budgetSettings", "default")))
      ).data().warningThreshold,
    ).toBe(80);
    await assertFails(getDoc(record(db, "settings", "admin")));
    await assertFails(getDoc(record(db, "budgetSettings", "admin")));
  });
  it("reads contribution history only under the owner's saving goal", async () => {
    const db = own();
    expect(
      (await assertSucceeds(getDoc(contributionRef(db)))).data().amount,
    ).toBe(50000);
    expect(
      (
        await assertSucceeds(
          getDocs(collection(record(db, "savingGoals"), "goalContributions")),
        )
      ).size,
    ).toBe(1);
  });
  it("reads the shared system catalog without allowing client modification", async () => {
    const db = own();
    await assertSucceeds(getDoc(systemTemplate(db)));
    expect(
      (
        await assertSucceeds(
          getDocs(collection(db, "apps", "cashflowy", "systemBudgetTemplates")),
        )
      ).size,
    ).toBe(1);
    await assertFails(
      setDoc(
        doc(systemTemplate(db).parent, "client-template"),
        documents.budgetTemplates,
      ),
    );
    await assertFails(setDoc(systemTemplate(db), documents.budgetTemplates));
    await assertFails(updateDoc(systemTemplate(db), { isDefault: false }));
    await assertFails(deleteDoc(systemTemplate(db)));
  });
});

describe("Cashflowy V1 trusted mutation boundary", () => {
  it.each(mutationTargets)(
    "denies direct client creation, update and deletion for $name",
    async (target) => {
      const ref = target.ref(own());
      await assertFails(
        setDoc(doc(ref.parent, "new-client-record"), target.data),
      );
      await assertFails(setDoc(ref, target.data));
      await assertFails(updateDoc(ref, target.data));
      await assertFails(deleteDoc(ref));
    },
  );
  it.each([
    ["wallets", { currentBalance: 9000000000000 }],
    ["wallets", { initialBalance: 9000000000000 }],
    ["transactions", { amount: 1 }],
    ["budgets", { spentAmount: 0 }],
    ["savingGoals", { currentAmount: 1000000, status: "completed" }],
    ["monthlySummaries", { totalIncome: 9000000000000, totalExpense: 0 }],
    ["notifications", { isRead: true, title: "Forged notice" }],
  ])("cannot forge managed values in %s", async (name, patch) => {
    await assertFails(updateDoc(record(own(), name), patch));
  });
  it.each([
    ["operationReceipts", "request-1"],
    ["walletReferences", "sample"],
  ])(
    "keeps internal %s private and immutable even for its owner",
    async (name, id) => {
      const db = own();
      const ref = record(db, name, id);
      await assertFails(getDoc(ref));
      await assertFails(getDocs(collection(user(db), name)));
      await assertFails(setDoc(ref, { result: { id: "forged" } }));
      await assertFails(deleteDoc(ref));
    },
  );
});

describe("Cashflowy V1 user and application isolation", () => {
  it("denies unauthenticated reads of profiles, ledger, contributions and templates", async () => {
    const db = environment.unauthenticatedContext().firestore();
    for (const ref of [
      user(db),
      record(db, "transactions"),
      contributionRef(db),
      systemTemplate(db),
    ]) {
      await assertFails(getDoc(ref));
    }
    await assertFails(getDocs(collection(user(db), "transactions")));
  });
  it.each([
    {},
    { privatestackApps: {} },
    { privatestackApps: { mouthjournal: true } },
    { privatestackApps: { cashflowy: false } },
    { privatestackApps: { cashflowy: "true" } },
    { privatestackApps: "cashflowy" },
    { privatestackApps: null },
    { privatestackApps: ["cashflowy"] },
  ])("rejects missing or invalid entitlement: %j", async (token) => {
    const db = environment.authenticatedContext("alice", token).firestore();
    await assertFails(getDoc(user(db)));
    await assertFails(getDoc(record(db, "wallets")));
    await assertFails(getDocs(collection(user(db), "transactions")));
    await assertFails(getDoc(systemTemplate(db)));
  });
  it("denies another user's profile, records and nested history even with a valid app claim", async () => {
    const db = environment.authenticatedContext("bob", claims).firestore();
    for (const ref of [user(db), record(db, "wallets"), contributionRef(db)])
      await assertFails(getDoc(ref));
    await assertFails(getDocs(collection(user(db), "transactions")));
  });
  it("denies legacy and undeclared paths and cannot grant its own entitlement", async () => {
    const db = own();
    const paths = [
      ["users", "alice"],
      ["systemBudgetTemplates", "personal"],
      ["apps", "mouthjournal", "users", "alice"],
      ["apps", "other", "users", "alice"],
      ["apps", "cashflowy", "members", "alice"],
      ["apps", "cashflowy", "users", "alice", "goals", "sample"],
      ["apps", "cashflowy", "users", "alice", "profile", "settings"],
      ["apps", "cashflowy", "users", "alice", "admin", "settings"],
      [
        "apps",
        "cashflowy",
        "users",
        "alice",
        "wallets",
        "sample",
        "private",
        "extra",
      ],
      [
        "apps",
        "cashflowy",
        "users",
        "alice",
        "savingGoals",
        "sample",
        "private",
        "extra",
      ],
    ];
    for (const path of paths) {
      await assertFails(getDoc(doc(db, ...path)));
      await assertFails(
        setDoc(doc(db, ...path), { privatestackApps: { cashflowy: true } }),
      );
    }
    await assertFails(
      updateDoc(user(db), { privatestackApps: { cashflowy: true } }),
    );
  });
});
