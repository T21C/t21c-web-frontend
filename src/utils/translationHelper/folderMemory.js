// tuf-search: #translationHelper #folderMemory

const DB_NAME = 'tuf-translation-helper';
const STORE = 'handles';
const KEY = 'languageFolder';

const canUseMemory = () => typeof indexedDB !== 'undefined';

const withStore = (mode, run) => new Promise((resolve, reject) => {
  if (!canUseMemory()) {
    resolve(null);
    return;
  }
  const open = indexedDB.open(DB_NAME, 1);
  open.onupgradeneeded = () => {
    const db = open.result;
    if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
  };
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const db = open.result;
    const tx = db.transaction(STORE, mode);
    let value = null;
    tx.oncomplete = () => {
      db.close();
      resolve(value);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
    const request = run(tx.objectStore(STORE));
    if (request && typeof request.onsuccess !== 'undefined') {
      request.onsuccess = () => {
        value = request.result ?? null;
      };
      request.onerror = () => reject(request.error);
    }
  };
});

export const saveTranslationFolderHandle = async (handle) => {
  if (!handle) return;
  try {
    await withStore('readwrite', (store) => store.put(handle, KEY));
  } catch {
    // Private mode and some browsers cannot store file handles.
  }
};

export const loadTranslationFolderHandle = async () => {
  try {
    const handle = await withStore('readonly', (store) => store.get(KEY));
    return handle && handle.kind === 'directory' ? handle : null;
  } catch {
    return null;
  }
};

export const clearTranslationFolderHandle = async () => {
  try {
    await withStore('readwrite', (store) => store.delete(KEY));
  } catch {
    // Ignore; the next pick overwrites the stored handle.
  }
};

export const getFolderPermission = async (handle, mode = 'readwrite') => {
  if (!handle) return 'denied';
  if (typeof handle.queryPermission !== 'function') return 'granted';
  try {
    return await handle.queryPermission({ mode });
  } catch {
    return 'denied';
  }
};

export const requestFolderPermission = async (handle, mode = 'readwrite') => {
  if (!handle) return 'denied';
  if (typeof handle.requestPermission !== 'function') return 'granted';
  try {
    return await handle.requestPermission({ mode });
  } catch {
    return 'denied';
  }
};

export const pickTranslationFolder = async (startIn) => {
  if (typeof window.showDirectoryPicker !== 'function') {
    const error = new Error('unsupported');
    error.name = 'NotSupportedError';
    throw error;
  }
  const options = {
    id: 'tuf-translation-folder',
    mode: 'readwrite',
  };
  try {
    return await window.showDirectoryPicker(startIn ? { ...options, startIn } : options);
  } catch (error) {
    if (error?.name === 'AbortError' || !startIn) throw error;
    return window.showDirectoryPicker(options);
  }
};
