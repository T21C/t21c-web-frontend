// tuf-search: #PackContext #packContext
/* eslint-disable react/prop-types */
import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react"
import axios from "axios";
import api from '@/utils/api';
import { routes } from '@/api/routes';
import { useDebouncedRequest } from '@/hooks/useDebouncedRequest';
import { useAuth } from './AuthContext';
import { useLocation, useNavigate } from 'react-router-dom';
import { LevelPackViewModes } from "@/utils/constants";
import { writePreference } from '@/utils/storage/collapsedStorage';
import { parseHashtagPackQuery } from '@/utils/normalizeEntitySearchQuery';

const PackContext = createContext()

const DEFAULT_PACK_SORT = 'FAVORITES';
const PACK_SORT_DEFAULT_KEY = 'pack_sort_default';
const PACK_SORT_DEFAULT_VERSION = 'favorites';

const isPacksListPath = (pathname) =>
    pathname === '/packs' || pathname === '/packs/my';

const readInitialPackSort = () => {
    const stored = localStorage.getItem('pack_sort');
    const appliedDefault = localStorage.getItem(PACK_SORT_DEFAULT_KEY);
    if (appliedDefault !== PACK_SORT_DEFAULT_VERSION) {
        localStorage.setItem(PACK_SORT_DEFAULT_KEY, PACK_SORT_DEFAULT_VERSION);
        if (!stored || stored === 'RECENT') {
            return DEFAULT_PACK_SORT;
        }
    }
    return stored || DEFAULT_PACK_SORT;
};

