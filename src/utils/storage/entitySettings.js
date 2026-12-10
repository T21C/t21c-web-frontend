// tuf-search: #entitySettings #profileSettings #creatorProfile
export const PROFILE_SETTINGS_KEY = 'profile_settings';
export const CREATOR_PROFILE_SETTINGS_KEY = 'creator_profile_settings';
export const ENTITY_SETTINGS_CAP = 64;

export const PROFILE_FIELDS = [
  { code: 'q', name: 'searchQuery', def: '' },
  { code: 's', name: 'sortType', def: 'score' },
  { code: 'o', name: 'sortOrder', def: 'DESC' },
];

export const CREATOR_PROFILE_FIELDS = [
  { code: 'q', name: 'searchQuery', def: '' },
  { code: 's', name: 'sortType', def: 'RECENT_DESC' },
  { code: 'o', name: 'sortOrder', def: 'DESC' },
];

function parseRaw(raw) {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function fieldText(entry, field) {
  if (entry[field.name] != null && entry[field.name] !== '') return String(entry[field.name]);
  if (entry[field.code] != null && entry[field.code] !== '') return String(entry[field.code]);
  return field.def;
}

/**
 * Expand a compact or legacy per-id map into the shape the profile contexts use.
 * All-default rows are dropped.
 */
export function readEntitySettings(raw, fields) {
  const parsed = parseRaw(raw);
  if (!parsed) return {};
  const source = parsed.v === 2 && parsed.p && typeof parsed.p === 'object' ? parsed.p : parsed;
  const map = {};
  for (const [id, entry] of Object.entries(source)) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const row = { touchedAt: Number(entry.t ?? entry.touchedAt) || 0 };
    let custom = false;
    for (const field of fields) {
      const text = fieldText(entry, field);
      row[field.name] = text;
      if (text !== field.def) custom = true;
    }
    if (!custom) continue;
    map[id] = row;
  }
  return map;
}

/** @returns {object | null} compact document, or null when nothing custom remains */
export function serializeEntitySettings(map, fields) {
  const ranked = [];
  for (const [id, entry] of Object.entries(map || {})) {
    if (!entry || typeof entry !== 'object') continue;
    const packed = {};
    let custom = false;
    for (const field of fields) {
      const text = entry[field.name] == null ? field.def : String(entry[field.name]);
      if (text !== field.def) {
        packed[field.code] = text;
        custom = true;
      }
    }
    if (!custom) continue;
    const touchedAt = Number(entry.touchedAt) || 0;
    if (touchedAt) packed.t = touchedAt;
    ranked.push({ id, packed, touchedAt });
  }
  ranked.sort((a, b) => b.touchedAt - a.touchedAt || String(b.id).localeCompare(String(a.id)));
  const kept = ranked.slice(0, ENTITY_SETTINGS_CAP);
  if (kept.length === 0) return null;
  const people = {};
  for (const item of kept) people[item.id] = item.packed;
  return { v: 2, p: people };
}

export function writeEntitySettings(storage, key, map, fields) {
  if (!storage) return;
  const compact = serializeEntitySettings(map, fields);
  try {
    if (!compact) {
      storage.removeItem(key);
      return;
    }
    const text = JSON.stringify(compact);
    try {
      storage.setItem(key, text);
    } catch {
      storage.removeItem(key);
      storage.setItem(key, text);
    }
  } catch {
    /* quota / private mode */
  }
}

export function compactEntitySettingsKey(storage, key, fields) {
  if (!storage) return;
  let raw = null;
  try {
    raw = storage.getItem(key);
  } catch {
    return;
  }
  if (raw == null) return;
  writeEntitySettings(storage, key, readEntitySettings(raw, fields), fields);
}
