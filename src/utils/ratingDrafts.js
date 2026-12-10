// tuf-search: #ratingDrafts #rating #draft
import { idbGet, idbSet } from './storage/idbKv';

const STORAGE_KEY = 'tuf.ratingDrafts';
const IDB_KEY = 'ratingDrafts';
const TTL_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * @typedef {object} RatingDraft
 * @property {string} rating
 * @property {string} comment
 * @property {number} viewDurationSeconds
 * @property {number} savedAt
 */

/** In-memory copy so reads stay synchronous after the boot migration. `null` means not loaded. */
let memory = null;
let writeSerial = 0;

function parseStore(raw) {
  if (!raw || typeof raw !== 'string') {
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
    return {};
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed;
  } catch {
    return {};
  }
}

function readLocal() {
  try {
    return parseStore(localStorage.getItem(STORAGE_KEY));
  } catch {
    return {};
  }
}

function readAll() {
  if (memory == null) memory = readLocal();
  return memory;
}

function localBackup(store) {
  try {
    if (!store || Object.keys(store).length === 0) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* quota / private mode */
  }
}

function clearLocal() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/** @param {Record<string, Record<string, RatingDraft>>} store */
function writeAll(store) {
  memory = store;
  const serial = writeSerial + 1;
  writeSerial = serial;
  const snapshot = store;
  idbSet(IDB_KEY, snapshot).then(() => {
    if (serial !== writeSerial) return;
    clearLocal();
  }).catch(() => {
    if (serial !== writeSerial) return;
    localBackup(snapshot);
  });
}

function mergeDraftStores(left, right) {
  const out = {};
  for (const source of [left, right]) {
    if (!source || typeof source !== 'object' || Array.isArray(source)) continue;
    for (const [userId, drafts] of Object.entries(source)) {
      if (!drafts || typeof drafts !== 'object' || Array.isArray(drafts)) continue;
      if (!out[userId]) out[userId] = {};
      for (const [ratingId, draft] of Object.entries(drafts)) {
        const previous = out[userId][ratingId];
        const savedAt = Number(draft?.savedAt) || 0;
        if (!previous || savedAt >= (Number(previous.savedAt) || 0)) {
          out[userId][ratingId] = draft;
        }
      }
    }
  }
  return out;
}

/**
 * Drop expired drafts across all users. Mutates `store` and reports whether it changed.
 * @param {Record<string, Record<string, RatingDraft>>} store
 * @param {number} [now=Date.now()]
 * @returns {boolean}
 */
function pruneExpired(store, now = Date.now()) {
  let changed = false;
  for (const userId of Object.keys(store)) {
    const userDrafts = store[userId];
    if (!userDrafts || typeof userDrafts !== 'object') {
      delete store[userId];
      changed = true;
      continue;
    }
    for (const ratingId of Object.keys(userDrafts)) {
      const draft = userDrafts[ratingId];
      const savedAt = Number(draft?.savedAt);
      if (!draft || !Number.isFinite(savedAt) || now - savedAt > TTL_MS) {
        delete userDrafts[ratingId];
        changed = true;
      }
    }
    if (Object.keys(userDrafts).length === 0) {
      delete store[userId];
      changed = true;
    }
  }
  return changed;
}

/**
 * Take any localStorage drafts into memory and delete the local copy.
 * IndexedDB commit happens after this so the quota is free first.
 * @param {Storage} storage
 */
export function rememberLocalRatingDrafts(storage) {
  let raw = null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    raw = null;
  }
  const parsed = parseStore(raw);
  memory = memory == null ? parsed : mergeDraftStores(memory, parsed);
  pruneExpired(memory);
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/** Merge the in-memory drafts with IndexedDB and keep them there. */
export async function commitRatingDrafts() {
  const serialAtStart = writeSerial;
  try {
    const existing = parseStore(await idbGet(IDB_KEY));
    if (writeSerial !== serialAtStart) return;
    const merged = mergeDraftStores(existing, memory || {});
    pruneExpired(merged);
    memory = merged;
    await idbSet(IDB_KEY, merged);
    if (writeSerial === serialAtStart) clearLocal();
  } catch {
    if (memory && Object.keys(memory).length > 0) localBackup(memory);
  }
}

/**
 * @param {unknown} userId
 * @param {unknown} ratingId
 * @returns {RatingDraft | null}
 */
export function getRatingDraft(userId, ratingId) {
  if (userId == null || ratingId == null) return null;
  const store = readAll();
  if (pruneExpired(store)) writeAll(store);
  const draft = store[String(userId)]?.[String(ratingId)];
  if (!draft || typeof draft !== 'object') return null;
  return {
    rating: typeof draft.rating === 'string' ? draft.rating : '',
    comment: typeof draft.comment === 'string' ? draft.comment : '',
    viewDurationSeconds: Math.max(0, Math.floor(Number(draft.viewDurationSeconds) || 0)),
    savedAt: Number(draft.savedAt) || 0,
  };
}

/**
 * @param {unknown} userId
 * @param {unknown} ratingId
 * @returns {boolean}
 */
export function hasRatingDraft(userId, ratingId) {
  return getRatingDraft(userId, ratingId) != null;
}

/**
 * @param {unknown} userId
 * @param {unknown} ratingId
 * @param {{ rating?: string, comment?: string, viewDurationSeconds?: number }} payload
 */
export function setRatingDraft(userId, ratingId, payload) {
  if (userId == null || ratingId == null) return;
  const store = readAll();
  pruneExpired(store);
  const uid = String(userId);
  const rid = String(ratingId);
  if (!store[uid]) store[uid] = {};
  store[uid][rid] = {
    rating: typeof payload?.rating === 'string' ? payload.rating : '',
    comment: typeof payload?.comment === 'string' ? payload.comment : '',
    viewDurationSeconds: Math.max(0, Math.floor(Number(payload?.viewDurationSeconds) || 0)),
    savedAt: Date.now(),
  };
  writeAll(store);
}

/**
 * @param {unknown} userId
 * @param {unknown} ratingId
 */
export function clearRatingDraft(userId, ratingId) {
  if (userId == null || ratingId == null) return;
  const store = readAll();
  pruneExpired(store);
  const uid = String(userId);
  const rid = String(ratingId);
  if (store[uid]) {
    delete store[uid][rid];
    if (Object.keys(store[uid]).length === 0) delete store[uid];
  }
  writeAll(store);
}
