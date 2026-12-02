// tuf-search: #levelSearchStorage #levelContext #creatorProfile
/**
 * Per-creator level search settings.
 *
 * The global /levels page keeps its own localStorage keys with no expiry.
 * Each creator profile uses a prefixed LevelContext. Those snapshots used to
 * live in sessionStorage so abandoned profiles could not pile up. They now
 * live in one localStorage blob per profile and expire a week after the last
 * visit, which is when the profile provider writes the snapshot again.
 */

const BLOB_PREFIX = 'level_search_profile:';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function localArea() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function sessionArea() {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function blobKey(prefix) {
  return `${BLOB_PREFIX}${prefix}`;
}

function readBlob(raw) {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Number.isFinite(parsed.expiresAt)) return null;
    const values = Object.create(null);
    if (parsed.values && typeof parsed.values === 'object') {
      for (const [key, value] of Object.entries(parsed.values)) {
        if (typeof value === 'string') values[key] = value;
      }
    }
    return { expiresAt: parsed.expiresAt, values };
  } catch {
    return null;
  }
}

/** Drop creator-profile snapshots whose week is over, plus unreadable blobs. */
function pruneExpiredProfileSearches(now) {
  const local = localArea();
  if (!local) return;
  const stale = [];
  try {
    for (let i = 0; i < local.length; i += 1) {
      const key = local.key(i);
      if (!key || !key.startsWith(BLOB_PREFIX)) continue;
      const blob = readBlob(local.getItem(key));
      if (!blob || blob.expiresAt <= now) stale.push(key);
    }
    for (const key of stale) local.removeItem(key);
  } catch {
    /* private mode / quota */
  }
}

function readFreshValues(prefix, now) {
  const local = localArea();
  if (!local) return null;
  try {
    const raw = local.getItem(blobKey(prefix));
    if (!raw) return null;
    const blob = readBlob(raw);
    if (!blob || blob.expiresAt <= now) {
      local.removeItem(blobKey(prefix));
      return null;
    }
    return blob.values;
  } catch {
    return null;
  }
}

function writeValues(prefix, values, now) {
  const local = localArea();
  if (!local) return;
  local.setItem(blobKey(prefix), JSON.stringify({
    expiresAt: now + WEEK_MS,
    values,
  }));
}

function takeSessionValues(keys) {
  const session = sessionArea();
  if (!session) return Object.create(null);
  const values = Object.create(null);
  for (const key of keys) {
    try {
      const value = session.getItem(key);
      if (typeof value === 'string') values[key] = value;
    } catch {
      /* ignore */
    }
  }
  return values;
}

function clearSessionKeys(keys) {
  const session = sessionArea();
  if (!session) return;
  for (const key of keys) {
    try {
      session.removeItem(key);
    } catch {
      /* ignore */
    }
  }
}

/**
 * Storage shim for LevelContext.
 * An empty prefix returns the real localStorage (global /levels page).
 * A prefix returns a getItem/setItem object backed by one expiring blob.
 * `keys` is the prefixed key list, used once to copy a tab's old session snapshot.
 */
export function createLevelSearchStorage(prefix, keys) {
  const now = Date.now();
  pruneExpiredProfileSearches(now);

  if (!prefix) return localArea() || localStorage;

  const keyList = Array.isArray(keys) ? keys : [];
  let values = readFreshValues(prefix, now);
  if (!values) {
    const migrated = takeSessionValues(keyList);
    values = migrated;
    if (Object.keys(migrated).length > 0) {
      try {
        writeValues(prefix, values, now);
        clearSessionKeys(keyList);
      } catch {
        /* leave the session copy so the next visit can retry */
      }
    }
  } else {
    clearSessionKeys(keyList);
  }

  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : null;
    },
    setItem(key, value) {
      values[key] = String(value);
      try {
        writeValues(prefix, values, Date.now());
      } catch {
        /* quota / private mode: this visit still uses the in-memory copy */
      }
    },
    removeItem(key) {
      delete values[key];
      try {
        writeValues(prefix, values, Date.now());
      } catch {
        /* ignore */
      }
    },
  };
}
