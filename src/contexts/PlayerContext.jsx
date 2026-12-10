// tuf-search: #PlayerContext #playerContext
import React, { createContext, useState, useEffect } from 'react';
import { writePreference } from '@/utils/storage/collapsedStorage';

const STORAGE_KEYS = {
  FILTER_OPEN: 'player_filter_open',
  SORT_OPEN: 'player_sort_open',
  QUERY: 'player_query',
  SORT: 'player_sort',
  SORT_BY: 'player_sort_by',
  SHOW_BANNED: 'player_show_banned',
  FLAG_FILTER: 'player_flag_filter',
  FILTERS: 'player_filters',
  COUNTRY: 'player_country',
  ONLY_FOLLOWING: 'player_only_following',
  FOLLOWING_FILTER: 'player_following_filter',
};

const VALID_FLAG_FIELDS = new Set(['isBanned', 'isSubmissionsPaused', 'isRatingBanned']);
const VALID_FLAG_MODES = new Set(['show', 'hide', 'only']);

function loadFollowingFilter() {
  const saved = localStorage.getItem(STORAGE_KEYS.FOLLOWING_FILTER);
  // The current key wins. `player_only_following` is a leftover boolean from
  // before this was 'no' | 'only', and must not turn the filter back on
  // after it has been saved as 'no'.
  if (saved === 'no' || saved === 'only') return saved;
  if (localStorage.getItem(STORAGE_KEYS.ONLY_FOLLOWING) === 'true') return 'only';
  return 'no';
}

function sanitizeFilters(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const next = { ...raw };
  if (!Object.prototype.hasOwnProperty.call(next, 'rankedScoreRank')) {
    return next;
  }
  const range = next.rankedScoreRank;
  if (!Array.isArray(range) || range.length < 2) {
    delete next.rankedScoreRank;
    return next;
  }
  const min = Math.floor(Number(range[0]));
  const max = Math.floor(Number(range[1]));
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    delete next.rankedScoreRank;
    return next;
  }
  const lo = Math.max(1, Math.min(min, max));
  const hi = Math.max(lo, min, max);
  next.rankedScoreRank = [lo, hi];
  return next;
}

function loadPlayerFlagFilter() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.FLAG_FILTER);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (
        parsed &&
        VALID_FLAG_FIELDS.has(parsed.field) &&
        VALID_FLAG_MODES.has(parsed.mode)
      ) {
        return parsed;
      }
    }
  } catch (e) {
    // fall through to legacy migration
  }

  const legacyMode = localStorage.getItem(STORAGE_KEYS.SHOW_BANNED);
  return {
    field: 'isBanned',
    mode: VALID_FLAG_MODES.has(legacyMode) ? legacyMode : 'hide',
  };
}

export const PlayerContext = createContext();

export const PlayerContextProvider = ({ children }) => {
  /** `null` = leaderboard list never loaded (LeaderboardPage shows loader). */
  const [playerData, setPlayerData] = useState(null);
  const [displayedPlayers, setDisplayedPlayers] = useState(null);
  /** Last `count` from leaderboard API at offset 0; restores infinite-scroll `hasMore` when remounting without refetch. */
  const [leaderboardListTotal, setLeaderboardListTotal] = useState(null);
  const [maxFields, setMaxFields] = useState({});
  const [filters, setFilters] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.FILTERS);
      return saved ? sanitizeFilters(JSON.parse(saved)) : {};
    } catch (e) {
      return {};
    }
  });
  const [filterOpen, setFilterOpen] = useState(() => localStorage.getItem(STORAGE_KEYS.FILTER_OPEN) === 'true');
  const [sortOpen, setSortOpen] = useState(() => localStorage.getItem(STORAGE_KEYS.SORT_OPEN) === 'true');
  const [query, setQuery] = useState(() => localStorage.getItem(STORAGE_KEYS.QUERY) || '');
  const [sort, setSort] = useState(() => localStorage.getItem(STORAGE_KEYS.SORT) || 'DESC');
  const [sortBy, setSortBy] = useState(() => localStorage.getItem(STORAGE_KEYS.SORT_BY) || 'rankedScore');
  const [playerFlagFilter, setPlayerFlagFilter] = useState(loadPlayerFlagFilter);
  const [loading, setLoading] = useState(true);
  const [initialLoading, setInitialLoading] = useState(true);
  const [forceUpdate, setForceUpdate] = useState(false);
  const [country, setCountry] = useState(() => localStorage.getItem(STORAGE_KEYS.COUNTRY) || '');
  const [followingFilter, setFollowingFilter] = useState(loadFollowingFilter);

  useEffect(() => {
    writePreference(STORAGE_KEYS.FILTER_OPEN, filterOpen);
  }, [filterOpen]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.SORT_OPEN, sortOpen);
  }, [sortOpen]);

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
    writePreference(STORAGE_KEYS.FLAG_FILTER, JSON.stringify(playerFlagFilter));
  }, [playerFlagFilter]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.FILTERS, JSON.stringify(filters));
  }, [filters]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.COUNTRY, country);
  }, [country]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.FOLLOWING_FILTER, followingFilter);
    localStorage.removeItem(STORAGE_KEYS.ONLY_FOLLOWING);
  }, [followingFilter]);

  return (
    <PlayerContext.Provider
      value={{
        playerData,
        setPlayerData,
        displayedPlayers,
        setDisplayedPlayers,
        leaderboardListTotal,
        setLeaderboardListTotal,
        filterOpen,
        setFilterOpen,
        sortOpen,
        setSortOpen,
        query,
        setQuery,
        sort,
        setSort,
        sortBy,
        setSortBy,
        playerFlagFilter,
        setPlayerFlagFilter,
        loading,
        setLoading,
        initialLoading,
        setInitialLoading,
        forceUpdate,
        setForceUpdate,
        maxFields,
        setMaxFields,
        filters,
        setFilters,
        country,
        setCountry,
        followingFilter,
        setFollowingFilter,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
};