const PackContextProvider = (props) => {
    const { user } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    
    const [packs, setPacks] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(false);

    const [hasMore, setHasMore] = useState(false);
    const [pageNumber, setPageNumber] = useState(0);
    const [totalPacks, setTotalPacks] = useState(null);

    const [favorites, setFavorites] = useState([]);
    const [favoritesLoading, setFavoritesLoading] = useState(false);
    
    const [filters, setFilters] = useState(() => ({
        query: localStorage.getItem('pack_query') || "",
        viewMode: localStorage.getItem('pack_viewMode') || String(LevelPackViewModes.PUBLIC),
        sort: readInitialPackSort(),
        order: localStorage.getItem('pack_order') || "DESC",
        myLikesOnly: localStorage.getItem('pack_myLikesOnly') === 'true' || false
    }));
    
    const filtersRef = useRef(filters);
    filtersRef.current = filters;

    useEffect(() => {
        Object.entries(filters).forEach(([key, value]) => {
            const str = value === null || value === undefined ? '' : String(value);
            writePreference(`pack_${key}`, str);
        });
    }, [filters]);

    // Monotonic so two refreshes in one turn still notify listeners.
    // A boolean toggle cancels itself out and leaves the cleared list loading.
    const [forceUpdate, setForceUpdate] = useState(0);

    const applyPresetQuery = useCallback((query, { force = false } = {}) => {
        const trimmed = typeof query === 'string' ? query.trim() : '';
        if (!force && filtersRef.current.query === trimmed) {
            return;
        }
        const nextFilters = { ...filtersRef.current, query: trimmed };
        filtersRef.current = nextFilters;
        setFilters(nextFilters);
        setPageNumber(0);
        setPacks([]);
        setTotalPacks(null);
        setHasMore(false);
        setError(false);
        setForceUpdate((n) => n + 1);
    }, []);

    // Preset searches from router state, window context, or URL (?levelId=).
    // Only apply on the packs list so other routes don't rewrite pack filters.
    useEffect(() => {
        if (!isPacksListPath(location.pathname)) {
            return;
        }

        const stateQuery = location.state?.packSearchQuery;
        if (typeof stateQuery === 'string' && stateQuery.trim()) {
            applyPresetQuery(stateQuery, { force: true });
            navigate(
                { pathname: location.pathname, search: location.search },
                { replace: true, state: null },
            );
            return;
        }

        if (window.packSearchContext?.query) {
            const contextQuery = window.packSearchContext.query;
            delete window.packSearchContext;
            applyPresetQuery(contextQuery, { force: true });
            return;
        }

        const urlParams = new URLSearchParams(location.search);
        const levelId = urlParams.get('levelId');
        if (levelId) {
            applyPresetQuery(`levelId:${levelId}`);
        }
    }, [location.pathname, location.search, location.key, location.state, applyPresetQuery, navigate]);

    // Debounced + cancellation-aware request runner. Filter / query changes
    // wait 500ms (collapsing rapid keystrokes into one request); pagination
    // bypasses the debounce via `runRequest.flush`.
    const runRequest = useDebouncedRequest(500);

    const listRequestSeq = useRef(0);

    // Pack browsing function (page-exclusive)
    const fetchPacks = useCallback(async ({ immediate = false } = {}) => {
        const seq = ++listRequestSeq.current;
        const stillCurrent = () => seq === listRequestSeq.current;
        setLoading(true);
        setError(false);

        const currentFilters = filtersRef.current;
        const trimmedQuery = currentFilters.query.trim();
        const packLookupId = parseHashtagPackQuery(trimmedQuery);
        const runner = pageNumber > 0 || immediate ? runRequest.flush : runRequest;

        if (packLookupId && pageNumber === 0) {
            try {
                const response = await runner(({ signal }) =>
                    api.get(routes.database.levels.packs.byId(packLookupId), { signal })
                );
                if (!stillCurrent()) return;
                const pack = response.data;
                setPacks(pack ? [pack] : []);
                setTotalPacks(pack ? 1 : 0);
                setHasMore(false);
                setLoading(false);
                return;
            } catch (error) {
                if (!stillCurrent()) return;
                if (axios.isCancel(error)) {
                    setLoading(false);
                    return;
                }
                setPacks([]);
                setTotalPacks(0);
                setHasMore(false);
                setLoading(false);
                if (error.response?.status !== 404) {
                    console.error('Error fetching pack by id:', error);
                }
                return;
            }
        }

        const params = {
            offset: pageNumber * 30,
            limit: 30,
            sort: currentFilters.sort,
            order: currentFilters.order
        };

        // Add search parameters
        if (trimmedQuery) params.query = trimmedQuery;
        if (currentFilters.viewMode !== 'all') params.viewMode = currentFilters.viewMode;
        if (currentFilters.myLikesOnly) params.myLikesOnly = currentFilters.myLikesOnly;

        try {
            const response = await runner(({ signal }) =>
                api.get(routes.database.levels.packs.root(), { params, signal })
            );
            if (!stillCurrent()) return;
            const newPacks = response.data.packs || [];
            const total = response.data.total ?? 0;

            // Use functional updates to avoid race conditions
            setPacks(prevPacks => {
                if (pageNumber === 0) {
                    return newPacks;
                } else {
                    return [...prevPacks, ...newPacks];
                }
            });
            if (pageNumber === 0) {
                setTotalPacks(total);
            }
            setHasMore((pageNumber + 1) * 30 < total);
            setLoading(false);
        } catch (error) {
            if (!stillCurrent()) return;
            if (axios.isCancel(error)) {
                setLoading(false);
                return;
            }
            console.error('Error fetching packs:', error);
            setError(true);
            setLoading(false);
        }
    }, [pageNumber, runRequest]);

    // Centralized refresh function
    const triggerRefresh = useCallback(() => {
        setPageNumber(0);
        setPacks([]);
        setTotalPacks(null);
        setHasMore(false);
        setError(false);
        if (filtersRef.current.viewMode === 'favorites') {
            setFavorites([]);
        }
        setForceUpdate(n => n + 1);
    }, []);

    // Retry function for infinite scroll errors
    const retryLoadMore = useCallback(() => {
        if (error) {
            setError(false);
            setForceUpdate(n => n + 1);
        }
    }, [error]);

    // Load more function
    const loadMore = useCallback(() => {
        if (filtersRef.current.viewMode === 'favorites') {
            // Favorites don't support pagination, do nothing
            return;
        }
        if (hasMore && !loading && !error) {
            setPageNumber(prev => prev + 1);
        }
    }, [hasMore, loading, error]);


    // Favorites operations
    const fetchFavorites = useCallback(async () => {
        if (!user) {
            setFavorites([]);
            setTotalPacks(0);
            return;
        }

        setFavoritesLoading(true);
        setError(false);
        try {
            const response = await api.get(routes.database.levels.packs.favorites());
            const favoritePacks = response.data.packs || [];
            setFavorites(favoritePacks);
            setTotalPacks(favoritePacks.length);
        } catch (error) {
            console.error('Error fetching favorites:', error);
            setError(true);
            setFavorites([]);
            setTotalPacks(0);
        } finally {
            setFavoritesLoading(false);
        }
    }, [user]);

    // List fetch is owned by PackPage so a full reload on other routes
    // does not hit the packs API. forceUpdate is in the identity so
    // triggerRefresh still refetches while PackPage is mounted.
    const loadPackList = useCallback((options) => {
        if (filtersRef.current.viewMode === 'favorites') {
            return fetchFavorites();
        }
        return fetchPacks(options);
    }, [fetchFavorites, fetchPacks, forceUpdate]);

    // General pack operations (for page use)
    const createPack = async (packData) => {
        try {
            const response = await api.post(routes.database.levels.packs.root(), packData);
            // Caller refreshes once the create flow finishes (icon upload included).
            // Refreshing here as well clears the list twice in one turn.
            return response.data;
        } catch (error) {
            console.error('Error creating pack:', error);
            throw error;
        }
    };

    const updatePack = async (packId, updateData) => {
        try {
            const response = await api.put(routes.database.levels.packs.byId(packId), updateData);
            triggerRefresh();
            return response.data;
        } catch (error) {
            console.error('Error updating pack:', error);
            throw error;
        }
    };

    const deletePack = async (packId) => {
        try {
            await api.delete(routes.database.levels.packs.byId(packId));
            triggerRefresh();
        } catch (error) {
            console.error('Error deleting pack:', error);
            throw error;
        }
    };

    // Add level to pack
    const addLevelToPack = async (packId, levelId, sortOrder = null) => {
        try {
            const response = await api.post(routes.database.levels.packs.levels(packId), {
                levelId,
                sortOrder
            });
            return response.data;
        } catch (error) {
            console.error('Error adding level to pack:', error);
            throw error;
        }
    };

    // Remove level from pack
    const removeLevelFromPack = async (packId, levelId) => {
        try {
            await api.delete(routes.database.levels.packs.level(packId, levelId));
        } catch (error) {
            console.error('Error removing level from pack:', error);
            throw error;
        }
    };

    // Reorder levels in pack
    const reorderPackLevels = async (packId, levelOrders) => {
        try {
            await api.put(routes.database.levels.packs.levelsReorder(packId), {
                levelOrders
            });
        } catch (error) {
            console.error('Error reordering pack levels:', error);
            throw error;
        }
    };

    // Filter management
    const updateFilter = (key, value) => {
        setFilters(prev => ({ ...prev, [key]: value }));
    };

    const resetFilters = () => {
        setFilters({
            query: "",
            viewMode: LevelPackViewModes.PUBLIC,
            sort: DEFAULT_PACK_SORT,
            order: "DESC",
            myLikesOnly: false
        });
    };

    const toggleFavorite = useCallback(async (packId) => {
        try {
            // Determine desired state based on current favorite status
            const currentlyFavorited = packs.some(pack => pack.id === packId && pack.isFavorited);
            const desiredFavorited = !currentlyFavorited;
            
            const response = await api.put(routes.database.levels.packs.favorite(packId), { 
                favorited: desiredFavorited 
            });

            // Update the pack in the main packs list if it exists
            if (response.data.success) {
                setPacks(prevPacks =>
                    prevPacks.map(pack =>
                        pack.id === packId
                            ? { ...pack, isFavorited: response.data.favorited }
                            : pack
                    )
                );
            }

            return { success: true, isFavorited: response.data.favorited };
        } catch (error) {
            console.error('Error toggling favorite:', error);
            return { success: false};
        }
    }, [packs]);

    const getPackById = useCallback((packId) => {
        return packs.find(pack => pack.id === packId);
    }, [packs]);

    // Handle my likes toggle
    const handleMyLikesToggle = useCallback(() => {
        setFilters(prev => ({ ...prev, myLikesOnly: !prev.myLikesOnly }));
        triggerRefresh();
    }, [triggerRefresh]);

    const contextValue = {
        // Page-exclusive state for browsing/filtering
        packs,
        filters,
        loading,
        error,
        hasMore,
        pageNumber,
        totalPacks,

        // Favorites state
        favorites,
        favoritesLoading,

        // Page browsing actions
        fetchPacks,
        loadPackList,
        forceUpdate,
        triggerRefresh,
        loadMore,
        retryLoadMore,
        updateFilter,
        resetFilters,

        // Favorites operations
        getPackById,
        toggleFavorite,
        handleMyLikesToggle,

        // General pack operations (for page use)
        createPack,
        updatePack,
        deletePack,
        addLevelToPack,
        removeLevelFromPack,
        reorderPackLevels
    };

    return (
        <PackContext.Provider value={contextValue}>
            {props.children}
        </PackContext.Provider>
    )
}

// Hook for consuming the PackContext
export const usePackContext = () => {
    const context = useContext(PackContext);
    if (!context) {
        throw new Error('usePackContext must be used within a PackContextProvider');
    }
    return context;
};

export { PackContext, PackContextProvider }
export default PackContext
