import { routes } from '@/api/routes';
// tuf-search: #RatingPage #ratingPage #admin #rating — Rating Management

import { MetaTags } from "@/components/common/display";
import { buildStaticPageMeta } from '@/utils/meta';
import { SearchField } from "@/components/common/SearchField";
import { StateDisplay } from "@/components/common/selectors";
import "./adminratingpage.css";
import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { Link, useLocation, useParams, useNavigate } from 'react-router-dom';
import { VirtualList } from "@/components/common/VirtualList";
import { useAuth } from "@/contexts/AuthContext";
import { useZenMode } from "@/contexts/ZenModeContext";
import { useRatingFilter } from "@/contexts/RatingFilterContext";
import { useCurationRatingFilters } from "@/hooks/useCurationRatingFilters";
import { CurationModeHeader } from "@/pages/admin/Curation/CurationModeSwitch";
import { useTranslation } from "react-i18next";
import { RatingCard } from "@/components/cards";
import { EditLevelPopup } from "@/components/popups/Levels";
import { CurationSettlePopup } from "@/components/popups/Levels/EditLevelPopup/CurationSettlePopup";
import { RaterManagementPopup, RatingDetailPopup, TopRatersPopup } from "@/components/popups/Rating";
import { ReferencesPopup } from "@/components/popups/Difficulties";
import { ScrollButton, ReferencesButton } from "@/components/common/buttons";
import { RefreshIcon, ShuffleIcon } from '@/components/common/icons';
import { CustomSelect } from "@/components/common/selectors";
import api from "@/utils/api";
import { apiUrl } from '@/config/urls';
import { LeaderboardIcon, SortAscIcon, SortDescIcon } from "@/components/common/icons";
import { Tooltip } from '@/components/common/display/Tooltip';
import { RatingHelpPopup } from "@/components/popups/Rating";
import { canAnnounceCurations, canModerateCuration, canUseCurationZen, hasFlag, permissionFlags } from "@/utils/UserPermissions";
import toast from 'react-hot-toast';
import { REQUEST_BANDS, autoraterHideBand } from '@/utils/ratingRequestBand';
import { formatRequestCount, pendingRequestTotal, usePendingRequestCounts } from '@/components/requests/pendingRequestCounts';

const RATINGS_BATCH = 30;
const SEARCH_DEBOUNCE_MS = 300;

