// tuf-search: #CreatorListContext #creatorListContext
import React, { createContext, useState, useEffect } from 'react';
import { writePreference } from '@/utils/storage/collapsedStorage';
import {
  normalizeCreatorLeaderboardSortBy,
} from '@/utils/creatorLeaderboardSort';

const STORAGE_KEYS = {
  SORT_OPEN: 'creator_sort_open',
  FILTER_OPEN: 'creator_filter_open',
  QUERY: 'creator_query',
  SORT: 'creator_sort',
  SORT_BY: 'creator_sort_by',
  VERIFICATION_FILTER: 'creator_verification_filter',
  CREATOR_FACET_V1: 'creator_facet_v1',
  ONLY_FOLLOWING: 'creator_only_following',
  FOLLOWING_FILTER: 'creator_following_filter',
};

function loadFollowingFilter() {
  const saved = localStorage.getItem(STORAGE_KEYS.FOLLOWING_FILTER);
  // The current key wins. `creator_only_following` is a leftover boolean from
  // before this was 'no' | 'only', and must not turn the filter back on
  // after it has been saved as 'no'.
  if (saved === 'no' || saved === 'only') return saved;
  if (localStorage.getItem(STORAGE_KEYS.ONLY_FOLLOWING) === 'true') return 'only';
  return 'no';
}

const DEFAULT_CREATOR_FACET_FILTERS = {
  curationTypes: null,
  combine: 'and',
};

function loadCreatorFacetV1() {
  try {
    const r = localStorage.getItem(STORAGE_KEYS.CREATOR_FACET_V1);
    if (r) {
      const p = JSON.parse(r);
      if (p && typeof p === 'object') {
        return {
          curationTypes: p.curationTypes ?? null,
          combine: p.combine === 'or' ? 'or' : 'and',
        };
      }
    }
  } catch { /* ignore */ }
  return { ...DEFAULT_CREATOR_FACET_FILTERS };
}

export const CreatorListContext = createContext(null);

export const CreatorListContextProvider = ({ children }) => {
  /** `null` = list not loaded yet (avoids empty-state flash before first fetch). */
  const [creatorData, setCreatorData] = useState(null);
  const [displayedCreators, setDisplayedCreators] = useState(null);
  /** Last successful `count` from leaderboard API (offset 0); used to restore `hasMore` when skipping refetch on remount). */
  const [creatorListTotal, setCreatorListTotal] = useState(null);
  const [maxFields, setMaxFields] = useState({});
  const [sortOpen, setSortOpen] = useState(() => localStorage.getItem(STORAGE_KEYS.SORT_OPEN) === 'true');
  const [filterOpen, setFilterOpen] = useState(() => localStorage.getItem(STORAGE_KEYS.FILTER_OPEN) === 'true');
  const [query, setQuery] = useState(() => localStorage.getItem(STORAGE_KEYS.QUERY) || '');
  const [sort, setSort] = useState(() => localStorage.getItem(STORAGE_KEYS.SORT) || 'DESC');
  const [sortBy, setSortBy] = useState(() =>
    normalizeCreatorLeaderboardSortBy(localStorage.getItem(STORAGE_KEYS.SORT_BY)),
  );
  const [verificationFilter, setVerificationFilter] = useState(
    () => localStorage.getItem(STORAGE_KEYS.VERIFICATION_FILTER) || '',
  );
  const [creatorFacetFilters, setCreatorFacetFilters] = useState(loadCreatorFacetV1);
  const [followingFilter, setFollowingFilter] = useState(loadFollowingFilter);
  const [loading, setLoading] = useState(true);
  const [initialLoading, setInitialLoading] = useState(true);
  const [forceUpdate, setForceUpdate] = useState(false);

  useEffect(() => {
    writePreference(STORAGE_KEYS.SORT_OPEN, sortOpen);
  }, [sortOpen]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.FILTER_OPEN, filterOpen);
  }, [filterOpen]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.QUERY, query);
  }, [query]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.SORT, sort);
  }, [sort]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.SORT_BY, sortBy);
  }, [sortBy]);

  useEffect(() => {
    const fixed = normalizeCreatorLeaderboardSortBy(sortBy);
    if (fixed !== sortBy) {
      setSortBy(fixed);
    }
  }, [sortBy]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.VERIFICATION_FILTER, verificationFilter);
  }, [verificationFilter]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.CREATOR_FACET_V1, JSON.stringify(creatorFacetFilters));
  }, [creatorFacetFilters]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.FOLLOWING_FILTER, followingFilter);
    localStorage.removeItem(STORAGE_KEYS.ONLY_FOLLOWING);
  }, [followingFilter]);

  return (
    <CreatorListContext.Provider
      value={{
        creatorData,
        setCreatorData,
        displayedCreators,
        setDisplayedCreators,
        creatorListTotal,
        setCreatorListTotal,
        maxFields,
        setMaxFields,
        sortOpen,
        setSortOpen,
        filterOpen,
        setFilterOpen,
        query,
        setQuery,
        sort,
        setSort,
        sortBy,
        setSortBy,
        verificationFilter,
        setVerificationFilter,
        creatorFacetFilters,
        setCreatorFacetFilters,
        followingFilter,
        setFollowingFilter,
        loading,
        setLoading,
        initialLoading,
        setInitialLoading,
        forceUpdate,
        setForceUpdate,
      }}
    >
      {children}
    </CreatorListContext.Provider>
  );
};
