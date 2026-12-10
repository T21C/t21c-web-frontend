// tuf-search: #collapsedStorage #localStorage #preferences
import { PREFERENCE_DEFAULTS } from './preferenceDefaults';

export function storageText(value) {
  if (typeof value === 'string') return value;
  if (value == null) return '';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

function areaOf(storage) {
  if (storage) return storage;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Remove the key when `value` is the known default; otherwise store its text form. */
export function writePreference(key, value, storage) {
  const area = areaOf(storage);
  if (!area) return;
  const text = storageText(value);
  const known = Object.prototype.hasOwnProperty.call(PREFERENCE_DEFAULTS, key);
  try {
    if (known && text === PREFERENCE_DEFAULTS[key]) area.removeItem(key);
    else area.setItem(key, text);
  } catch {
    /* quota / private mode */
  }
}

/** Like writePreference, with a caller-supplied default (ranges that depend on loaded data). */
export function writeCollapsed(key, value, defaultValue, storage) {
  const area = areaOf(storage);
  if (!area) return;
  const text = storageText(value);
  try {
    if (text === storageText(defaultValue)) area.removeItem(key);
    else area.setItem(key, text);
  } catch {
    /* quota / private mode */
  }
}

/** Delete saved preferences that already equal their default. */
export function collapseStoredDefaults(storage) {
  if (!storage) return;
  for (const [key, def] of Object.entries(PREFERENCE_DEFAULTS)) {
    let current = null;
    try {
      current = storage.getItem(key);
    } catch {
      continue;
    }
    if (current !== def) continue;
    try {
      storage.removeItem(key);
    } catch {
      /* ignore */
    }
  }
}

/** Q-name lists are unused while the Q slider is off, and they are the bulky copy. */
export function dropInactiveLevelQRanges(storage) {
  if (!storage) return;
  let visible = null;
  try {
    visible = storage.getItem('level_q_slider_visible');
  } catch {
    return;
  }
  if (visible === 'true') return;
  try {
    storage.removeItem('level_slider_q_range');
    storage.removeItem('level_slider_q_range_drag');
  } catch {
    /* ignore */
  }
}
