// tuf-search: #PassContext #passContext
import React, { createContext, useState, useEffect } from 'react';
import { writeCollapsed, writePreference } from '@/utils/storage/collapsedStorage';
import { useDifficultyContext } from './DifficultyContext';

const STORAGE_KEYS = {
  FILTER_OPEN: 'pass_filter_open',
  SORT_OPEN: 'pass_sort_open',
  QUERY: 'pass_query',
  SORT: 'pass_sort',
  DELETED_FILTER: 'pass_deleted_filter',
  LOW_FILTER_DIFF: 'pass_low_filter_diff',
  HIGH_FILTER_DIFF: 'pass_high_filter_diff',
  SLIDER_RANGE: 'pass_slider_range',
  KEY_FLAG: 'pass_key_flag',
  WF_FILTER: 'pass_wf_filter',
  ADOFAI_VERSION_FILTER: 'pass_adofai_version_filter',
  WRONG_JUDGEMENT_FILTER: 'pass_wrong_judgement_filter',
  FACET_V1: 'pass_facet_v1',
};

function loadPassFacetV1() {
  try {
    const r = localStorage.getItem(STORAGE_KEYS.FACET_V1);
    if (r) {
      const p = JSON.parse(r);
      if (p && typeof p === 'object') {
        return {
          tags: p.tags ?? null,
          combine: 'and',
        };
      }
    }
  } catch { /* ignore */ }
  return { tags: null, combine: 'and' };
}

export const PassContext = createContext();

export const PassContextProvider = ({ children }) => {
  const { noLegacyDifficulties: difficulties } = useDifficultyContext();

  const [passesData, setPassesData] = useState(null);
  const [filterOpen, setFilterOpen] = useState(() => localStorage.getItem(STORAGE_KEYS.FILTER_OPEN) !== 'false');
  const [sortOpen, setSortOpen] = useState(() => localStorage.getItem(STORAGE_KEYS.SORT_OPEN) !== 'false');
  const [query, setQuery] = useState(() => localStorage.getItem(STORAGE_KEYS.QUERY) || '');
  const [sort, setSort] = useState(() => localStorage.getItem(STORAGE_KEYS.SORT) || 'RECENT_DESC');
  const [totalPasses, setTotalPasses] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [pageNumber, setPageNumber] = useState(0);
  const [deletedFilter, setDeletedFilter] = useState(() => localStorage.getItem(STORAGE_KEYS.DELETED_FILTER) || 'hide');
  const [selectedLowFilterDiff, setSelectedLowFilterDiff] = useState(() => localStorage.getItem(STORAGE_KEYS.LOW_FILTER_DIFF) || "P1");
  const [selectedHighFilterDiff, setSelectedHighFilterDiff] = useState(() => localStorage.getItem(STORAGE_KEYS.HIGH_FILTER_DIFF) || "U20");
  const [forceUpdate, setForceUpdate] = useState(false);
  const [sliderRange, setSliderRange] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.SLIDER_RANGE);
    return saved ? JSON.parse(saved) : [1, 9999];
  });
  const [keyFlag, setKeyFlag] = useState(() => localStorage.getItem(STORAGE_KEYS.KEY_FLAG) || 'all');
  const [wfFilter, setWfFilter] = useState(() => localStorage.getItem(STORAGE_KEYS.WF_FILTER) || 'none');
  const [adofaiVersionFilter, setAdofaiVersionFilter] = useState(() => {
    const stored = localStorage.getItem(STORAGE_KEYS.ADOFAI_VERSION_FILTER);
    if (stored === 'pre340') return 'latest';
    return stored || 'all';
  });
  const [wrongJudgementFilter, setWrongJudgementFilter] = useState(
    () => localStorage.getItem(STORAGE_KEYS.WRONG_JUDGEMENT_FILTER) || 'all',
  );
  const [passFacetFilters, setPassFacetFilters] = useState(() => loadPassFacetV1());

  useEffect(() => {
    if (difficulties.length > 0) {
      const maxDifficulty = difficulties.find(d => d.name === "U20")?.sortOrder || 60;
      const currentRange = [...sliderRange];
      if (currentRange[0] < 1 || currentRange[1] > maxDifficulty) {
        setSliderRange([1, maxDifficulty]);
      }
    }
  }, [difficulties]);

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
    writePreference(STORAGE_KEYS.DELETED_FILTER, deletedFilter);
  }, [deletedFilter]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.LOW_FILTER_DIFF, selectedLowFilterDiff);
  }, [selectedLowFilterDiff]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.HIGH_FILTER_DIFF, selectedHighFilterDiff);
  }, [selectedHighFilterDiff]);

  useEffect(() => {
    const maxDifficulty = difficulties.find((d) => d.name === 'U20')?.sortOrder || 60;
    const fallback = JSON.stringify(difficulties.length > 0 ? [1, maxDifficulty] : [1, 9999]);
    writeCollapsed(STORAGE_KEYS.SLIDER_RANGE, JSON.stringify(sliderRange), fallback);
  }, [sliderRange, difficulties]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.KEY_FLAG, keyFlag);
  }, [keyFlag]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.WF_FILTER, wfFilter);
  }, [wfFilter]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.ADOFAI_VERSION_FILTER, adofaiVersionFilter);
  }, [adofaiVersionFilter]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.WRONG_JUDGEMENT_FILTER, wrongJudgementFilter);
  }, [wrongJudgementFilter]);

  useEffect(() => {
    writePreference(STORAGE_KEYS.FACET_V1, JSON.stringify(passFacetFilters));
  }, [passFacetFilters]);

  return (
    <PassContext.Provider
      value={{
        passesData,
        setPassesData,
        filterOpen,
        setFilterOpen,
        sortOpen,
        setSortOpen,
        query,
        setQuery,
        sort,
        setSort,
        hasMore,
        setHasMore,
        totalPasses,
        setTotalPasses,
        pageNumber,
        setPageNumber,
        deletedFilter,
        setDeletedFilter,
        selectedLowFilterDiff,
        setSelectedLowFilterDiff,
        selectedHighFilterDiff,
        setSelectedHighFilterDiff,
        forceUpdate,
        setForceUpdate,
        sliderRange,
        setSliderRange,
        keyFlag,
        setKeyFlag,
        wfFilter,
        setWfFilter,
        adofaiVersionFilter,
        setAdofaiVersionFilter,
        wrongJudgementFilter,
        setWrongJudgementFilter,
        passFacetFilters,
        setPassFacetFilters,
      }}
    >
      {children}
    </PassContext.Provider>
  );
}; 