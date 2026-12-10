// tuf-search: #catalogCache #indexedDB #difficulties #tags
import { idbGet, idbSet } from './idbKv';

/** localStorage key → IndexedDB catalog name. These documents are server data, not settings. */
export const CATALOG_LOCAL_KEYS = {
  difficultyCache: 'difficulties',
  curationTypeCache: 'curationTypes',
  tagsCache: 'tags',
};

const catalogKey = (name) => `catalog:${name}`;

export async function readCatalog(name) {
  try {
    const value = await idbGet(catalogKey(name));
    return value === undefined ? null : value;
  } catch {
    return null;
  }
}

export async function writeCatalog(name, value) {
  await idbSet(catalogKey(name), value);
}

/**
 * Copy catalog JSON out of localStorage and delete it immediately.
 * The bytes are returned so the caller can put them in IndexedDB after the quota is free.
 * Corrupt values are dropped; the network refill replaces them.
 */
export function takeLocalCatalogs(storage) {
  if (!storage) return [];
  const taken = [];
  for (const [localKey, name] of Object.entries(CATALOG_LOCAL_KEYS)) {
    let raw = null;
    try {
      raw = storage.getItem(localKey);
    } catch {
      raw = null;
    }
    if (raw == null) continue;
    try {
      storage.removeItem(localKey);
    } catch {
      /* still try to parse; a later pass can remove it */
    }
    try {
      const parsed = JSON.parse(raw);
      if (parsed != null) taken.push({ name, value: parsed });
    } catch {
      /* unreadable cache is not worth keeping */
    }
  }
  return taken;
}

export async function writeCatalogBatch(entries) {
  for (const entry of entries) {
    try {
      await writeCatalog(entry.name, entry.value);
    } catch {
      /* a miss refetches from the difficulties hash check */
    }
  }
}
