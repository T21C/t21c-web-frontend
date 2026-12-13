// tuf-search: #useRatingQueueLevelFilters #rating #search
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDifficultyContext } from '@/contexts/DifficultyContext';
import { buildFacetQueryParam } from '@/utils/facetQueryCodec';
import { getDefaultQSliderRange } from '@/utils/getDefaultQSliderRange';
import { writePreference } from '@/utils/storage/collapsedStorage';

const EMPTY_FACET = { tags: null, curationTypes: null, combine: 'and' };

function storageKey(prefix, name) {
  return `${prefix}_${name}`;
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function pguBounds(difficulties) {
  const pgu = difficulties
    .filter((diff) => diff.type === 'PGU')
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const low = pgu.find((diff) => diff.name === 'P1') || pgu[0];
  const high = pgu.find((diff) => diff.name === 'U20') || pgu[pgu.length - 1];
  return {
    lowName: low?.name || 'P1',
    highName: high?.name || 'U20',
    slider: [low?.sortOrder ?? 1, high?.sortOrder ?? 60],
    pgu,
  };
}

export function useRatingQueueLevelFilters(storagePrefix) {
  const { difficulties = [] } = useDifficultyContext();
  const bounds = useMemo(() => pguBounds(difficulties), [difficulties]);
  const key = useCallback((name) => storageKey(storagePrefix, name), [storagePrefix]);

  const [lowName, setLowName] = useState(() => localStorage.getItem(key('pgu_low')) || 'P1');
  const [highName, setHighName] = useState(() => localStorage.getItem(key('pgu_high')) || 'U20');
  const [sliderRange, setSliderRange] = useState(() => [1, 60]);
  const [specialDiffs, setSpecialDiffs] = useState(() => readJson(key('specials'), []));
  const [qVisible, setQVisible] = useState(() => localStorage.getItem(key('q_visible')) === 'true');
  const [qNames, setQNames] = useState(() => readJson(key('q_names'), []));
  const [qDrag, setQDrag] = useState(() => [1, 1]);
  const [clearedFilter, setClearedFilter] = useState(() => localStorage.getItem(key('cleared')) || 'show');
  const [availableDlFilter, setAvailableDlFilter] = useState(() => localStorage.getItem(key('dl')) || 'show');
  const [facetFilters, setFacetFilters] = useState(() => readJson(key('facet'), EMPTY_FACET));

  useEffect(() => {
    if (!difficulties.length) return;
    const low = bounds.pgu.find((diff) => diff.name === lowName);
    const high = bounds.pgu.find((diff) => diff.name === highName);
    if (low && high) setSliderRange([low.sortOrder, high.sortOrder]);
    if (!qNames.length) {
      const defaults = getDefaultQSliderRange(difficulties);
      setQNames(defaults.names);
      setQDrag(defaults.drag);
    } else {
      const orders = qNames
        .map((name) => difficulties.find((diff) => diff.name === name)?.sortOrder)
        .filter((order) => order != null)
        .sort((a, b) => a - b);
      if (orders.length) setQDrag([orders[0], orders[orders.length - 1]]);
    }
  }, [bounds.pgu, difficulties, highName, lowName, qNames]);

  useEffect(() => { writePreference(key('pgu_low'), lowName); }, [key, lowName]);
  useEffect(() => { writePreference(key('pgu_high'), highName); }, [highName, key]);
  useEffect(() => { writePreference(key('specials'), JSON.stringify(specialDiffs)); }, [key, specialDiffs]);
  useEffect(() => { writePreference(key('q_visible'), qVisible ? 'true' : 'false'); }, [key, qVisible]);
  useEffect(() => { writePreference(key('q_names'), JSON.stringify(qNames)); }, [key, qNames]);
  useEffect(() => { writePreference(key('cleared'), clearedFilter); }, [clearedFilter, key]);
  useEffect(() => { writePreference(key('dl'), availableDlFilter); }, [availableDlFilter, key]);
  useEffect(() => { writePreference(key('facet'), JSON.stringify(facetFilters)); }, [facetFilters, key]);

  const apiParams = useMemo(() => {
    const params = {};
    const narrowed = lowName !== bounds.lowName || highName !== bounds.highName;
    const qExtra = qVisible ? qNames : [];
    const specials = [...new Set([...(Array.isArray(specialDiffs) ? specialDiffs : []), ...qExtra])];
    if (narrowed || specials.length > 0) {
      params.pguRange = `${lowName},${highName}`;
    }
    if (specials.length > 0) params.specialDifficulties = specials.join(',');
    if (clearedFilter !== 'show') params.clearedFilter = clearedFilter;
    if (availableDlFilter !== 'show') params.availableDlFilter = availableDlFilter;
    const facetQuery = buildFacetQueryParam(facetFilters);
    if (facetQuery) params.facetQuery = facetQuery;
    return params;
  }, [
    availableDlFilter,
    bounds.highName,
    bounds.lowName,
    clearedFilter,
    facetFilters,
    highName,
    lowName,
    qNames,
    qVisible,
    specialDiffs,
  ]);

  const active = Object.keys(apiParams).length > 0;

  const reset = useCallback(() => {
    const defaults = getDefaultQSliderRange(difficulties);
    setLowName(bounds.lowName);
    setHighName(bounds.highName);
    setSliderRange(bounds.slider);
    setSpecialDiffs([]);
    setQVisible(false);
    setQNames(defaults.names);
    setQDrag(defaults.drag);
    setClearedFilter('show');
    setAvailableDlFilter('show');
    setFacetFilters(EMPTY_FACET);
  }, [bounds.highName, bounds.lowName, bounds.slider, difficulties]);

  const commitPgu = useCallback((newRange) => {
    if (!Array.isArray(newRange) || newRange.length < 2) return;
    setSliderRange(newRange);
    const low = bounds.pgu.find((diff) => diff.sortOrder === newRange[0])
      || bounds.pgu.find((diff) => diff.sortOrder >= newRange[0]);
    const high = [...bounds.pgu].reverse().find((diff) => diff.sortOrder === newRange[1])
      || [...bounds.pgu].reverse().find((diff) => diff.sortOrder <= newRange[1]);
    setLowName(low?.name || bounds.lowName);
    setHighName(high?.name || bounds.highName);
  }, [bounds.highName, bounds.lowName, bounds.pgu]);

  const commitQ = useCallback((newRange) => {
    if (!Array.isArray(newRange) || newRange.length === 0) {
      const defaults = getDefaultQSliderRange(difficulties);
      setQNames(defaults.names);
      setQDrag(defaults.drag);
      return;
    }
    const names = newRange.every((entry) => typeof entry === 'string')
      ? newRange
      : newRange;
    if (typeof names[0] === 'string') {
      const orders = names
        .map((name) => difficulties.find((diff) => diff.name === name)?.sortOrder)
        .filter((order) => order != null)
        .sort((a, b) => a - b);
      if (orders.length) setQDrag([orders[0], orders[orders.length - 1]]);
      setQNames(names);
      return;
    }
    setQDrag(names.length === 1 ? [names[0], names[0]] : [names[0], names[names.length - 1]]);
  }, [difficulties]);

  return {
    active,
    apiParams,
    difficulties,
    sliderRange,
    setSliderRange,
    commitPgu,
    specialDiffs,
    setSpecialDiffs,
    qVisible,
    setQVisible,
    qNames,
    qDrag,
    setQDrag,
    commitQ,
    clearedFilter,
    setClearedFilter,
    availableDlFilter,
    setAvailableDlFilter,
    facetFilters,
    setFacetFilters,
    reset,
  };
}
