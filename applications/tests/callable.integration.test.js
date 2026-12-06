import { createServer } from "node:http";
import { createRequire } from "node:module";
import { Readable } from "node:stream";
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
  httpsCallableFromURL,
} from "firebase/functions";
import {
  connectFirestoreEmulator,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  setDoc,
  terminate,
} from "firebase/firestore";
import { startLocalBackend } from "../src/firebase/functions/src/local-server.js";
import { createCommandHttpHandler } from "../src/firebase/functions/src/command-http.js";
import { createCommandService } from "../src/firebase/functions/src/service.js";

const PROJECT = "demo-cashflowy";
const backend = process.env.CASHFLOWY_TEST_BACKEND;
const requireBackend = createRequire(new URL("../src/firebase/functions/package.json", import.meta.url));
const { deleteApp: deleteAdminApp, initializeApp: initializeAdminApp } = requireBackend("firebase-admin/app");
const { getAuth: getAdminAuth } = requireBackend("firebase-admin/auth");
const { getFirestore: getAdminFirestore } = requireBackend("firebase-admin/firestore");
let app;
let adminApp;
let auth;
let db;
let invoke;
let uid;
let server;
let webEndpoint;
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

async function listenForWebRequests() {
  adminApp = initializeAdminApp({ projectId: PROJECT }, "cashflowy-vercel-test");
  const handler = createCommandHttpHandler({
    executeCommand: createCommandService(getAdminFirestore(adminApp)),
    verifyIdToken: (token) => getAdminAuth(adminApp).verifyIdToken(token),
  });
  server = createServer(async (request, response) => {
    if (request.url !== "/api/cashflowyCommand") {
      response.writeHead(404).end();
      return;
    }
    try {
      const body = request.method === "GET" || request.method === "HEAD"
        ? {}
        : { body: Readable.toWeb(request), duplex: "half" };
      const result = await handler(new Request(webEndpoint, {
        method: request.method,
        headers: request.headers,
        ...body,
      }));
      response.writeHead(result.status, Object.fromEntries(result.headers));
      response.end(Buffer.from(await result.arrayBuffer()));
    } catch (error) {
      response.destroy(error);
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  webEndpoint = `http://127.0.0.1:${server.address().port}/api/cashflowyCommand`;
}

beforeAll(async () => {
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
  if (backend === "vercel") {
    await listenForWebRequests();
    invoke = httpsCallableFromURL(getFunctions(app), webEndpoint);
    return;
  }
  const useLocalBackend = backend === "local";
  const functions = getFunctions(
    app,
    useLocalBackend ? "http://127.0.0.1:5576" : "asia-southeast2",
  );
  if (useLocalBackend) {
    server = await startLocalBackend(PROJECT);
  } else {
    connectFunctionsEmulator(functions, "127.0.0.1", 5001);
  }
  invoke = httpsCallable(functions, "cashflowyCommand");
});

afterAll(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (auth) await signOut(auth);
  if (db) await terminate(db);
  if (app) await deleteApp(app);
  if (adminApp) await deleteAdminApp(adminApp);
});

describe("Auth → callable → Firestore integration", () => {
  it.runIf(backend === "local")(
    "permits the app origin and rejects an unexpected browser origin",
    async () => {
      const endpoint = "http://127.0.0.1:5576/cashflowyCommand";
      const preflight = await fetch(endpoint, {
        method: "OPTIONS",
        headers: { Origin: "http://127.0.0.1:5575" },
      });
      expect(preflight.status).toBe(204);
      expect(preflight.headers.get("access-control-allow-origin")).toBe(
        "http://127.0.0.1:5575",
      );
      const blocked = await fetch(endpoint, {
        method: "OPTIONS",
        headers: { Origin: "https://untrusted.example" },
      });
      expect(blocked.status).toBe(403);
      expect(blocked.headers.has("access-control-allow-origin")).toBe(false);
    },
  );

  it.runIf(backend === "vercel")("rejects web requests using GET or a non-Firebase token", async () => {
    const get = await fetch(webEndpoint);
    expect(get.status).toBe(405);
    expect(get.headers.get("allow")).toBe("POST");
    const forged = await fetch(webEndpoint, {
      method: "POST",
      headers: {
        Authorization: "Bearer invalid-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ data: { requestId: "invalid-token", action: "initialize" } }),
    });
    expect(forged.status).toBe(401);
    expect(await forged.json()).toMatchObject({ error: { status: "UNAUTHENTICATED" } });
  });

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

  it("seeds 15 expense and 8 income categories, and retains edited descriptions", async () => {
    const categories = await getDocs(collection(userDoc(), "categories"));
    expect(categories.size).toBe(23);
    for (const [type, count] of [["expense", 15], ["income", 8]]) {
      const group = categories.docs.filter((entry) => entry.data().type === type);
      expect(group).toHaveLength(count);
      expect(group.some((entry) => entry.data().name === "Lainnya")).toBe(true);
    }
    const walletCategory = userDoc("categories", "wallet");
    expect((await getDoc(walletCategory)).data()).toMatchObject({
      name: "Wallet",
      type: "expense",
      description: expect.stringMatching(/OVO, GoPay/),
    });
    const category = {
      id: "wallet",
      name: "Wallet",
      type: "expense",
      icon: "wallet",
      color: "#40ace3",
    };
    await expect(
      command("invalid-category-description", "saveCategory", {
        ...category,
        description: "a".repeat(251),
      }),
    ).rejects.toMatchObject({ code: "functions/invalid-argument" });
    await command("edit-category-description", "saveCategory", {
      ...category,
      description: "  Biaya admin OVO dan GoPay.  ",
    });
    await command("edit-category-without-description", "saveCategory", category);
    await command("initialize-with-edited-category", "initialize");
    expect((await getDoc(walletCategory)).data().description).toBe(
      "Biaya admin OVO dan GoPay.",
    );
    await command("clear-category-description", "saveCategory", {
      ...category,
      description: "",
    });
    expect((await getDoc(walletCategory)).data().description).toBe("");
  });

  it.runIf(backend === "vercel")("rejects oversized JSON before executing a web command", async () => {
    const token = await getIdToken(auth.currentUser);
    const response = await fetch(webEndpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        data: { requestId: "oversized", action: "initialize", payload: { fullName: "x".repeat(64 * 1024) } },
      }),
    });
    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({ error: { status: "RESOURCE_EXHAUSTED" } });
    expect((await getDoc(userDoc())).data().fullName).toBe("Pengguna Emulator");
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
