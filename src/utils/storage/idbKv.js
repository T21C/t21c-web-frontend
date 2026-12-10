// tuf-search: #idbKv #indexedDB #catalogCache
const DB_NAME = 'tuf-client-cache';
const STORE = 'kv';
const VERSION = 1;

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

function withStore(mode, run) {
  return openDb().then((db) => new Promise((resolve, reject) => {
    let settled = false;
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      try {
        db.close();
      } catch {
        /* already closing */
      }
      if (error) reject(error);
      else resolve(value);
    };
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    let value;
    tx.oncomplete = () => finish(null, value);
    tx.onerror = () => finish(tx.error || new Error('IndexedDB transaction failed'));
    const request = run(store);
    if (request) {
      request.onsuccess = () => {
        value = request.result;
      };
      request.onerror = () => finish(request.error || tx.error);
    }
  }));
}

export function idbGet(key) {
  return withStore('readonly', (store) => store.get(key));
}

export function idbSet(key, value) {
  return withStore('readwrite', (store) => store.put(value, key));
}
