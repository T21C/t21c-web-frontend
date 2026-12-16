// tuf-search: #translationHelper #channel

export const TRANSLATION_HELPER_CHANNEL = 'tuf-translate';
// Remembered switch. A missing value stays off, so opening the helper does not turn it back on.
export const TRANSLATION_HELPER_STORAGE_KEY = 'tuf-tl-helper-default';
export const TRANSLATION_HELPER_ENABLED = 'on';
const TAB_STORAGE_KEY = 'tuf-tl-tab';
const ENABLED_EVENT = 'tuf-tl-helper-change';
const MESSAGE_VERSION = 1;

export const HELLO_INTERVAL_MS = 1500;
export const HELLO_STALE_MS = 4500;

const MESSAGE_TYPES = new Set(['hello', 'ping', 'pong', 'bye', 'bundle', 'save', 'saved']);
const ROLES = new Set(['helper', 'page']);

let memoryTabId = null;

const createId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
};

export const getTranslationHelperTabId = () => {
  if (memoryTabId) return memoryTabId;

  try {
    const existing = sessionStorage.getItem(TAB_STORAGE_KEY);
    if (existing) {
      memoryTabId = existing;
      return existing;
    }
    const id = createId();
    sessionStorage.setItem(TAB_STORAGE_KEY, id);
    memoryTabId = id;
    return id;
  } catch {
    memoryTabId = createId();
    return memoryTabId;
  }
};

export const isTranslationHelperEnabled = () => {
  try {
    return localStorage.getItem(TRANSLATION_HELPER_STORAGE_KEY) === TRANSLATION_HELPER_ENABLED;
  } catch {
    return false;
  }
};

export const setTranslationHelperEnabled = (enabled) => {
  try {
    if (enabled) localStorage.setItem(TRANSLATION_HELPER_STORAGE_KEY, TRANSLATION_HELPER_ENABLED);
    else localStorage.removeItem(TRANSLATION_HELPER_STORAGE_KEY);
  } catch {
    // Storage can be unavailable in restricted browsing contexts.
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(ENABLED_EVENT));
  }
};

export const subscribeTranslationHelperEnabled = (listener) => {
  if (typeof window === 'undefined') return () => {};

  const onStorage = (event) => {
    if (event.key !== null && event.key !== TRANSLATION_HELPER_STORAGE_KEY) return;
    listener();
  };

  window.addEventListener('storage', onStorage);
  window.addEventListener(ENABLED_EVENT, listener);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(ENABLED_EVENT, listener);
  };
};

export const openTranslationHelperChannel = () => {
  if (typeof BroadcastChannel === 'undefined') return null;
  return new BroadcastChannel(TRANSLATION_HELPER_CHANNEL);
};

const message = (type, fields) => ({ v: MESSAGE_VERSION, type, ...fields });

export const createTranslationHelperHello = (role, tabId, path) => (
  message('hello', { role, tabId, path })
);

export const createTranslationHelperPing = (tabId, targetId) => (
  message('ping', { role: 'helper', tabId, targetId })
);

export const createTranslationHelperPong = (tabId, path) => (
  message('pong', { role: 'page', tabId, path })
);

export const createTranslationHelperBye = (role, tabId) => (
  message('bye', { role, tabId })
);

export const createTranslationBundle = ({ tabId, revision, language, resources }) => (
  message('bundle', { role: 'helper', tabId, revision, language, resources })
);

export const createTranslationSave = ({ tabId, fullKey, value }) => (
  message('save', { role: 'page', tabId, fullKey, value })
);

export const createTranslationSaved = ({ tabId, targetId, fullKey, ok, error = null }) => (
  message('saved', { role: 'helper', tabId, targetId, fullKey, ok, error })
);

const isPlainObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

let ipcPost = null;

export const registerTranslationIpcPost = (post) => {
  ipcPost = post;
  return () => {
    if (ipcPost === post) ipcPost = null;
  };
};

export const postTranslationIpc = (payload) => {
  if (!ipcPost) return false;
  ipcPost(payload);
  return true;
};

export const parseTranslationHelperMessage = (data) => {
  if (!data || data.v !== MESSAGE_VERSION) return null;
  if (typeof data.type !== 'string' || !MESSAGE_TYPES.has(data.type)) return null;
  if (typeof data.tabId !== 'string' || !data.tabId) return null;
  if (data.role !== undefined && !ROLES.has(data.role)) return null;
  if ((data.type === 'hello' || data.type === 'pong') && typeof data.path !== 'string') return null;
  if (data.type === 'ping' && data.targetId !== undefined && typeof data.targetId !== 'string') return null;
  if (data.type === 'bundle') {
    if (typeof data.revision !== 'number' || typeof data.language !== 'string' || !isPlainObject(data.resources)) {
      return null;
    }
  }
  if (data.type === 'save') {
    if (typeof data.fullKey !== 'string' || typeof data.value !== 'string') return null;
  }
  if (data.type === 'saved') {
    if (typeof data.targetId !== 'string' || typeof data.fullKey !== 'string' || typeof data.ok !== 'boolean') {
      return null;
    }
    if (data.error !== null && typeof data.error !== 'string') return null;
  }
  return data;
};
