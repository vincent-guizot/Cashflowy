import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { deleteApp, initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  getIdToken,
  signOut,
} from "firebase/auth";
import {
  connectFunctionsEmulator,
  getFunctions,
  httpsCallable,
} from "firebase/functions";
import {
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  setDoc,
  terminate,
} from "firebase/firestore";

const PROJECT = "demo-cashflowy";
let app;
let auth;
let db;
let invoke;
let uid;
const payload = {
  id: "callable-expense",
  type: "expense",
  title: "Makan siang",
  amount: 10000,
  categoryId: "food",
  walletId: "callable-cash",
  fromWalletId: null,
  toWalletId: null,
  transactionDate: "2026-12-05T12:00:00+07:00",
  notes: "",
  attachmentURL: null,
};
const command = (requestId, action, data = {}) =>
  invoke({
    requestId,
    action,
    payload: data,
    ...(uid ? { expectedUid: uid } : {}),
  });
const userDoc = (...segments) =>
  doc(db, "apps", "cashflowy", "users", uid, ...segments);

beforeAll(() => {
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
  const local = /^(127\.0\.0\.1|localhost):\d+$/;
  if (
    !local.test(authHost || "") ||
    !local.test(firestoreHost || "") ||
    (process.env.GCLOUD_PROJECT && process.env.GCLOUD_PROJECT !== PROJECT)
  ) {
    throw new Error(
      "Callable integration requires local demo-cashflowy emulators.",
    );
  }
  app = initializeApp(
    {
      apiKey: "demo-api-key",
      projectId: PROJECT,
      appId: "1:0:web:emulator",
      authDomain: PROJECT + ".firebaseapp.com",
    },
    "cashflowy-callable-integration",
  );
  auth = getAuth(app);
  connectAuthEmulator(auth, "http://" + authHost, { disableWarnings: true });
  db = getFirestore(app);
  const [host, port] = firestoreHost.split(":");
  connectFirestoreEmulator(db, host, Number(port));
  const functions = getFunctions(app, "asia-southeast2");
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
  invoke = httpsCallable(functions, "cashflowyCommand");
});

afterAll(async () => {
  if (auth) await signOut(auth);
  if (db) await terminate(db);
  if (app) await deleteApp(app);
});

describe("Auth → callable → Firestore integration", () => {
  it("rejects a request without Firebase authentication", async () => {
    await expect(command("no-auth", "initialize")).rejects.toMatchObject({
      code: "functions/unauthenticated",
    });
  });

  it("rejects an authenticated account until a trusted emulator administrator grants Cashflowy access", async () => {
    const credential = await createUserWithEmailAndPassword(
      auth,
      "callable-" + Date.now() + "@example.test",
      "EmulatorPassword123!",
    );
    uid = credential.user.uid;
    await expect(
      command("before-entitlement", "initialize"),
    ).rejects.toMatchObject({ code: "functions/permission-denied" });
    const response = await fetch(
      "http://" +
        process.env.FIREBASE_AUTH_EMULATOR_HOST +
        "/identitytoolkit.googleapis.com/v1/projects/" +
        PROJECT +
        "/accounts:update",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer owner",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          localId: uid,
          customAttributes: JSON.stringify({
            privatestackApps: { cashflowy: true },
          }),
        }),
      },
    );
    expect(response.ok).toBe(true);
    await getIdToken(credential.user, true);
    const result = await command("initialize-account", "initialize", {
      fullName: "Pengguna Emulator",
    });
    expect(result.data.id).toBe(uid);
    expect((await getDoc(userDoc())).data()).toMatchObject({
      uid,
      fullName: "Pengguna Emulator",
      currency: "IDR",
    });
  });

  it("executes a real wallet/expense mutation once when the same command is retried", async () => {
    await command("create-cash", "saveWallet", {
      id: "callable-cash",
      name: "Tunai",
      type: "cash",
      initialBalance: 100000,
      color: "#40ace3",
    });
    const first = await command("save-expense", "saveTransaction", payload);
    const retry = await command("save-expense", "saveTransaction", payload);
    expect(retry.data).toEqual(first.data);
    expect(
      (await getDoc(userDoc("wallets", "callable-cash"))).data().currentBalance,
    ).toBe(90000);
    expect(
      (await getDoc(userDoc("monthlySummaries", "2026-12"))).data(),
    ).toMatchObject({
      totalExpense: 10000,
      totalIncome: 0,
      netCashFlow: -10000,
      transactionCount: 1,
    });
  });

  it("rejects direct balance tampering and a receipt reused for a different mutation", async () => {
    await expect(
      invoke({
        requestId: "wrong-session",
        action: "saveTransaction",
        payload,
        expectedUid: "another-user",
      }),
    ).rejects.toMatchObject({ code: "functions/failed-precondition" });
    await expect(
      setDoc(
        userDoc("wallets", "callable-cash"),
        { currentBalance: 999999 },
        { merge: true },
      ),
    ).rejects.toMatchObject({ code: "permission-denied" });
    await expect(
      command("save-expense", "saveTransaction", { ...payload, amount: 20000 }),
    ).rejects.toMatchObject({ code: "functions/already-exists" });
    await expect(
      invoke({
        requestId: "forged-auth",
        action: "initialize",
        payload: {},
        auth: { uid: "other" },
      }),
    ).rejects.toMatchObject({ code: "functions/invalid-argument" });
    expect(
      (await getDoc(userDoc("wallets", "callable-cash"))).data().currentBalance,
    ).toBe(90000);
  });

  it("reverses the old effect on edit and delete without leaving a stale monthly aggregate", async () => {
    await command("edit-expense", "saveTransaction", {
      ...payload,
      amount: 25000,
    });
    expect(
      (await getDoc(userDoc("wallets", "callable-cash"))).data().currentBalance,
    ).toBe(75000);
    await command("delete-expense", "deleteTransaction", { id: payload.id });
    expect(
      (await getDoc(userDoc("wallets", "callable-cash"))).data().currentBalance,
    ).toBe(100000);
    expect(
      (await getDoc(userDoc("monthlySummaries", "2026-12"))).data(),
    ).toMatchObject({
      totalExpense: 0,
      totalIncome: 0,
      netCashFlow: 0,
      transactionCount: 0,
    });
  });
});