const RatingPage = ({ mode = 'difficulty' }) => {
  const { t } = useTranslation('pages');
  const location = useLocation();
  const navigate = useNavigate();
  const { levelId: levelIdParam } = useParams();
  const isCurationMode = mode === 'curation';
  const listPath = isCurationMode ? '/admin/curations/rating' : '/rating';
  const pageMeta = useMemo(
    () =>
      buildStaticPageMeta({
        title: isCurationMode ? t('rating.curationRating.meta.title') : t('rating.meta.title'),
        description: isCurationMode ? t('rating.curationRating.meta.description') : t('rating.meta.description'),
        pathname: location.pathname,
        image: !isCurationMode && levelIdParam && /^\d+$/.test(levelIdParam)
          ? `/v2/media/thumbnail/rating/${levelIdParam}?wait=og`
          : '/og-image.jpg',
        type: 'website',
      }),
    [t, location.pathname, levelIdParam, isCurationMode],
  );
  const { user } = useAuth();
  const { hasActiveSession, hasUnfinishedDeck, sessionHydrated } = useZenMode(isCurationMode ? 'curation' : 'difficulty');
  const zenPath = isCurationMode ? '/admin/curations/rating/zen' : '/rating/zen';
  const zenLockToastRef = useRef(false);
  const difficultyFilters = useRatingFilter();
  const curationFilters = useCurationRatingFilters();
  const {
    sortOrder,
    myRatedFilter,
    includeP,
    includeG,
    includeU,
    rankStateFilter,
    setMyRatedFilter,
    setIncludeBands,
    setRankStateFilter,
    sortType,
    setSortType,
    setSortOrder,
    searchQuery,
    setSearchQuery,
    showDetailedView,
    setShowDetailedView,
    ratingFlow,
    setRatingFlow,
    showReferences,
    setShowReferences,
    showRaterManagement,
    setShowRaterManagement,
    showHelpPopup,
    setShowHelpPopup,
  } = isCurationMode
    ? {
        ...curationFilters,
        includeP: true,
        includeG: true,
        includeU: true,
        rankStateFilter: 'all',
        setIncludeBands: () => {},
        setRankStateFilter: () => {},
        showReferences: false,
        setShowReferences: () => {},
        showRaterManagement: false,
        setShowRaterManagement: () => {},
        showHelpPopup: false,
        setShowHelpPopup: () => {},
      }
    : difficultyFilters;

  const [ratings, setRatings] = useState(null);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState(searchQuery);
  const [selectedRating, setSelectedRating] = useState(null);
  const [openEditDialog, setOpenEditDialog] = useState(false);
  const [selectedLevel, setSelectedLevel] = useState(null);
  const [connectedUsers, setConnectedUsers] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [connectedManagers, setConnectedManagers] = useState(0);
  const [settleTarget, setSettleTarget] = useState(null);
  const [showTopRaters, setShowTopRaters] = useState(false);
  const [weeklyRaterActivity, setWeeklyRaterActivity] = useState([]);
  const [ratingAccuracyStats, setRatingAccuracyStats] = useState([]);
  const fetchGenRef = useRef(0);
  const deepLinkHandledRef = useRef(false);
  const selectedRatingIdRef = useRef(null);
  const selectedLevelIdRef = useRef(null);
  const sseHandlersRef = useRef({});
  const isSuperAdmin = hasFlag(user, permissionFlags.SUPER_ADMIN);
  const zenAllowed = isCurationMode ? canUseCurationZen(user) : Boolean(user?.id);
  const showCurationAnnouncements = isCurationMode && canAnnounceCurations(user);
  const canModerateQueue = isCurationMode ? canModerateCuration(user) : isSuperAdmin;
  const canReviewRerates = hasFlag(user, permissionFlags.RATER) || isSuperAdmin;
  const { counts: pendingRequestCounts } = usePendingRequestCounts(canReviewRerates);
  const pendingRerateLabel = formatRequestCount(pendingRequestTotal(pendingRequestCounts, ['rerate']));

  useEffect(() => {
    selectedRatingIdRef.current = selectedRating?.id ?? null;
    selectedLevelIdRef.current = selectedRating?.level?.id ?? null;
  }, [selectedRating?.id, selectedRating?.level?.id]);

  useEffect(() => {
    // Clear immediately on keystroke; debounce only delays the request (LevelPage clears on query change too).
    if (searchQuery !== debouncedQuery) {
      setRatings(null);
      setHasMore(false);
      setOffset(0);
      setIsLoading(true);
      fetchGenRef.current += 1;
    }
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to searchQuery; compare against latest debounced value
  }, [searchQuery]);

  const buildListParams = useCallback((nextOffset) => {
    const params = {
      offset: nextOffset,
      limit: RATINGS_BATCH,
      sort: sortType,
      order: sortOrder,
      myRated: myRatedFilter,
    };
    if (!isCurationMode) {
      params.includeP = includeP ? 'true' : 'false';
      params.includeG = includeG ? 'true' : 'false';
      params.includeU = includeU ? 'true' : 'false';
      params.rankState = rankStateFilter;
    }
    params.flow = String(ratingFlow);
    if (debouncedQuery) {
      params.query = debouncedQuery;
    }
    return params;
  }, [sortType, sortOrder, includeP, includeG, includeU, rankStateFilter, myRatedFilter, debouncedQuery, ratingFlow, isCurationMode]);

  const normalizePageResults = (data) => {
    // New API: { results, total, hasMore }. Guard against accidental bare/non-array bodies.
    if (Array.isArray(data)) {
      return { results: data, total: data.length, hasMore: false };
    }
    if (data && typeof data === 'object' && Array.isArray(data.results)) {
      return {
        results: data.results,
        total: typeof data.total === 'number' ? data.total : data.results.length,
        hasMore: Boolean(data.hasMore),
      };
    }
    return { results: [], total: 0, hasMore: false };
  };

  const fetchRatingsPage = useCallback(async ({ append = false, nextOffset = 0 } = {}) => {
    const gen = ++fetchGenRef.current;
    if (append) {
      setIsLoadingMore(true);
    } else {
      // null = loading sentinel (same pattern as LevelPage); clears stale cards
      setRatings(null);
      setIsLoading(true);
      setOffset(0);
      setHasMore(false);
    }
    try {
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const listUrl = isCurationMode ? routes.admin.curationRating() : routes.admin.rating();
      const activityUrl = isCurationMode
        ? routes.admin.statisticsCurationRatingsPerUser()
        : routes.admin.statisticsRatingsPerUser();
      const listPromise = api.get(listUrl, { params: buildListParams(nextOffset) });
      const weeklyPromise = append
        ? Promise.resolve(null)
        : api.get(`${activityUrl}?date=${weekAgo}&limit=1000`);
      const accuracyPromise = append || isCurationMode
        ? Promise.resolve(null)
        : api.get(routes.admin.statisticsRatingAccuracy()).catch((error) => {
            console.error('Error fetching rating accuracy:', error);
            return { data: { stats: [] } };
          });

      const [ratingsResponse, weeklyActivityResponse, accuracyResponse] = await Promise.all([
        listPromise,
        weeklyPromise,
        accuracyPromise,
      ]);
      if (gen !== fetchGenRef.current) return;

      const page = normalizePageResults(ratingsResponse.data);
      const results = page.results;
      setTotalCount(page.total);
      setHasMore(page.hasMore);
      setOffset(nextOffset + results.length);

      if (append) {
        setRatings((prev) => {
          const base = Array.isArray(prev) ? prev : [];
          const existing = new Set(base.map((r) => r.id));
          const merged = [...base];
          for (const row of results) {
            if (!existing.has(row.id)) merged.push(row);
          }
          return merged;
        });
      } else {
        setRatings(results);
        if (weeklyActivityResponse?.data) {
          setWeeklyRaterActivity(weeklyActivityResponse.data.ratingsPerUser || []);
        }
        if (accuracyResponse?.data) {
          setRatingAccuracyStats(accuracyResponse.data.stats || []);
        }
      }
    } catch (error) {
      console.error("Error fetching ratings:", error);
      if (!append && gen === fetchGenRef.current) {
        setRatings([]);
        setTotalCount(0);
        setHasMore(false);
      }
    } finally {
      if (gen === fetchGenRef.current) {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    }
  }, [buildListParams, isCurationMode]);

  const reloadFromStart = useCallback(() => {
    return fetchRatingsPage({ append: false, nextOffset: 0 });
  }, [fetchRatingsPage]);

  const loadMoreRatings = useCallback(() => {
    if (isLoading || isLoadingMore || !hasMore || ratings == null) return;
    fetchRatingsPage({ append: true, nextOffset: offset });
  }, [fetchRatingsPage, hasMore, isLoading, isLoadingMore, offset, ratings]);

  const listRowMatchesFilters = useCallback((listRow) => {
    if (!listRow?.id) return false;
    if (debouncedQuery) return false;
    const details = Array.isArray(listRow.details) ? listRow.details : [];
    if (isCurationMode) {
      if (listRow.level?.curationFlow && listRow.level.curationFlow !== ratingFlow) return false;
    } else {
      const band = autoraterHideBand(listRow);
      if (band === 'P' && !includeP) return false;
      if (band === 'G' && !includeG) return false;
      if (band === 'U' && !includeU) return false;
      if (listRow.flow != null && listRow.flow !== ratingFlow) return false;
      if (rankStateFilter === 'rankable' && listRow.rankState !== 'rankable') return false;
      if (rankStateFilter === 'ratingOff' && listRow.rankState !== 'ratingOff') return false;
    }
    if (user?.id && myRatedFilter !== 'show') {
      const hasMyRating = details.some((d) => d.userId === user.id);
      if (myRatedFilter === 'hide' && hasMyRating) return false;
      if (myRatedFilter === 'only' && !hasMyRating) return false;
    }
    return true;
  }, [debouncedQuery, includeP, includeG, includeU, rankStateFilter, myRatedFilter, user?.id, ratingFlow, isCurationMode]);

  const upsertRatingRow = useCallback((listRow) => {
    if (!listRow?.id) return;
    let didInsert = false;
    setRatings((prev) => {
      if (!Array.isArray(prev)) return prev;
      const idx = prev.findIndex((r) => r.id === listRow.id);
      if (idx !== -1) {
        const merged = { ...prev[idx], ...listRow, level: listRow.level || prev[idx].level };
        if (!listRowMatchesFilters(merged)) {
          return prev.filter((_, i) => i !== idx);
        }
        const next = [...prev];
        next[idx] = merged;
        return next;
      }
      if (!listRowMatchesFilters(listRow)) return prev;
      didInsert = true;
      const isDesc = String(sortOrder).toUpperCase() !== 'ASC';
      const prepend = (sortType === 'id' || sortType === 'updatedAt' || sortType === 'createdAt') && isDesc;
      return prepend ? [listRow, ...prev] : [...prev, listRow];
    });
    if (didInsert) {
      setTotalCount((c) => c + 1);
    }
    setSelectedRating((sel) => {
      if (sel?.id !== listRow.id) return sel;
      const next = { ...sel, ...listRow, level: listRow.level || sel.level };
      const selDetailsFull = Array.isArray(sel.details) && sel.details.some(
        (d) => d && (d.user != null || Object.prototype.hasOwnProperty.call(d, 'comment'))
      );
      const rowDetailsFull = Array.isArray(listRow.details) && listRow.details.some(
        (d) => d && (d.user != null || Object.prototype.hasOwnProperty.call(d, 'comment'))
      );
      if (selDetailsFull && !rowDetailsFull) {
        next.details = sel.details;
      }
      return next;
    });
  }, [listRowMatchesFilters, sortOrder, sortType]);

  const leaveDeepLinkIfRatingDone = useCallback((levelId) => {
    const id = Number(levelId);
    if (!Number.isFinite(id) || id <= 0) return;
    if (levelIdParam && /^\d+$/.test(levelIdParam) && Number(levelIdParam) === id) {
      navigate(isCurationMode ? listPath : `/levels/${id}`, { replace: true });
    }
  }, [levelIdParam, navigate, isCurationMode, listPath]);

  const removeRatingById = useCallback((ratingId) => {
    const levelId = selectedRatingIdRef.current === ratingId ? selectedLevelIdRef.current : null;
    setRatings((prev) => (Array.isArray(prev) ? prev.filter((r) => r.id !== ratingId) : prev));
    setSelectedRating((sel) => (sel?.id === ratingId ? null : sel));
    setTotalCount((c) => Math.max(0, c - 1));
    leaveDeepLinkIfRatingDone(levelId);
  }, [leaveDeepLinkIfRatingDone]);

  const removeRatingByLevelId = useCallback((levelId) => {
    setRatings((prev) => (Array.isArray(prev) ? prev.filter((r) => r.level?.id !== levelId) : prev));
    setSelectedRating((sel) => (sel?.level?.id === levelId ? null : sel));
    leaveDeepLinkIfRatingDone(levelId);
  }, [leaveDeepLinkIfRatingDone]);

  const logUserCountChange = useCallback((total, managers) => {
    console.debug('SSE Client: User count update:', { total, managers });
    setConnectedUsers(total);
    setConnectedManagers(managers);
  }, []);

  // Keep SSE handlers on a ref so the EventSource effect does not reconnect on every fetch/filter change
  sseHandlersRef.current = {
    logUserCountChange,
    upsertRatingRow,
    removeRatingById,
    removeRatingByLevelId,
    reloadFromStart,
  };

  useEffect(() => {
    reloadFromStart();
  }, [reloadFromStart]);

  useEffect(() => {
    if (isCurationMode) return undefined;
    const handleMessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const h = sseHandlersRef.current;

        switch (data.type) {
          case 'userCount':
            h.logUserCountChange(data.data.total, data.data.managers);
            break;
          case 'ratingUpdate': {
            const payload = data.data || {};
            if (payload.action === 'remove') {
              if (payload.ratingId) h.removeRatingById(payload.ratingId);
              else if (payload.levelId) h.removeRatingByLevelId(payload.levelId);
              break;
            }
            if (payload.listRow) {
              h.upsertRatingRow(payload.listRow);
            }
            if (payload.complete && selectedRatingIdRef.current === payload.ratingId) {
              setSelectedRating(payload.complete);
            }
            break;
          }
          case 'levelUpdate': {
            const payload = data.data || {};
            if (!payload.levelId) break;
            if (payload.level == null || payload.level.toRate === false) {
              h.removeRatingByLevelId(payload.levelId);
              break;
            }
            setRatings((prev) => {
              if (!Array.isArray(prev)) return prev;
              return prev.map((r) => (
                r.level?.id === payload.levelId
                  ? { ...r, level: { ...r.level, ...payload.level } }
                  : r
              ));
            });
            setSelectedRating((sel) =>
              sel?.level?.id === payload.levelId
                ? { ...sel, level: { ...sel.level, ...payload.level } }
                : sel
            );
            break;
          }
          case 'submissionUpdate':
            // Notification badges refresh elsewhere; list updates via ratingUpdate upsert
            break;
          case 'ping':
            break;
          default:
            break;
        }
      } catch (error) {
        console.error('SSE Client: Error processing message:', error);
      }
    };

    let eventSource = null;
    let reconnectTimeout = null;
    let closed = false;

    const connect = () => {
      if (closed) return;
      const params = new URLSearchParams({ source: 'rating' });
      if (user?.id) {
        params.set('userId', user.id);
      }
      const url = `${apiUrl(routes.events())}?${params.toString()}`;
      eventSource = new EventSource(url, { withCredentials: true });
      eventSource.onopen = () => {
        setIsConnected(true);
        if (reconnectTimeout) {
          clearTimeout(reconnectTimeout);
          reconnectTimeout = null;
        }
      };
      eventSource.onerror = () => {
        setIsConnected(false);
        if (eventSource) {
          eventSource.close();
          eventSource = null;
        }
        if (!closed) {
          reconnectTimeout = setTimeout(connect, 5000);
        }
      };
      eventSource.onmessage = handleMessage;
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (eventSource) {
        eventSource.close();
      }
      setIsConnected(false);
      setConnectedUsers(0);
      setConnectedManagers(0);
    };
  }, [user?.id, isCurationMode]);

  // Deep link /rating/:levelId (or legacy #levelId → redirect to slash)
  useEffect(() => {
    if (levelIdParam && /^\d+$/.test(levelIdParam)) {
      const levelId = parseInt(levelIdParam, 10);
      if (deepLinkHandledRef.current === levelId) return;
      deepLinkHandledRef.current = levelId;

      (async () => {
        try {
          const byLevelUrl = isCurationMode
            ? routes.admin.curationRatingByLevelId(levelId)
            : routes.admin.ratingByLevelId(levelId);
          const { data } = await api.get(byLevelUrl, {
            params: { completeObject: true },
          });
          if (data && !data.confirmedAt) {
            setSelectedRating(data);
            return;
          }
          navigate(isCurationMode ? listPath : `/levels/${levelId}`, { replace: true });
        } catch (err) {
          if (err.response?.status === 404) {
            navigate(isCurationMode ? listPath : `/levels/${levelId}`, { replace: true });
            return;
          }
          console.error('Error opening rating deep link:', err);
        }
      })();
      return;
    }

    if (isCurationMode) return;
    const hashMatch = window.location.hash.match(/^#(\d+)$/);
    if (!hashMatch) return;
    navigate(`/rating/${hashMatch[1]}`, { replace: true });
  }, [levelIdParam, navigate, isCurationMode, listPath]);

  const handleLocalSort = (order) => {
    setSortOrder(order);
  };

  const handleEditLevel = (levelId) => {
    setSelectedLevel({ id: levelId, _ratingListMinimal: true });
    setOpenEditDialog(true);
  };

  const openRatingDetails = useCallback(async (rating) => {
    const levelId = rating?.level?.id;
    if (levelId) {
      deepLinkHandledRef.current = levelId;
    }
    // Open immediately with list-row data; hydrate complete details in the background
    setSelectedRating(rating);
    if (levelId) {
      navigate(`${listPath}/${levelId}`, { replace: true, state: { preserveScroll: true } });
    }
    if (!rating?.id) return;
    try {
      const byIdUrl = isCurationMode
        ? routes.admin.curationRatingById(rating.id)
        : routes.admin.ratingById(rating.id);
      const { data } = await api.get(byIdUrl, {
        params: { completeObject: true },
      });
      if (!data) return;
      setSelectedRating((sel) => (sel?.id === rating.id ? data : sel));
    } catch (err) {
      console.error('Error loading rating details:', err);
    }
  }, [navigate, isCurationMode, listPath]);

  const closeRatingDetails = useCallback(() => {
    deepLinkHandledRef.current = null;
    setSelectedRating(null);
    if (levelIdParam && /^\d+$/.test(levelIdParam)) {
      navigate(listPath, { replace: true, state: { preserveScroll: true } });
    }
  }, [levelIdParam, navigate, listPath]);

  const sortOptions = useMemo(() => [
    { value: 'id', label: t('rating.sort.byId') },
    { value: 'ratings', label: t('rating.sort.byRatings'), title: t('rating.sort.byRatingsFull') },
    { value: 'updatedAt', label: t('rating.sort.byDate') },
    { value: 'createdAt', label: t('rating.sort.byAdded') }
  ], [t]);

  const selectedSortOption = useMemo(() => 
    sortOptions.find(option => option.value === sortType),
    [sortOptions, sortType]
  );

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (showHelpPopup) return;
      if (e.ctrlKey && e.altKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setRatings(null);
        reloadFromStart();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [reloadFromStart, showHelpPopup]);

  useEffect(() => {
    if (!zenAllowed || !sessionHydrated || !hasUnfinishedDeck) return;
    if (!zenLockToastRef.current) {
      zenLockToastRef.current = true;
      toast.error(t(isCurationMode ? 'rating.curationRating.zenLocked' : 'rating.zen.errors.normalRatingLocked'));
    }
    navigate(zenPath, { replace: true });
  }, [zenAllowed, hasUnfinishedDeck, navigate, sessionHydrated, t, isCurationMode, zenPath]);

  if (user === undefined || !sessionHydrated || (zenAllowed && hasUnfinishedDeck)) {
    return (
      <div className="admin-rating-page">
        <MetaTags {...pageMeta} />
        <div className="admin-rating-body">
          <div className="loader-shell loader-shell--fill">
            <div className="loader loader-relative" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-rating-page">
      <MetaTags {...pageMeta} />

      <div className="admin-rating-body">
        {isCurationMode && (
          <CurationModeHeader
            to="/admin/curations"
            label={t('rating.curationRating.switchToLegacy')}
          >
            <h1>{t('rating.curationRating.title')}</h1>
            <p>{t('rating.curationRating.description')}</p>
          </CurationModeHeader>
        )}
        <ScrollButton />
        {!isCurationMode && <ReferencesButton />}
        <div className="admin-buttons">
            {zenAllowed && (
            <Link
              to={zenPath}
              className="admin-button"
            >
              {hasActiveSession
                ? t('rating.buttons.resumeZenMode', { defaultValue: 'Resume Zen Mode' })
                : t('rating.buttons.zenMode', { defaultValue: 'Zen Mode' })}
            </Link>
            )}
            <button
              className="admin-button top-rater-button"
              onClick={() => setShowTopRaters(true)}
            >
              {t(isCurationMode ? 'rating.buttons.topCurators' : 'rating.buttons.topRaters')} <LeaderboardIcon />
            </button>
            {!isCurationMode && (
              <>
            {hasFlag(user, permissionFlags.SUPER_ADMIN) && (
                <button 
                  className="admin-button rater-management-button"
                  onClick={() => setShowRaterManagement(true)}
                >
                  {t('rating.buttons.manageRaters')}
                </button>
            )}
            {canReviewRerates && (
              <Link
                className="admin-button requests-button"
                to="/admin/requests#rerate"
                aria-label={pendingRerateLabel ? `${t('levelRequests.tabs.requests')} (${pendingRerateLabel})` : t('levelRequests.tabs.requests')}
              >
                <RefreshIcon color="#ffffff" size="18px" />
                {t('levelRequests.tabs.requests')}
                {pendingRerateLabel && (
                  <span className="request-count-badge" aria-hidden="true">{pendingRerateLabel}</span>
                )}
              </Link>
            )}
              </>
            )}
          </div>
        <div className="rating-flow-tabs">
          <div className="rating-flow-tablist" role="tablist">
          {(isCurationMode ? ['recent', 'rerate', 'bulk'] : [1, 2, 3]).map((flow) => (
            <button
              key={flow}
              type="button"
              role="tab"
              aria-selected={ratingFlow === flow}
              className={`admin-button rating-flow-tab${ratingFlow === flow ? ' rating-flow-tab--active' : ''}`}
              onClick={() => setRatingFlow(flow)}
            >
              {t(isCurationMode ? `rating.curationRating.flows.${flow}` : `rating.flows.flow${flow}`)}
            </button>
          ))}
          </div>
          {showCurationAnnouncements && (
            <Link
              to="/admin/announcements"
              className="admin-button rating-flow-announce"
            >
              {t('rating.buttons.announcements')}
            </Link>
          )}
        </div>
        <div className="view-controls">
          
          <div className="sort-controls">
            <CustomSelect
              options={sortOptions}
              value={selectedSortOption}
              onChange={(option) => setSortType(option.value)}
              width="14rem"
              menuPlacement="bottom"
              isSearchable={false}
            />
            <div className="sort-buttons">
              <Tooltip id="sa" place="top" noArrow>
                {t('rating.tooltips.sortAsc')}
              </Tooltip>
              <Tooltip id="sd" place="top" noArrow>
                {t('rating.tooltips.sortDesc')}
              </Tooltip>
              <SortAscIcon
                className="svg-fill"
                style={{
                  backgroundColor: sortOrder === 'ASC' ? "rgba(255, 255, 255, 0.4)" : "",
                }}
                onClick={() => handleLocalSort('ASC')}
                data-tooltip-id="sa"
              />
              <SortDescIcon
                className="svg-fill"
                style={{
                  backgroundColor: sortOrder === 'DESC' ? "rgba(255, 255, 255, 0.4)" : "",
                }}
                onClick={() => handleLocalSort('DESC')}
                data-tooltip-id="sd"
              />
            </div>
          </div>
          {canModerateQueue && (
            <div className="view-mode-toggle">
              <span className="toggle-label">{t('rating.toggles.detailedView.label')}</span>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={showDetailedView}
                  onChange={(e) => setShowDetailedView(e.target.checked)}
                />
                <span className="slider round"></span>
              </label>
            </div>
          )}
          <StateDisplay
            currentState={myRatedFilter}
            states={['show', 'hide', 'only']}
            onChange={setMyRatedFilter}
            label={t('rating.toggles.myRated.label')}
            width={60}
          />
            {!isCurationMode && (
            <>
            <div
              className="pgu-band-filter"
              title={t('rating.toggles.requestBands.hint')}
            >
              <span className="toggle-label">{t('rating.toggles.requestBands.label')}</span>
              <div className="pgu-band-filter__items">
                {REQUEST_BANDS.map(([band, key]) => {
                  const included =
                    key === 'includeP'
                      ? includeP
                      : key === 'includeG'
                        ? includeG
                        : includeU;
                  return (
                    <label key={band} className="pgu-band-filter__item">
                      <input
                        type="checkbox"
                        checked={!included}
                        onChange={(e) =>
                          setIncludeBands((prev) => ({
                            ...prev,
                            [key]: !e.target.checked,
                          }))
                        }
                      />
                      <span>{band}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <StateDisplay
              currentState={rankStateFilter}
              states={['all', 'rankable', 'ratingOff']}
              onChange={setRankStateFilter}
              label={t('rating.toggles.rankState.label')}
              width={60}
            />
            </>
            )}
        </div>


            <div className="ratings-header">
              <div className="search-container">
                <svg className="search-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <SearchField
                  className="search-input"
                  type="text"
                  placeholder={t('rating.search.placeholder')}
                  name="rating-level-search"
                  autoComplete="off"
                  aria-autocomplete="none"
                  data-form-type="other"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <div className="ratings-header-container">
              {!isCurationMode && (
              <button 
                className="help-button"
                onClick={() => setShowHelpPopup(true)}
              >
                <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><g id="SVGRepo_bgCarrier" strokeWidth="0"></g><g id="SVGRepo_tracerCarrier" strokeLinecap="round" strokeLinejoin="round"></g><g id="SVGRepo_iconCarrier"> <path d="M12 3C7.04 3 3 7.04 3 12C3 16.96 7.04 21 12 21C16.96 21 21 16.96 21 12C21 7.04 16.96 3 12 3ZM12 19.5C7.86 19.5 4.5 16.14 4.5 12C4.5 7.86 7.86 4.5 12 4.5C16.14 4.5 19.5 7.86 19.5 12C19.5 16.14 16.14 19.5 12 19.5ZM14.3 7.7C14.91 8.31 15.25 9.13 15.25 10C15.25 10.87 14.91 11.68 14.3 12.3C13.87 12.73 13.33 13.03 12.75 13.16V13.5C12.75 13.91 12.41 14.25 12 14.25C11.59 14.25 11.25 13.91 11.25 13.5V12.5C11.25 12.09 11.59 11.75 12 11.75C12.47 11.75 12.91 11.57 13.24 11.24C13.57 10.91 13.75 10.47 13.75 10C13.75 9.53 13.57 9.09 13.24 8.76C12.58 8.1 11.43 8.1 10.77 8.76C10.44 9.09 10.26 9.53 10.26 10C10.26 10.41 9.92 10.75 9.51 10.75C9.1 10.75 8.76 10.41 8.76 10C8.76 9.13 9.1 8.32 9.71 7.7C10.94 6.47 13.08 6.47 14.31 7.7H14.3ZM13 16.25C13 16.8 12.55 17.25 12 17.25C11.45 17.25 11 16.8 11 16.25C11 15.7 11.45 15.25 12 15.25C12.55 15.25 13 15.7 13 16.25Z" fill="#ffffff"></path> </g></svg>
                {t('rating.buttons.help')}
              </button>
              )}
              <div className="ratings-count">
                {t(isCurationMode ? 'rating.curationRating.total' : 'rating.labels.totalRatings', { count: totalCount })}
              </div>
              {!isCurationMode && (
              <div className={`connected-users ${isConnected ? 'connected' : 'disconnected'}`}>
                <div className={`indicator`} />
                {isConnected ? (
                  <>
                    {t('rating.labels.connectedUsers', { count: connectedUsers })}
                    {connectedManagers > 0 && (
                      <span className="manager-count">
                        {t('rating.labels.connectedManagers', { count: connectedManagers })}
                      </span>
                    )}
                  </>
                ) : t('rating.labels.disconnected')}
              </div>
              )}
              </div>
            </div>
          {Array.isArray(ratings) && ratings.length > 0 ? (
          <>
            <VirtualList
              style={{ paddingBottom: "4rem", overflow: "visible" }}
              items={ratings}
              loadMore={loadMoreRatings}
              hasMore={hasMore && ratings.length > 0}
              loadingMore={isLoadingMore}
              listClassName="rating-cards"
              scrollStorePath={listPath}
              stateKey={isCurationMode ? 'admin-curation-rating' : 'admin-rating'}
              loader={<div className="loader loader-relative" />}
              endMessage={
                ratings.length > 0 && !hasMore && (
                  <p className="end-message">
                    <b>{t('rating.infiniteScroll.end')}</b>
                  </p>
                )
              }
              renderItem={(rating, index) => (
                <RatingCard
                  rating={rating}
                  index={index}
                  setSelectedRating={openRatingDetails}
                  user={user}
                  isSuperAdmin={isSuperAdmin}
                  showDetailedView={showDetailedView}
                  mode={mode}
                  onEditLevel={() => handleEditLevel(rating.level.id)}
                  onSettleCuration={() => setSettleTarget({ ratingId: rating.id, levelId: rating.level.id })}
                  onFlowChange={(complete) => {
                    if (complete?.confirmedAt || complete?.level?.toRate === false || complete?.level?.toCuration === false) {
                      removeRatingById(complete.id);
                      return;
                    }
                    upsertRatingRow(complete);
                  }}
                />
              )}
              computeItemKey={(index, rating) => rating?.id ?? index}
            />
          </>
        ) : 
        Array.isArray(ratings) && ratings.length === 0 && !isLoading ? (
          <div className="all-rated-message">
            <h2>{t(isCurationMode ? 'rating.curationRating.messages.empty.title' : 'rating.messages.noRatings.title')}</h2>
            <p>{t(isCurationMode ? 'rating.curationRating.messages.empty.subtitle' : 'rating.messages.noRatings.subtitle')}</p>
          </div>
        ) : (
          <div className="loader loader-offset"/>
        )}

            {selectedRating && (
              <RatingDetailPopup
                mode={mode}
                selectedRating={selectedRating}
                setSelectedRating={(value) => {
                  if (typeof value === 'function') {
                    setSelectedRating(value);
                    return;
                  }
                  if (value == null) {
                    closeRatingDetails();
                    return;
                  }
                  setSelectedRating(value);
                }}
                setShowReferences={setShowReferences}
                ratings={Array.isArray(ratings) ? ratings : []}
                setRatings={setRatings}
                user={user}
                isSuperAdmin={canModerateQueue}
                weeklyRaterActivity={weeklyRaterActivity}
                ratingAccuracyStats={ratingAccuracyStats}
                onEditLevel={isSuperAdmin ? handleEditLevel : undefined}
                onSettleCuration={() => setSettleTarget({
                  ratingId: selectedRating.id,
                  levelId: selectedRating.level?.id,
                })}
              />
            )}

            {isCurationMode && settleTarget && (
              <CurationSettlePopup
                ratingId={settleTarget.ratingId}
                levelId={settleTarget.levelId}
                onClose={() => setSettleTarget(null)}
                onSettled={(settled) => {
                  const id = settled?.id || settleTarget.ratingId;
                  if (id) removeRatingById(id);
                  setSettleTarget(null);
                }}
              />
            )}

            {openEditDialog && selectedLevel && isSuperAdmin && (
              <EditLevelPopup
                level={selectedLevel}
                onClose={() => {
                  setOpenEditDialog(false);
                  setSelectedLevel(null);
                }}
                onUpdate={(updatedData) => {
                  if (updatedData) {
                    if (updatedData.permanentDelete && updatedData.deletedLevelId != null) {
                      const rid = updatedData.deletedLevelId;
                      removeRatingByLevelId(rid);
                      setOpenEditDialog(false);
                      setSelectedLevel(null);
                      return;
                    }
                    const updatedLevel = updatedData.level || updatedData;
                    if (updatedLevel?.id != null) {
                      setSelectedRating((sel) => (
                        sel?.level?.id === updatedLevel.id
                          ? { ...sel, level: { ...sel.level, ...updatedLevel } }
                          : sel
                      ));
                    }
                    const shouldRemove = isCurationMode
                      ? updatedLevel.toCuration === false
                      : updatedLevel.toRate === false;
                    if (shouldRemove) {
                      removeRatingByLevelId(updatedLevel.id);
                    } else {
                      setRatings(prev =>
                        Array.isArray(prev)
                          ? prev.map(rating =>
                              rating.level.id === updatedLevel.id
                                ? {
                                    ...rating,
                                    level: {
                                      ...rating.level,
                                      ...updatedLevel
                                    }
                                  }
                                : rating
                            )
                          : prev
                      );
                    }
                  }
                  if (updatedData?.keepEditOpen) {
                    if (updatedData.level) {
                      setSelectedLevel(prev => (prev ? { ...prev, ...updatedData.level } : updatedData.level));
                    }
                    return;
                  }
                  setOpenEditDialog(false);
                  setSelectedLevel(null);
                }}
              />
            )}

        {showReferences && (
          <ReferencesPopup onClose={() => setShowReferences(false)} />
        )}

        {showRaterManagement && hasFlag(user, permissionFlags.SUPER_ADMIN) && (
          <RaterManagementPopup 
            onClose={() => setShowRaterManagement(false)}
            currentUser={user}
          />
        )}

        {showHelpPopup && (
          <RatingHelpPopup onClose={() => setShowHelpPopup(false)} />
        )}

        {showTopRaters && (
          <TopRatersPopup
            mode={isCurationMode ? 'curation' : 'rating'}
            onClose={() => setShowTopRaters(false)}
          />
        )}
      </div>
    </div>
  );
};

export default RatingPage;
