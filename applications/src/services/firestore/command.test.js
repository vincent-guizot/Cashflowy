import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  auth: { currentUser: { uid: "owner" } },
  db: {},
  functions: {},
  useLocalBackend: false,
  useDirectFirestore: false,
  rpc: vi.fn(),
  direct: vi.fn(),
}));
vi.mock("@/firebase", () => ({ auth: state.auth, db: state.db }));
vi.mock("@/firebase/callable", () => ({
  functions: state.functions,
  get useLocalBackend() {
    return state.useLocalBackend;
  },
  get useDirectFirestore() {
    return state.useDirectFirestore;
  },
}));
vi.mock("firebase/functions", () => ({
  httpsCallable: () => state.rpc,
}));
vi.mock("./direct-transactions", () => ({ directCashflowyCommand: state.direct }));
let command;
beforeEach(async () => {
  vi.resetModules();
  state.auth.currentUser = { uid: "owner" };
  state.useLocalBackend = false;
  state.useDirectFirestore = false;
  state.rpc.mockReset().mockResolvedValue({ data: { id: "saved" } });
  state.direct.mockReset().mockResolvedValue({ id: "saved" });
  command = (await import("./command")).cashflowyCommand;
});

describe("trusted command receipt retries", () => {
  it("keeps direct Firestore writes on one receipt without calling the backend", async () => {
    state.useDirectFirestore = true;
    state.direct.mockRejectedValueOnce({ code: "unavailable" });
    const payload = { id: "saved", amount: 35000 };

    await expect(command("saveTransaction", payload)).rejects.toMatchObject({ code: "unavailable" });
    await expect(command("saveTransaction", payload)).resolves.toEqual({ id: "saved" });
    expect(state.direct).toHaveBeenCalledWith("saveTransaction", payload, expect.objectContaining({
      ownerUid: "owner", db: state.db,
    }));
    expect(state.direct.mock.calls[0][2].requestId).toBe(state.direct.mock.calls[1][2].requestId);
    expect(state.rpc).not.toHaveBeenCalled();
  });

  it("explains why the local backend cannot be reached and keeps the receipt for retry", async () => {
    state.useLocalBackend = true;
    state.rpc.mockRejectedValueOnce({
      code: "functions/internal",
      message: "internal [0]",
    });
    await expect(command("initialize")).rejects.toMatchObject({
      code: "functions/unavailable",
      message: expect.stringContaining("Backend lokal Cashflowy belum bisa dihubungi"),
    });
    await command("initialize");
    expect(state.rpc.mock.calls[0][0].requestId).toBe(
      state.rpc.mock.calls[1][0].requestId,
    );
  });

  it("reuses an uncertain receipt across retries with equivalent payload key ordering", async () => {
    state.rpc.mockRejectedValueOnce({ code: "functions/unavailable" });
    await expect(
      command("saveWallet", { name: "Tunai", id: "cash" }),
    ).rejects.toMatchObject({ code: "functions/unavailable" });
    await expect(
      command("saveWallet", { id: "cash", name: "Tunai" }),
    ).resolves.toEqual({ id: "saved" });
    expect(state.rpc.mock.calls[0][0].requestId).toBe(
      state.rpc.mock.calls[1][0].requestId,
    );
    expect(state.rpc.mock.calls[0][0].expectedUid).toBe("owner");
    await command("saveWallet", { id: "cash", name: "Tunai" });
    expect(state.rpc.mock.calls[2][0].requestId).not.toBe(
      state.rpc.mock.calls[1][0].requestId,
    );
  });
  it("does not retain permanently rejected receipt IDs and reports application entitlement failures", async () => {
    state.rpc.mockRejectedValueOnce({ code: "functions/permission-denied" });
    await expect(command("initialize", {})).rejects.toThrow("TownHall");
    await command("initialize", {});
    expect(state.rpc.mock.calls[0][0].requestId).not.toBe(
      state.rpc.mock.calls[1][0].requestId,
    );
  });
  it("coalesces concurrent identical requests while keeping distinct record IDs separate", async () => {
    let release;
    state.rpc.mockReturnValueOnce(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    const first = command("saveContribution", { id: "first", amount: 100 });
    const duplicate = command("saveContribution", { amount: 100, id: "first" });
    await Promise.resolve();
    expect(state.rpc).toHaveBeenCalledOnce();
    release({ data: { id: "first" } });
    await expect(Promise.all([first, duplicate])).resolves.toEqual([
      { id: "first" },
      { id: "first" },
    ]);
    await command("saveContribution", { id: "second", amount: 100 });
    expect(state.rpc).toHaveBeenCalledTimes(2);
  });
  it("rejects unauthenticated writes without contacting the callable", async () => {
    state.auth.currentUser = null;
    await expect(command("saveWallet", { name: "Tunai" })).rejects.toThrow(
      "Masuk",
    );
    expect(state.rpc).not.toHaveBeenCalled();
  });

  it("rejects queued writes when the SDK user changes before sending the request", async () => {
    const pending = command("saveWallet", { id: "cash", name: "Tunai" });
    state.auth.currentUser = { uid: "other-owner" };
    await expect(pending).rejects.toMatchObject({
      code: "app/session-changed",
    });
    expect(state.rpc).not.toHaveBeenCalled();
  });

  it("rejects an old component's captured owner even when the SDK already switched before invocation", async () => {
    state.auth.currentUser = { uid: "new-owner" };
    await expect(
      command(
        "saveContribution",
        { id: "old-draft" },
        { expectedUid: "owner" },
      ),
    ).rejects.toMatchObject({ code: "app/session-changed" });
    expect(state.rpc).not.toHaveBeenCalled();
  });

  it("does not report success to a different session and retains the uncertain owner's receipt", async () => {
    let release;
    state.rpc.mockReturnValueOnce(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    const pending = command("saveWallet", { id: "cash", name: "Tunai" });
    await Promise.resolve();
    state.auth.currentUser = { uid: "other-owner" };
    release({ data: { id: "cash" } });
    await expect(pending).rejects.toMatchObject({
      code: "app/session-changed",
    });
    state.auth.currentUser = { uid: "owner" };
    await command("saveWallet", { id: "cash", name: "Tunai" });
    expect(state.rpc.mock.calls[0][0].requestId).toBe(
      state.rpc.mock.calls[1][0].requestId,
    );
  });
});
