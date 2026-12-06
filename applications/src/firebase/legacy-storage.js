// Names used by the old Firebase browser persistence.
const AUTH_DATABASE = "firebaseLocalStorageDb";
const AUTH_STORE = "firebaseLocalStorage";

function clearLocalStorage(matchesKey) {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return;

    for (let index = storage.length - 1; index >= 0; index -= 1) {
      const key = storage.key(index);
      if (key && matchesKey(key)) storage.removeItem(key);
    }
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }
}

export function clearLegacyAuthStorage(app) {
  const userKey = `firebase:authUser:${app.options.apiKey}:${app.name}`;
  clearLocalStorage((key) => key === userKey);

  try {
    const request = globalThis.indexedDB?.open(AUTH_DATABASE);
    if (!request) return;

    request.onupgradeneeded = () => request.transaction?.abort();
    request.onsuccess = () => {
      const database = request.result;
      try {
        if (database.objectStoreNames.contains(AUTH_STORE)) {
          const transaction = database.transaction(AUTH_STORE, "readwrite");
          transaction.objectStore(AUTH_STORE).delete(userKey);
        }
      } catch {
        // The browser may have closed the old database.
      } finally {
        database.close();
      }
    };
  } catch {
    // Auth can start without access to legacy storage.
  }
}

export function clearLegacyFirestoreStorage(app) {
  const namespace = `firestore/${app.name}/${app.options.projectId}/`;
  const sharedPrefixes = ["clients", "mutations", "targets", "zombie"];
  const sharedKeys = ["online_state", "sequence_number", "bundle_loaded", "bundle_loaded_v2"];
  clearLocalStorage((key) =>
    sharedPrefixes.some((prefix) => key.startsWith(`firestore_${prefix}_${namespace}_`)) ||
    sharedKeys.some((name) => key === `firestore_${name}_${namespace}`),
  );

  try {
    // Keep deletion off the Firestore client queue in case an older tab holds it open.
    globalThis.indexedDB?.deleteDatabase(`${namespace}main`);
  } catch {
    // The in-memory client can start without access to IndexedDB.
  }
}
