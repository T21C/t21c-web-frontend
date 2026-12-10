// tuf-search: #levelSearchStorage #levelContext #creatorProfile
/**
 * Level list settings.
 *
 * The global /levels page keeps one localStorage key per field, and only when
 * the value differs from the default. Each creator profile keeps one blob for
 * a week after the last visit. The blob stores short codes for those same
 * non-default fields. Opening a profile that was never customized stores nothing.
 * At most LEVEL_PROFILE_CAP creator blobs are kept.
 */

import { LEVEL_FIELDS } from './storage/preferenceDefaults';

const BLOB_PREFIX = 'level_search_profile:';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
export const LEVEL_PROFILE_CAP = 32;

const FIELD_BY_SUFFIX = new Map(LEVEL_FIELDS.map((field) => [field.suffix, field]));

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

function suffixOf(key, prefix) {
  if (prefix && key.startsWith(prefix)) return key.slice(prefix.length);
  return key;
}

function unpack(value) {
  if (value == null) return null;
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

function packText(text) {
  if (text.length >= 2 && (text[0] === '{' || text[0] === '[')) {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      /* keep the original string */
    }
  }
  return text;
}

function defaultText(suffix, override) {
  if (override !== undefined) return String(override);
  const field = FIELD_BY_SUFFIX.get(suffix);
  return field && field.def != null ? field.def : undefined;
}

/** Q ranges only matter while the slider is on. */
function dropInactiveQ(fields) {
  if (unpack(fields.qv) === 'true') return fields;
  delete fields.qr;
  delete fields.qd;
  return fields;
}

function fieldsFromLegacyValues(values, prefix) {
  const fields = {};
  for (const [key, value] of Object.entries(values || {})) {
    if (typeof value !== 'string') continue;
    const suffix = suffixOf(key, prefix);
    const field = FIELD_BY_SUFFIX.get(suffix);
    if (!field) continue;
    if (field.def != null && value === field.def) continue;
    fields[field.code] = packText(value);
  }
  return dropInactiveQ(fields);
}

function readStoredFields(raw, prefix) {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.v === 2 && parsed.d && typeof parsed.d === 'object' && Number.isFinite(parsed.e)) {
      return { expiresAt: parsed.e, fields: dropInactiveQ({ ...parsed.d }) };
    }
    if (!Number.isFinite(parsed.expiresAt)) return null;
    return {
      expiresAt: parsed.expiresAt,
      fields: fieldsFromLegacyValues(parsed.values, prefix),
    };
  } catch {
    return null;
  }
}

function serializeBlob(expiresAt, fields) {
  const kept = dropInactiveQ({ ...fields });
  if (Object.keys(kept).length === 0) return null;
  return JSON.stringify({ v: 2, e: expiresAt, d: kept });
}

function listBlobKeys(storage) {
  const keys = [];
  try {
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key && key.startsWith(BLOB_PREFIX)) keys.push(key);
    }
  } catch {
    /* private mode */
  }
  return keys;
}

/**
 * Rewrite every creator snapshot in place: drop defaults, drop expired blobs,
 * and keep the most recently visited profiles.
 */
export function compactLevelSearchProfiles(storage, now = Date.now()) {
  if (!storage) return;
  const ranked = [];
  for (const key of listBlobKeys(storage)) {
    const prefix = key.slice(BLOB_PREFIX.length);
    let raw = null;
    try {
      raw = storage.getItem(key);
    } catch {
      continue;
    }
    const stored = raw ? readStoredFields(raw, prefix) : null;
    if (!stored || stored.expiresAt <= now) {
      try {
        storage.removeItem(key);
      } catch {
        /* ignore */
      }
      continue;
    }
    const next = serializeBlob(stored.expiresAt, stored.fields);
    try {
      if (!next) {
        storage.removeItem(key);
      } else if (next !== raw) {
        // Replace by removing first. A full origin can reject setItem while the old value still counts.
        storage.removeItem(key);
        storage.setItem(key, next);
      }
    } catch {
      /* this profile's snapshot is dropped if the smaller copy cannot be written */
    }
    if (next) ranked.push({ key, expiresAt: stored.expiresAt });
  }
  ranked.sort((a, b) => b.expiresAt - a.expiresAt || a.key.localeCompare(b.key));
  for (const extra of ranked.slice(LEVEL_PROFILE_CAP)) {
    try {
      storage.removeItem(extra.key);
    } catch {
      /* ignore */
    }
  }
}

