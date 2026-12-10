// tuf-search: #RatingFilterContext #ratingFilterContext
import { createContext, useContext, useState, useEffect } from 'react';
import { writePreference } from '@/utils/storage/collapsedStorage';

const RatingFilterContext = createContext();

export const useRatingFilter = () => {
  const context = useContext(RatingFilterContext);
  if (!context) {
    throw new Error('useRatingFilter must be used within a RatingFilterProvider');
  }
  return context;
};

const STORAGE_KEYS = {
  SORT_ORDER: 'rating_sort_order',
  HIDE_RATED: 'rating_hide_rated',
  MY_RATED: 'rating_my_rated',
  LOW_DIFF_FILTER: 'rating_low_diff_filter',
  INCLUDE_BANDS: 'rating_include_bands',
  RANK_STATE: 'rating_rank_state',
  SORT_TYPE: 'rating_sort_type',
  SEARCH_QUERY: 'rating_search_query',
  DETAILED_VIEW: 'rating_detailed_view',
  RATING_FLOW: 'rating_flow',
  SHOW_REFERENCES: 'rating_show_references',
  SHOW_RATER_MANAGEMENT: 'rating_show_rater_management',
  SHOW_HELP: 'rating_show_help'
};

const DEFAULT_INCLUDE_BANDS = { includeP: true, includeG: true, includeU: true };

function readIncludeBands() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.INCLUDE_BANDS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          includeP: parsed.includeP !== false,
          includeG: parsed.includeG !== false,
          includeU: parsed.includeU !== false,
        };
      }
    }
  } catch {
    // fall through to legacy lowDiff
  }
  const lowDiff = localStorage.getItem(STORAGE_KEYS.LOW_DIFF_FILTER);
  if (lowDiff === 'only') return { includeP: true, includeG: false, includeU: false };
  if (lowDiff === 'hide') return { includeP: false, includeG: true, includeU: true };
  return { ...DEFAULT_INCLUDE_BANDS };
}

const MY_RATED_STATES = ['show', 'hide', 'only'];

const RANK_STATE_VALUES = ['all', 'rankable', 'ratingOff'];

function readRankStateFilter() {
  const stored = localStorage.getItem(STORAGE_KEYS.RANK_STATE);
  return RANK_STATE_VALUES.includes(stored) ? stored : 'all';
}

function readMyRatedFilter() {
  const stored = localStorage.getItem(STORAGE_KEYS.MY_RATED);
  if (MY_RATED_STATES.includes(stored)) return stored;
  if (localStorage.getItem(STORAGE_KEYS.HIDE_RATED) === 'true') return 'hide';
  return 'show';
}

export const RatingFilterProvider = ({ children }) => {
  const [sortOrder, setSortOrder] = useState(() => localStorage.getItem(STORAGE_KEYS.SORT_ORDER) || 'ASC');
  const [myRatedFilter, setMyRatedFilter] = useState(readMyRatedFilter);
  const [includeBands, setIncludeBands] = useState(readIncludeBands);
  const [rankStateFilter, setRankStateFilter] = useState(readRankStateFilter);
  const [sortType, setSortType] = useState(() => localStorage.getItem(STORAGE_KEYS.SORT_TYPE) || 'ratings');
  const [searchQuery, setSearchQuery] = useState(() => localStorage.getItem(STORAGE_KEYS.SEARCH_QUERY) || '');
  const [showDetailedView, setShowDetailedView] = useState(() => localStorage.getItem(STORAGE_KEYS.DETAILED_VIEW) === 'true');
  const [ratingFlow, setRatingFlow] = useState(() => {
    const stored = Number(localStorage.getItem(STORAGE_KEYS.RATING_FLOW));
    return stored === 2 || stored === 3 ? stored : 1;
  });
  const [showReferences, setShowReferences] = useState(() => localStorage.getItem(STORAGE_KEYS.SHOW_REFERENCES) === 'true');
  const [showRaterManagement, setShowRaterManagement] = useState(() => localStorage.getItem(STORAGE_KEYS.SHOW_RATER_MANAGEMENT) === 'true');
  const [showHelpPopup, setShowHelpPopup] = useState(() => localStorage.getItem(STORAGE_KEYS.SHOW_HELP) === 'true');

  useEffect(() => {
    writePreference(STORAGE_KEYS.SORT_ORDER, sortOrder);
  }, [sortOrder]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.MY_RATED, myRatedFilter);
  }, [myRatedFilter]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.INCLUDE_BANDS, JSON.stringify(includeBands));
  }, [includeBands]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.RANK_STATE, rankStateFilter);
  }, [rankStateFilter]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.SORT_TYPE, sortType);
  }, [sortType]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.SEARCH_QUERY, searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.DETAILED_VIEW, showDetailedView);
  }, [showDetailedView]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.RATING_FLOW, String(ratingFlow));
  }, [ratingFlow]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.SHOW_REFERENCES, showReferences);
  }, [showReferences]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.SHOW_RATER_MANAGEMENT, showRaterManagement);
  }, [showRaterManagement]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.SHOW_HELP, showHelpPopup);
  }, [showHelpPopup]);

  const value = {
    sortOrder,
    myRatedFilter,
    includeP: includeBands.includeP,
    includeG: includeBands.includeG,
    includeU: includeBands.includeU,
    rankStateFilter,
    sortType,
    searchQuery,
    showDetailedView,
    ratingFlow,
    showReferences,
    showRaterManagement,
    showHelpPopup,
    setSortOrder,
    setMyRatedFilter,
    setIncludeBands,
    setRankStateFilter,
    setSortType,
    setSearchQuery,
    setShowDetailedView,
    setRatingFlow,
    setShowReferences,
    setShowRaterManagement,
    setShowHelpPopup
  };

  return (
    <RatingFilterContext.Provider value={value}>
      {children}
    </RatingFilterContext.Provider>
  );
}; 