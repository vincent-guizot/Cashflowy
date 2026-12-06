import { afterEach, describe, expect, it, vi } from "vitest";
import { clearLegacyAuthStorage, clearLegacyFirestoreStorage } from "./legacy-storage";

const app = {
  name: "[DEFAULT]",
  options: { apiKey: "test-key", projectId: "test-cashflowy" },
};

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

describe("Firebase legacy storage", () => {
  it("removes the old Auth record and preserves the active tab and other apps", () => {
    const userKey = "firebase:authUser:test-key:[DEFAULT]";
    const otherUserKey = "firebase:authUser:another-key:[DEFAULT]";
    const deleteUser = vi.fn();
    const database = {
      objectStoreNames: { contains: () => true },
      transaction: vi.fn(() => ({ objectStore: () => ({ delete: deleteUser }) })),
      close: vi.fn(),
    };
    const request = { result: database };
    const open = vi.fn(() => request);
    vi.stubGlobal("indexedDB", { open });
    localStorage.setItem(userKey, "old login");
    localStorage.setItem(otherUserKey, "another login");
    sessionStorage.setItem(userKey, "active tab login");

    clearLegacyAuthStorage(app);
    request.onsuccess();

    expect(open).toHaveBeenCalledWith("firebaseLocalStorageDb");
    expect(database.transaction).toHaveBeenCalledWith("firebaseLocalStorage", "readwrite");
    expect(deleteUser).toHaveBeenCalledExactlyOnceWith(userKey);
    expect(database.close).toHaveBeenCalledOnce();
    expect(localStorage.getItem(userKey)).toBeNull();
    expect(localStorage.getItem(otherUserKey)).toBe("another login");
    expect(sessionStorage.getItem(userKey)).toBe("active tab login");
  });

  it("clears only the old default Firestore cache for the app and project", () => {
    const cacheKey = "firestore_sequence_number_firestore/[DEFAULT]/test-cashflowy/";
    const oldClientKey = "firestore_clients_firestore/[DEFAULT]/test-cashflowy/_tab1";
    const otherCacheKey = "firestore_clients_firestore/[DEFAULT]/test-cashflowy.other/_tab1";
    const deleteDatabase = vi.fn();
    vi.stubGlobal("indexedDB", { deleteDatabase });
    localStorage.setItem(cacheKey, "old sequence");
    localStorage.setItem(oldClientKey, "old client");
    localStorage.setItem(otherCacheKey, "other database client");
    localStorage.setItem("preferences", "keep");

    clearLegacyFirestoreStorage(app);

    expect(deleteDatabase).toHaveBeenCalledExactlyOnceWith("firestore/[DEFAULT]/test-cashflowy/main");
    expect(localStorage.getItem(cacheKey)).toBeNull();
    expect(localStorage.getItem(oldClientKey)).toBeNull();
    expect(localStorage.getItem(otherCacheKey)).toBe("other database client");
    expect(localStorage.getItem("preferences")).toBe("keep");
  });
});
