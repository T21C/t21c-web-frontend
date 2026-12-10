import { routes } from '@/api/routes';
// tuf-search: #DifficultyContext #difficultyContext
/* eslint-disable react/prop-types */
import { createContext, useState, useEffect, useContext, useRef } from "react";
import api from "@/utils/api";
import { readCatalog, writeCatalog } from "@/utils/storage/catalogCache";
import { ICON_SIZE, selectIconSize } from "@/utils/Utility";

const DifficultyContext = createContext();

export const useDifficultyContext = () => {
    const context = useContext(DifficultyContext);
    if (!context) {
        throw new Error('useDifficultyContext must be used within a DifficultyContextProvider');
    }
    return context;
};

const DifficultyContextProvider = (props) => {
    const [difficultyDict, setDifficultyDict] = useState({});
    const [difficulties, setDifficulties] = useState([]);
    const [noLegacyDifficulties, setNoLegacyDifficulties] = useState([]);
    const [curationTypes, setCurationTypes] = useState([]);
    const [curationTypesDict, setCurationTypesDict] = useState({});
    const [tags, setTags] = useState([]);
    const [tagsDict, setTagsDict] = useState({});
    const [loading, setLoading] = useState(true);
    const [curationTypesLoading, setCurationTypesLoading] = useState(true);
    const [tagsLoading, setTagsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [curationTypesError, setCurationTypesError] = useState(null);
    const [tagsError, setTagsError] = useState(null);

    const fetchDifficulties = async (update = true) => {
        try {
            setLoading(true);
            setError(null);

            let diffsArray = [];
            let refresh = update;
            if (!refresh) {
                const cached = await readCatalog('difficulties');
                if (Array.isArray(cached) && cached.length) diffsArray = cached;
                else refresh = true;
            }
            if (refresh) {
                const response = await api.get(routes.database.difficulties.root(), {
                    headers: {
                        'Cache-Control': 'no-cache',
                    }
                });
                diffsArray = response.data;

                if (!diffsArray || !Array.isArray(diffsArray)) {
                    throw new Error('Invalid server response format');
                }
            }
            const normalizedDiffs = diffsArray.map((diff) => ({
                ...diff,
                icon: selectIconSize(diff.icon, ICON_SIZE.MEDIUM),
            }));
            if (refresh && normalizedDiffs.length) {
                try {
                    await writeCatalog('difficulties', normalizedDiffs);
                } catch (storageError) {
                    console.error('Error setting difficulty cache:', storageError);
                }
            }
            const diffsDict = {};
            normalizedDiffs.forEach((diff) => {
                diffsDict[diff.id] = diff;
            });
            setDifficulties(normalizedDiffs);
            setDifficultyDict(diffsDict);
        } catch (err) {
            console.error('Error fetching difficulties:', err);
            setError(err.message || 'Failed to fetch difficulties');
        } finally {
            setLoading(false);
        }
    };

    const fetchCurationTypes = async (update = true) => {
        try {
            setCurationTypesLoading(true);
            setCurationTypesError(null);

            let typesArray = [];
            let refresh = update;
            if (!refresh) {
                const cached = await readCatalog('curationTypes');
                if (Array.isArray(cached) && cached.length) typesArray = cached;
                else refresh = true;
            }
            if (refresh) {
                const response = await api.get(`${routes.admin.curations.root()}/types`, {
                    headers: {
                        'Cache-Control': 'no-cache',
                    }
                });
                typesArray = response.data;

                if (!typesArray || !Array.isArray(typesArray)) {
                    throw new Error('Invalid server response format for curation types');
                }
            }
            const normalizedTypes = typesArray.map((type) => ({
                ...type,
                icon: selectIconSize(type.icon, ICON_SIZE.SMALL),
            }));
            if (refresh && normalizedTypes.length) {
                try {
                    await writeCatalog('curationTypes', normalizedTypes);
                } catch (storageError) {
                    console.error('Error setting curation type cache:', storageError);
                }
            }
            const typesDict = {};
            normalizedTypes.forEach((type) => {
                typesDict[type.id] = type;
            });
            setCurationTypes(normalizedTypes);
            setCurationTypesDict(typesDict);
        } catch (err) {
            console.error('Error fetching curation types:', err);
            setCurationTypesError(err.message || 'Failed to fetch curation types');
        } finally {
            setCurationTypesLoading(false);
        }
    };

    const fetchTags = async (update = true) => {
        try {
            setTagsLoading(true);
            setTagsError(null);

            let tagsArray = [];
            let refresh = update;
            if (!refresh) {
                const parsed = await readCatalog('tags');
                const knowsAutomatic = Array.isArray(parsed)
                    && parsed.length > 0
                    && Object.prototype.hasOwnProperty.call(parsed[0], 'isAutomatic');
                if (knowsAutomatic) tagsArray = parsed;
                else refresh = true;
            }
            if (refresh) {
                // Fetch fresh data from server with no-cache to ensure latest data
                const response = await api.get(`${routes.database.difficulties.root()}/tags`, {
                    headers: {
                        'Cache-Control': 'no-cache',
                    }
                });
                tagsArray = response.data;

                if (!tagsArray || !Array.isArray(tagsArray)) {
                    throw new Error('Invalid server response format for tags');
                }
            }
            const normalizedTags = tagsArray.map((tag) => ({
                ...tag,
                icon: selectIconSize(tag.icon, ICON_SIZE.SMALL),
            }));
            if (refresh && normalizedTags.length) {
                try {
                    await writeCatalog('tags', normalizedTags);
                } catch (storageError) {
                    console.error('Error setting tags cache:', storageError);
                }
            }
            const tagsDict = {};
            normalizedTags.forEach((tag) => {
                tagsDict[tag.id] = tag;
            });
            setTags(normalizedTags);
            setTagsDict(tagsDict);
        } catch (err) {
            console.error('Error fetching tags:', err);
            setTagsError(err.message || 'Failed to fetch tags');
        } finally {
            setTagsLoading(false);
        }
    };

    useEffect(() => {
        const runFetch = async () => {
            const hash = await api.get(`${routes.database.difficulties.root()}/hash`).then(res => res.data?.hash);
            const storedHash = localStorage.getItem('difficultiesHash');
            const doUpdate = hash !== storedHash;
            await Promise.all([fetchDifficulties(doUpdate), fetchCurationTypes(doUpdate), fetchTags(doUpdate)]);
            try {
                localStorage.setItem('difficultiesHash', hash);
            } catch {
                /* quota / private mode */
            }
        }
        runFetch().catch(err => console.error('Error fetching difficulties, curation types, and tags:', err));
    }, []);

    // Ensure noLegacyDifficulties is always in sync with difficulties
    useEffect(() => {
        setNoLegacyDifficulties(difficulties.filter(d => d.type !== 'LEGACY'));
    }, [difficulties]);

    const validateHash = async () => {
        const hash = await api.get(`${routes.database.difficulties.root()}/hash`).then(res => res.data?.hash);
        const storedHash = localStorage.getItem('difficultiesHash');
        if(hash !== storedHash) {
            await Promise.all([fetchDifficulties(true), fetchCurationTypes(true), fetchTags(true)]);
            try {
                localStorage.setItem('difficultiesHash', hash);
            } catch {
                /* quota / private mode */
            }
        }
    };

    const intervalRef = useRef(null);

    useEffect(() => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
        }
        intervalRef.current = setInterval(() => {
            validateHash().catch(err => console.error('Error validating hash:', err));
        }, 10 * 1000 * 60);
        
        return () => {
            if (intervalRef.current) {
                clearInterval(intervalRef.current);
            }
        };
    }, [validateHash]);
    return (
        <DifficultyContext.Provider 
            value={{ 
                difficulties,
                noLegacyDifficulties,
                setDifficulties,
                difficultyDict,
                setDifficultyDict,
                curationTypes,
                setCurationTypes,
                curationTypesDict,
                setCurationTypesDict,
                tags,
                setTags,
                tagsDict,
                setTagsDict,
                loading,
                setLoading,
                curationTypesLoading,
                setCurationTypesLoading,
                tagsLoading,
                setTagsLoading,
                error,
                setError,
                curationTypesError,
                setCurationTypesError,
                tagsError,
                setTagsError,
                reloadDifficulties: fetchDifficulties,
                reloadCurationTypes: fetchCurationTypes,
                reloadTags: fetchTags
            }}
        >
            {props.children}
        </DifficultyContext.Provider>
    );
};

export { DifficultyContext, DifficultyContextProvider }; 