function remember(storage, key, text) {
  try {
    storage.setItem(key, text);
    return true;
  } catch {
    try {
      storage.removeItem(key);
    } catch {
      /* ignore */
    }
    compactLevelSearchProfiles(storage, Date.now());
    try {
      storage.setItem(key, text);
      return true;
    } catch {
      return false;
    }
  }
}

function createGlobalStorage(backing) {
  return {
    getItem(key) {
      try {
        return backing.getItem(key);
      } catch {
        return null;
      }
    },
    setItem(key, value, defaultOverride) {
      const text = String(value);
      const suffix = suffixOf(key, '');
      const def = defaultText(suffix, defaultOverride);
      if (def !== undefined && text === def) {
        this.removeItem(key);
        if (suffix === 'level_q_slider_visible') {
          this.removeItem('level_slider_q_range');
          this.removeItem('level_slider_q_range_drag');
        }
        return;
      }
      remember(backing, key, text);
      if (suffix === 'level_q_slider_visible' && text !== 'true') {
        this.removeItem('level_slider_q_range');
        this.removeItem('level_slider_q_range_drag');
      }
    },
    removeItem(key) {
      try {
        backing.removeItem(key);
      } catch {
        /* ignore */
      }
    },
  };
}

function createProfileStorage(backing, prefix, keyList, now) {
  const keyName = blobKey(prefix);
  let expiresAt = now + WEEK_MS;
  let fields = {};
  try {
    const raw = backing.getItem(keyName);
    const stored = raw ? readStoredFields(raw, prefix) : null;
    if (stored && stored.expiresAt > now) {
      expiresAt = stored.expiresAt;
      fields = stored.fields;
    } else if (raw) {
      backing.removeItem(keyName);
    }
  } catch {
    fields = {};
  }

  const write = (nextExpiry) => {
    expiresAt = nextExpiry;
    const text = serializeBlob(expiresAt, fields);
    if (!text) {
      try {
        backing.removeItem(keyName);
      } catch {
        /* ignore */
      }
      return;
    }
    remember(backing, keyName, text);
  };

  if (Object.keys(fields).length === 0) {
    const session = sessionArea();
    if (session) {
      for (const key of keyList) {
        try {
          const value = session.getItem(key);
          if (typeof value === 'string') {
            const suffix = suffixOf(key, prefix);
            const field = FIELD_BY_SUFFIX.get(suffix);
            if (field && !(field.def != null && value === field.def)) {
              fields[field.code] = packText(value);
            }
          }
        } catch {
          /* ignore */
        }
      }
      fields = dropInactiveQ(fields);
      if (Object.keys(fields).length > 0) write(now + WEEK_MS);
      for (const key of keyList) {
        try {
          session.removeItem(key);
        } catch {
          /* ignore */
        }
      }
    }
  } else {
    const session = sessionArea();
    if (session) {
      for (const key of keyList) {
        try {
          session.removeItem(key);
        } catch {
          /* ignore */
        }
      }
    }
  }

  return {
    getItem(key) {
      const field = FIELD_BY_SUFFIX.get(suffixOf(key, prefix));
      if (!field || !Object.prototype.hasOwnProperty.call(fields, field.code)) return null;
      return unpack(fields[field.code]);
    },
    setItem(key, value, defaultOverride) {
      const suffix = suffixOf(key, prefix);
      const field = FIELD_BY_SUFFIX.get(suffix);
      if (!field) return;
      const text = String(value);
      const def = defaultText(suffix, defaultOverride);
      if (def !== undefined && text === def) delete fields[field.code];
      else fields[field.code] = packText(text);
      if (suffix === 'level_q_slider_visible' && text !== 'true') {
        delete fields.qr;
        delete fields.qd;
      }
      write(Date.now() + WEEK_MS);
    },
    removeItem(key) {
      const field = FIELD_BY_SUFFIX.get(suffixOf(key, prefix));
      if (!field) return;
      delete fields[field.code];
      write(Date.now() + WEEK_MS);
    },
  };
}

/**
 * Storage shim for LevelContext.
 * An empty prefix collapses defaults on the real localStorage keys.
 * A prefix returns one expiring blob of non-default fields.
 * `keys` is the prefixed key list, used once to copy a tab's old session snapshot.
 */
export function createLevelSearchStorage(prefix, keys) {
  const now = Date.now();
  const backing = localArea();
  if (!backing) {
    return createGlobalStorage({
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
      length: 0,
      key: () => null,
    });
  }
  compactLevelSearchProfiles(backing, now);
  if (!prefix) return createGlobalStorage(backing);
  const keyList = Array.isArray(keys) ? keys : [];
  return createProfileStorage(backing, prefix, keyList, now);
}
