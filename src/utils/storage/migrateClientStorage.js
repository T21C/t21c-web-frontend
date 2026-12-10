// tuf-search: #migrateClientStorage #localStorage #indexedDB
import { writeCatalogBatch, takeLocalCatalogs } from './catalogCache';
import {
  collapseStoredDefaults,
  dropInactiveLevelQRanges,
} from './collapsedStorage';
import {
  CREATOR_PROFILE_FIELDS,
  CREATOR_PROFILE_SETTINGS_KEY,
  PROFILE_FIELDS,
  PROFILE_SETTINGS_KEY,
  compactEntitySettingsKey,
} from './entitySettings';
import { compactLevelSearchProfiles } from '../levelSearchStorage';
import { commitRatingDrafts, rememberLocalRatingDrafts } from '../ratingDrafts';

function localArea() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function safeGet(storage, key) {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(storage, key, value) {
  try {
    storage.setItem(key, value);
  } catch {
    /* quota / private mode */
  }
}

function safeRemove(storage, key) {
  try {
    storage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/** Promote leftovers that a missing new key still reads, then delete the leftover. */
function promoteLegacyPreferences(storage) {
  const promoteFlag = (legacyKey, nextKey) => {
    if (safeGet(storage, nextKey) == null && safeGet(storage, legacyKey) === 'true') {
      safeSet(storage, nextKey, 'only');
    }
    safeRemove(storage, legacyKey);
  };
  promoteFlag('player_only_following', 'player_following_filter');
  promoteFlag('creator_only_following', 'creator_following_filter');

  if (safeGet(storage, 'rating_my_rated') == null && safeGet(storage, 'rating_hide_rated') === 'true') {
    safeSet(storage, 'rating_my_rated', 'hide');
  }
  safeRemove(storage, 'rating_hide_rated');

  if (safeGet(storage, 'rating_include_bands') == null) {
    const low = safeGet(storage, 'rating_low_diff_filter');
    if (low === 'only') {
      safeSet(storage, 'rating_include_bands', JSON.stringify({
        includeP: true, includeG: false, includeU: false,
      }));
    } else if (low === 'hide') {
      safeSet(storage, 'rating_include_bands', JSON.stringify({
        includeP: false, includeG: true, includeU: true,
      }));
    }
  }
  safeRemove(storage, 'rating_low_diff_filter');

  for (const key of ['song_verification_state', 'artist_verification_state']) {
    const value = safeGet(storage, key);
    if (value === '' || value === 'tuf_verified') safeRemove(storage, key);
  }
  for (const key of ['song_tuf_verified', 'artist_tuf_verified']) {
    if (safeGet(storage, key) !== 'true') safeRemove(storage, key);
  }
}

/**
 * Free localStorage before the app reads it.
 * Catalog JSON and rating drafts move to IndexedDB. Preferences that still
 * equal their defaults are deleted, and per-profile blobs are rewritten sparse.
 * The synchronous half finishes before this function returns a promise, so a
 * slow database cannot put the old text back.
 */
export function beginClientStorageMigration() {
  const storage = localArea();
  if (!storage) return Promise.resolve();

  let catalogs = [];
  try {
    catalogs = takeLocalCatalogs(storage);
    rememberLocalRatingDrafts(storage);
    promoteLegacyPreferences(storage);
    collapseStoredDefaults(storage);
    dropInactiveLevelQRanges(storage);
    compactLevelSearchProfiles(storage, Date.now());
    compactEntitySettingsKey(storage, PROFILE_SETTINGS_KEY, PROFILE_FIELDS);
    compactEntitySettingsKey(storage, CREATOR_PROFILE_SETTINGS_KEY, CREATOR_PROFILE_FIELDS);
  } catch (error) {
    console.error('Failed to compact local storage', error);
  }

  return Promise.all([
    writeCatalogBatch(catalogs),
    commitRatingDrafts(),
  ]).then(() => {});
}
