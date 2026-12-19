import { routes } from '@/api/routes';
// tuf-search: #ReferencesPopup #referencesPopup #popups #difficulties #references
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import './referencespopup.css';
import api from '@/utils/api';
import { useAuth } from '@/contexts/AuthContext';
import { useDifficultyContext } from '@/contexts/DifficultyContext';
import { useTranslation } from 'react-i18next';
import { PopupShell } from '@/components/common/PopupShell';
import { CloseButton } from '@/components/common/buttons';
import { toast } from 'react-hot-toast';
import rollingIcon from '@/assets/icons/Rolling RITKnew.png';
import indexingIcon from '@/assets/icons/Indexing RITKnew.png';
import techIcon from '@/assets/icons/Tech RITKnew.png';
import keycountIcon from '@/assets/icons/Keycount RITKnew.png';
import pseudoIcon from '@/assets/icons/Pseudo RITKnew.png';
import keycountPlusIcon from '@/assets/icons/Kplus RITKnew.png';
import hideIcons from '@/assets/icons/RITK hidden.png'
import showIcons from '@/assets/icons/RITK visible.png'
import { hasFlag, permissionFlags } from '@/utils/UserPermissions';
import { getPrimaryVideoLink } from '@/utils/videoLink';
import { formatCreatorDisplay, ICON_SIZE, selectIconSize } from '@/utils/Utility';
import { AdofaiIcon, BellIcon, SparkleIcon, VideoLinkIcon } from '@/components/common/icons';
import CurationReferences, { CurationReferencesEdit } from './CurationReferences';
import {
  CURATION_TAB_IDS,
  formatCurationReferenceEditValue,
  getCurationSectionIds,
  parseCurationReferenceString,
} from './curationReferenceData';

const DIFFICULTY_TAB_IDS = ['P', 'G', 'U'];

const hexToRgb = (hex) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
};

const getBrightness = (color) => {
  const rgb = hexToRgb(color);
  if (!rgb) return 255; // Default to light text if color parsing fails
  // Using relative luminance formula
  return (rgb.r * 299 + rgb.g * 587 + rgb.b * 114) / 1000;
};

const getContrastColor = (backgroundColor) => {
  const brightness = getBrightness(backgroundColor);
  // If background is dark, adjust brightness proportionally
  if (brightness < 128) {
    const rgb = hexToRgb(backgroundColor);
    // Calculate boost based on how dark the background is
    const brightnessBoost = Math.round((128 - brightness) * 2);
    const r = Math.min(255, rgb.r + brightnessBoost);
    const g = Math.min(255, rgb.g + brightnessBoost);
    const b = Math.min(255, rgb.b + brightnessBoost);
    return `#${r.toString(16).padStart(2,'0')}${g.toString(16).padStart(2,'0')}${b.toString(16).padStart(2,'0')}`;
  }
  return backgroundColor;
};

// Define unique identifiers for each type
const TYPE_IDENTIFIERS = {
  'R': 'ROLLING',
  'I': 'INDEXING',
  'T': 'TECH',
  'K': 'KEYCOUNT',
  'K+': 'KEYCOUNT_PLUS',
  'P': 'PSEUDO'
};

// Reverse mapping for display
const TYPE_DISPLAY = {
  'ROLLING': 'R',
  'INDEXING': 'I',
  'TECH': 'T',
  'KEYCOUNT': 'K',
  'KEYCOUNT_PLUS': 'K+',
  'PSEUDO': 'P'
};


// Helper functions for type validation and conversion
const isValidTypeFormat = (type) => {
  if (!type) return true; // Empty type is valid
  
  // Check if the type contains only valid characters (including K+ as a single unit)
  const validChars = /^[RITKP]+$|^[RITKP]*K\+[RITKP]*$/;
  return validChars.test(type);
};

const toInternalType = (type) => {
  if (!type) return '';
  
  // Handle K+ as a special case first
  if (type === 'K+') return 'KEYCOUNT_PLUS';
  
  // Split into individual characters, but keep K+ as a unit
  const types = [];
  let i = 0;
  while (i < type.length) {
    if (type[i] === 'K' && type[i + 1] === '+') {
      types.push('K+');
      i += 2;
    } else {
      types.push(type[i]);
      i++;
    }
  }
  
  // Convert each character to internal format
  const internalTypes = types.map(t => {
    const internal = TYPE_IDENTIFIERS[t];
    if (!internal) {
      throw new Error(`Invalid reference type character: ${t}`);
    }
    return internal;
  });
  
  // Sort by type order
  return internalTypes.sort((a, b) => TYPE_ORDER[a] - TYPE_ORDER[b]).join('+');
};

const toDisplayType = (type) => {
  if (!type) return '';
  
  // Handle KEYCOUNT_PLUS as a special case
  if (type === 'KEYCOUNT_PLUS') return 'K+';
  
  // Split by + and convert each part
  return type.split('+')
    .map(part => TYPE_DISPLAY[part] || part)
    .join('');
};

const TYPE_ORDER = { 
  'ROLLING': 0, 
  'INDEXING': 1, 
  'TECH': 2, 
  'KEYCOUNT': 3, 
  'KEYCOUNT_PLUS': 4,
  'PSEUDO': 5,
};
const TYPE_LABELS = {
  'ROLLING': 'Rolling',
  'INDEXING': 'Indexing',
  'TECH': 'Tech',
  'KEYCOUNT': 'Keycount',
  'KEYCOUNT_PLUS': 'Keycount+',
  'PSEUDO': 'Pseudo'
};
const DEFAULT_TYPE_ICONS = {
  'ROLLING': rollingIcon,
  'INDEXING': indexingIcon,
  'TECH': techIcon,
  'KEYCOUNT': keycountIcon,
  'KEYCOUNT_PLUS': keycountPlusIcon,
  'PSEUDO': pseudoIcon
};

// Define type priority for sorting
const TYPE_PRIORITY = {
  'ROLLING': 0,
  'INDEXING': 1,
  'TECH': 2,
  'KEYCOUNT': 3,
  'KEYCOUNT_PLUS': 4,
  'PSEUDO': 5,
};

// Helper function to sort types by priority
const sortTypesByPriority = (types) => {
  return [...types].sort((a, b) => TYPE_PRIORITY[a] - TYPE_PRIORITY[b]);
};

// Helper function to generate combinations of a specific size
const generateCombinationsOfSize = (types, size) => {
  if (size === 1) return types.map(type => [type]);
  
  const combinations = [];
  for (let i = 0; i <= types.length - size; i++) {
    const head = types[i];
    const tailCombos = generateCombinationsOfSize(types.slice(i + 1), size - 1);
    combinations.push(...tailCombos.map(combo => [head, ...combo]));
  }
  return combinations;
};

// Generate all possible combinations of reference types
const generateTypeCombinations = () => {
  const baseTypes = ['ROLLING', 'INDEXING', 'TECH', 'KEYCOUNT', 'KEYCOUNT_PLUS', 'PSEUDO'];
  const combinations = new Set();
  
  // Add single types
  baseTypes.forEach(type => combinations.add(type));
  
  // Generate combinations of size 2-4
  for (let size = 2; size <= 5; size++) {
    const sizeCombos = generateCombinationsOfSize(baseTypes, size);
    sizeCombos.forEach(combo => {
      // Sort the combination by priority and join
      const sortedCombo = sortTypesByPriority(combo);
      combinations.add(sortedCombo.join('+'));
    });
  }
  
  // Convert to array and sort by length (descending) and first type priority
  return Array.from(combinations).sort((a, b) => {
    const typesA = a.split('+');
    const typesB = b.split('+');
    
    // Compare lengths first (longer combinations come first)
    if (typesA.length !== typesB.length) {
      return typesB.length - typesA.length;
    }
    
    // If lengths are equal, compare by priority of first type
    return TYPE_PRIORITY[typesA[0]] - TYPE_PRIORITY[typesB[0]];
  });
};

const REFERENCE_TYPE_COMBINATIONS = generateTypeCombinations();

// Update compareTypes function to use the new priority system
const compareTypes = (a, b) => {
  // Handle empty types (put them at the end)
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  
  // Split and sort both types by priority
  const typesA = a.split('+').sort((x, y) => TYPE_PRIORITY[x] - TYPE_PRIORITY[y]);
  const typesB = b.split('+').sort((x, y) => TYPE_PRIORITY[x] - TYPE_PRIORITY[y]);
  
  // Compare lengths first (longer combinations come first)
  if (typesA.length !== typesB.length) {
    return typesB.length - typesA.length;
  }
  
  // If lengths are equal, compare each type in order
  for (let i = 0; i < typesA.length; i++) {
    const diff = TYPE_PRIORITY[typesA[i]] - TYPE_PRIORITY[typesB[i]];
    if (diff !== 0) return diff;
  }
  
  return 0;
};

const WatchBellButton = ({
  watched,
  onClick,
  disabled,
  label,
}) => (
  <button
    type="button"
    className={`watch-bell-btn${watched ? ' watching' : ''}`}
    onClick={(event) => {
      event.stopPropagation();
      onClick();
    }}
    disabled={disabled}
    title={label}
    aria-label={label}
    aria-pressed={watched}
  >
    <BellIcon size={18} slashed={!watched} />
  </button>
);

const parseReferenceString = (str) => {
  const lines = str.split('\n').map(line => line.trim()).filter(Boolean);
  const references = [];

  for (const line of lines) {
    // Check if line contains a type (has a colon)
    if (line.includes(':')) {
      const [typePart, ...levelParts] = line.split(':').map(part => part.trim());
      if (!typePart || !levelParts.length) continue;


      // First validate the type format
      if (!isValidTypeFormat(typePart.toUpperCase())) {
        throw new Error(`Invalid reference type format: ${typePart}`);
      }

      // Then convert to internal format
      const type = toInternalType(typePart.toUpperCase());


      // Finally validate against allowed combinations
      if (!REFERENCE_TYPE_COMBINATIONS.includes(type)) {
        throw new Error(`Invalid reference type combination: ${typePart}`);
      }

      // Parse level IDs
      const levelIds = levelParts[0].split(',').map(id => parseInt(id.trim(), 10)).filter(id => Number.isInteger(id) && id > 0);

      // Add each level ID with the type
      levelIds.forEach(levelId => {
        references.push({ type, levelId });
      });
    } else {
      // Handle untyped references (no colon)
      const levelIds = line.split(',').map(id => parseInt(id.trim(), 10)).filter(id => Number.isInteger(id) && id > 0);
      levelIds.forEach(levelId => {
        references.push({ type: '', levelId });
      });
    }
  }
  return references;
};

const ReferencesPopup = ({ onClose, initialMode = "difficulty" }) => {
  const { t } = useTranslation(['components', 'common']);

  const { user } = useAuth();
  const { difficultyDict } = useDifficultyContext();
  const [references, setReferences] = useState([]);
  const [curationReferences, setCurationReferences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [curationLoading, setCurationLoading] = useState(true);
  const [error, setError] = useState(null);
  const [curationError, setCurationError] = useState(null);
  const [activeTab, setActiveTab] = useState('P');
  const [viewMode, setViewMode] = useState(initialMode === "curation" ? "curation" : "difficulty");
  const [curationTab, setCurationTab] = useState('charting');
  const [expandedDiffs, setExpandedDiffs] = useState(new Set());
  const [isEditMode, setIsEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editedLevelIds, setEditedLevelIds] = useState({});
  const [initialLevelIds, setInitialLevelIds] = useState({});
  const [editedCurationLevelIds, setEditedCurationLevelIds] = useState({});
  const [initialCurationLevelIds, setInitialCurationLevelIds] = useState({});
  const [isAllExpanded, setIsAllExpanded] = useState(false);
  const navigate = useNavigate();
  const [changedDifficulties, setChangedDifficulties] = useState(new Set());
  const [changedCurationTypes, setChangedCurationTypes] = useState(new Set());
  const [showHelp, setShowHelp] = useState(false);
  const helpRef = useRef(null);
  const [viewFormat, setViewFormat] = useState('extended'); // 'extended' or 'compact'
  const [watchedIds, setWatchedIds] = useState(() => new Set());
  const [watchSaving, setWatchSaving] = useState(false);

  const applyWatchedIds = (ids) => {
    setWatchedIds(new Set(
      (Array.isArray(ids) ? ids : [])
        .map((id) => Number(id))
        .filter((id) => Number.isInteger(id) && id > 0)
    ));
  };

  const groupDifficultyIds = (group) =>
    references
      .filter((ref) => String(ref.difficulty?.name || '').startsWith(group))
      .map((ref) => ref.difficulty.id);

  const isGroupWatched = (group) => {
    const ids = groupDifficultyIds(group);
    return ids.length > 0 && ids.every((id) => watchedIds.has(id));
  };

  const fetchReferences = async () => {
    setLoading(true);
    setCurationLoading(true);
    setError(null);
    setCurationError(null);
    const [difficultyResult, watches, curationResult] = await Promise.all([
      api.get(routes.database.references()).catch((err) => {
        console.error('Error fetching references:', err);
        return { error: err };
      }),
      user
        ? api.get(routes.database.referenceWatches()).catch((err) => {
            console.error('Error fetching reference watches:', err);
            return { data: { difficultyIds: [] } };
          })
        : Promise.resolve({ data: { difficultyIds: [] } }),
      api.get(routes.database.curationReferences()).catch((err) => {
        console.error('Error fetching curation references:', err);
        return { error: err };
      }),
    ]);
    if (difficultyResult.error) {
      setError(t('difficultyPopup.errors.loadFailed'));
    } else {
      setReferences(difficultyResult.data);
    }
    applyWatchedIds(watches.data?.difficultyIds);
    if (curationResult.error) {
      setCurationError(t('references.popup.errors.loadFailed'));
    } else {
      setCurationReferences(Array.isArray(curationResult.data) ? curationResult.data : []);
    }
    setLoading(false);
    setCurationLoading(false);
  };

  useEffect(() => {
    fetchReferences();
  }, [user?.id]);

  const toggleDifficultyWatch = async (difficultyId, difficultyName) => {
    if (!user || watchSaving) return;
    const nextWatched = !watchedIds.has(difficultyId);
    const previous = watchedIds;
    setWatchSaving(true);
    setWatchedIds((current) => {
      const next = new Set(current);
      if (nextWatched) next.add(difficultyId);
      else next.delete(difficultyId);
      return next;
    });
    try {
      const { data } = await api.put(routes.database.referenceWatch(difficultyId), {
        watched: nextWatched,
      });
      applyWatchedIds(data?.difficultyIds);
    } catch (err) {
      console.error('Error updating reference watch:', err);
      setWatchedIds(previous);
      toast.error(t('references.popup.watch.saveFailed', { name: difficultyName }));
    } finally {
      setWatchSaving(false);
    }
  };

  const toggleGroupWatch = async (group) => {
    if (!user || watchSaving) return;
    const nextWatched = !isGroupWatched(group);
    const previous = watchedIds;
    const groupIds = groupDifficultyIds(group);
    setWatchSaving(true);
    setWatchedIds((current) => {
      const next = new Set(current);
      groupIds.forEach((id) => {
        if (nextWatched) next.add(id);
        else next.delete(id);
      });
      return next;
    });
    try {
      const { data } = await api.put(routes.database.referenceWatchGroup(), {
        group,
        watched: nextWatched,
      });
      applyWatchedIds(data?.difficultyIds);
    } catch (err) {
      console.error('Error updating reference watch group:', err);
      setWatchedIds(previous);
      toast.error(t('references.popup.watch.saveFailed'));
    } finally {
      setWatchSaving(false);
    }
  };

  useEffect(() => {
    if (references.length > 0) {
      // Initialize editedLevelIds with current references
      const initialIds = {};
      references.forEach(ref => {
        // Group levels by type
        const groupedByType = ref.levels.reduce((acc, level) => {
          const type = level.type || '';
          if (!acc[type]) {
            acc[type] = [];
          }
          acc[type].push(level.id);
          return acc;
        }, {});

        // Sort types alphabetically, putting empty type at the end
        const sortedTypes = Object.keys(groupedByType).sort(compareTypes);

        // Format each group
        initialIds[ref.difficulty.id] = sortedTypes
          .map(type => {
            const levelIds = groupedByType[type].sort((a, b) => a - b);
            // Convert internal type back to display format for edit mode
            const displayType = toDisplayType(type);
            return displayType ? `${displayType}: ${levelIds.join(', ')}` : levelIds.join(', ');
          })
          .join('\n');
      });
      setEditedLevelIds(initialIds);
      setInitialLevelIds(initialIds);
    }
  }, [references]);

  useEffect(() => {
    if (curationReferences.length > 0) {
      const initialIds = {};
      curationReferences.forEach((ref) => {
        initialIds[ref.curationType.id] = formatCurationReferenceEditValue(ref.levels);
      });
      setEditedCurationLevelIds(initialIds);
      setInitialCurationLevelIds(initialIds);
    }
  }, [curationReferences]);

  const toggleDifficulty = (diffId) => {
    setExpandedDiffs(prev => {
      const newSet = new Set(prev);
      if (newSet.has(diffId)) {
        newSet.delete(diffId);
      } else {
        newSet.add(diffId);
      }
      return newSet;
    });
  };

  const handleTabChange = (direction) => {
    if (viewMode === 'curation') {
      const currentIndex = CURATION_TAB_IDS.indexOf(curationTab);
      const newIndex = (currentIndex + direction + CURATION_TAB_IDS.length) % CURATION_TAB_IDS.length;
      setCurationTab(CURATION_TAB_IDS[newIndex]);
      return;
    }
    const currentIndex = DIFFICULTY_TAB_IDS.indexOf(activeTab);
    const newIndex = (currentIndex + direction + DIFFICULTY_TAB_IDS.length) % DIFFICULTY_TAB_IDS.length;
    setActiveTab(DIFFICULTY_TAB_IDS[newIndex]);
  };

  const handleViewModeSwitch = () => {
    if (isEditMode) {
      setIsEditMode(false);
      setEditedLevelIds({});
      setInitialLevelIds({});
      setEditedCurationLevelIds({});
      setInitialCurationLevelIds({});
      setChangedDifficulties(new Set());
      setChangedCurationTypes(new Set());
    }
    setIsAllExpanded(false);
    setViewMode((prev) => (prev === 'difficulty' ? 'curation' : 'difficulty'));
  };

  const toggleAllDifficulties = () => {
    const currentTabRefs = viewMode === 'curation'
      ? getCurationSectionIds(curationReferences, curationTab)
      : references
          .filter(ref => ref.difficulty.name.startsWith(activeTab))
          .map(ref => ref.difficulty.id);
    
    setExpandedDiffs(prev => {
      const newSet = new Set(prev);
      currentTabRefs.forEach(id => {
        if (!isAllExpanded) {
          newSet.add(id);
        } else {
          newSet.delete(id);
        }
      });
      return newSet;
    });
    setIsAllExpanded(!isAllExpanded);
  };

  const handleEditModeToggle = () => {
    if (isEditMode) {
      setIsEditMode(false);
      setEditedLevelIds({});
      setInitialLevelIds({});
      setEditedCurationLevelIds({});
      setInitialCurationLevelIds({});
      setChangedDifficulties(new Set());
      setChangedCurationTypes(new Set());
    } else {
      setIsEditMode(true);
      if (viewMode === 'curation') {
        const initialIds = {};
        curationReferences.forEach((ref) => {
          initialIds[ref.curationType.id] = formatCurationReferenceEditValue(ref.levels);
        });
        setEditedCurationLevelIds(initialIds);
        setInitialCurationLevelIds(initialIds);
        setChangedCurationTypes(new Set());
      } else {
        const initialIds = {};
        references.forEach(ref => {

          // Group levels by type
          const groupedByType = ref.levels.reduce((acc, level) => {
            const type = level.type || '';
            if (!acc[type]) {
              acc[type] = [];
            }
            acc[type].push(level.id);
            return acc;
          }, {});
          

          // Sort types alphabetically, putting empty type at the end
          const sortedTypes = Object.keys(groupedByType).sort(compareTypes);
          
          // Format each group
          initialIds[ref.difficulty.id] = sortedTypes
            .map(type => {
              const levelIds = groupedByType[type].sort((a, b) => a - b);
              // Convert internal type back to display format for edit mode
              const displayType = toDisplayType(type);

              return displayType ? `${displayType}: ${levelIds.join(', ')}` : levelIds.join(', ');
            })
            .join('\n');


        });
        setEditedLevelIds(initialIds);
        setInitialLevelIds(initialIds);
        setChangedDifficulties(new Set());
      }
    }
  };

  const handleLevelIdsChange = (diffId, value) => {
    setEditedLevelIds(prev => ({
      ...prev,
      [diffId]: value
    }));
    setChangedDifficulties(prev => {
      const newSet = new Set(prev);
      newSet.add(diffId);
      return newSet;
    });
  };

  const handleCurationLevelIdsChange = (typeId, value) => {
    setEditedCurationLevelIds((prev) => ({
      ...prev,
      [typeId]: value
    }));
    setChangedCurationTypes((prev) => {
      const next = new Set(prev);
      next.add(typeId);
      return next;
    });
  };

  const handleSaveChanges = async (targetId) => {
    setSaving(true);
    try {
      const isCuration = viewMode === 'curation';
      const newReferences = isCuration
        ? parseCurationReferenceString(editedCurationLevelIds[targetId])
        : parseReferenceString(editedLevelIds[targetId]);
      await api.put(
        isCuration
          ? routes.database.curationReferencesBulk(targetId)
          : routes.database.referencesBulk(targetId),
        { references: newReferences }
      );

      if (isCuration) {
        setChangedCurationTypes((prev) => {
          const next = new Set(prev);
          next.delete(targetId);
          return next;
        });
      } else {
        setChangedDifficulties(prev => {
          const newSet = new Set(prev);
          newSet.delete(targetId);
          return newSet;
        });
      }

      await fetchReferences();
      toast.success(t('references.popup.messages.saveSuccess'));
    } catch (error) {
      console.error('Error saving references:', error);
      const missing = error?.response?.data?.missingLevelIds;
      if (Array.isArray(missing) && missing.length) {
        toast.error(t('references.popup.errors.missingLevels', { ids: missing.join(', ') }));
      } else {
        toast.error(
          error?.response?.data?.error
          || error?.message
          || t('references.popup.errors.saveFailed')
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const renderLevelRow = (level, type, options = {}) => (
    <div key={level.id} className="level-row">
      <span className="level-id">#{level.id}</span>
      <div className="level-info">
        <a 
          href={`/levels/${level.id}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(`/levels/${level.id}`);
          }}
          className="level-song"
        >
          {level.song}
          <svg className="external-link-icon" viewBox="0 0 24 24" width="12" height="12">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3" fill="none" stroke="currentColor" strokeWidth="2"/>
          </svg>
        </a>
        {type && (
          <div className="level-type-badges">
            {options.labelType ? (
              <span
                className="level-type-badge"
                style={{ backgroundColor: options.badgeColor || '#888888' }}
              >
                {type}
              </span>
            ) : (
              type.split('+').map((t) => (
                <span key={t} className="level-type-badge" style={{ backgroundColor: getTypeColor(t) }}>
                  {TYPE_LABELS[t]}
                </span>
              ))
            )}
          </div>
        )}
      </div>
      <span className="level-artist">{level.artist}</span>
      <span className="level-creator">{formatCreatorDisplay(level)}</span>
      {level.videoLink && (
        <a 
          href={getPrimaryVideoLink(level.videoLink)} 
          target="_blank" 
          rel="noopener noreferrer"
          className="video-link"
          onClick={(e) => e.stopPropagation()}
        >
          <VideoLinkIcon url={level.videoLink} className="youtube-icon" />
        </a>
      )}
    </div>
  );

  const renderReferenceTypeSection = (type, levels) => {
    if (!levels || levels.length === 0) return null;


    return (
      <div className="reference-type-section">
        <div className="reference-type-header" style={{ paddingBottom: type.length > 0 ? '' : '0.5rem' }}>
          {type ? (
            <div className="reference-type-icons">
              {type.split('+').map((t, index, array) => {
                return (
                  <div key={t} className="reference-type-icon-container">
                    <img 
                      src={DEFAULT_TYPE_ICONS[t]} 
                      alt={t}
                      className="reference-type-icon"
                    />
                    <div className="reference-type-icon-label-container">
                      <span className="reference-type-icon-label">{TYPE_LABELS[t]}</span>
                    </div>
                    {index < array.length - 1 && (
                      <span className="reference-type-separator">+</span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <span className="no-type-label">{t('references.popup.noType')}</span>
          )}
          <span className="reference-type-count">
            {levels.length === 1 
              ? t('references.popup.levelCount.singular')
              : t('references.popup.levelCount.plural', { count: levels.length })}
          </span>
        </div>
        <div className="reference-type-levels">
          {levels.map(level => renderLevelRow(level, type))}
        </div>
      </div>
    );
  };

  const renderTabContent = (tabPrefix) => (
    <div className="tab-content">
      {references
        .filter(ref => ref.difficulty.name.startsWith(tabPrefix))
        .map((ref) => {
          const difficultyInfo = difficultyDict[ref.difficulty.id] || ref.difficulty;
          
          // Group levels by reference type
          const levelsByType = ref.levels.reduce((acc, level) => {
            const type = level.type || ''; // Empty string for no type
            if (!acc[type]) {
              acc[type] = [];
            }
            acc[type].push(level);
            return acc;
          }, {});

          // Sort types, placing untyped references last
          const sortedTypes = Object.keys(levelsByType).sort(compareTypes);

          return (
            <div 
              key={ref.difficulty.id} 
              className={`difficulty-section ${expandedDiffs.has(ref.difficulty.id) ? 'expanded' : ''}`}
              style={{ 
                backgroundColor: `${difficultyInfo.color}1a`,
                borderLeft: `4px solid ${difficultyInfo.color}`
              }}
            >
              <div 
                className="difficulty-header"
                onClick={() => toggleDifficulty(ref.difficulty.id)}
              >
                <div className="difficulty-info">
                  <img 
                    src={selectIconSize(difficultyDict[difficultyInfo.id]?.icon, ICON_SIZE.MEDIUM)} 
                    alt={difficultyInfo.name}
                    className="difficulty-icon"
                  />
                  <h3 
                    className="difficulty-name" 
                    style={{ 
                      color: getContrastColor(difficultyInfo.color),
                      textShadow: getBrightness(difficultyInfo.color) < 128 
                        ? '0 1px 2px rgba(0, 0, 0, 0.5)'
                        : 'none'
                    }}
                  >
                    {difficultyInfo.name}
                  </h3>
                  <h4>
                    {difficultyInfo.id < 53 ? `${difficultyInfo.baseScore}PP` : ''}
                  </h4>
                </div>
                <div className="header-right">
                  {user && (
                    <WatchBellButton
                      watched={watchedIds.has(ref.difficulty.id)}
                      disabled={watchSaving}
                      label={watchedIds.has(ref.difficulty.id)
                        ? t('references.popup.watch.unwatchDifficulty', { name: difficultyInfo.name })
                        : t('references.popup.watch.watchDifficulty', { name: difficultyInfo.name })}
                      onClick={() => toggleDifficultyWatch(ref.difficulty.id, difficultyInfo.name)}
                    />
                  )}
                  <span className="level-count">
                    {ref.levels.length === 1 
                      ? t('references.popup.levelCount.singular')
                      : t('references.popup.levelCount.plural', { count: ref.levels.length })}
                  </span>
                  <span className="expand-icon">
                    {expandedDiffs.has(ref.difficulty.id) ? '▼' : '▶'}
                  </span>
                </div>
              </div>
              
              {expandedDiffs.has(ref.difficulty.id) && (
                <div className="levels-list">
                  {viewFormat === 'compact' ? (
                    // In compact view, show all levels in a single list
                    sortedTypes.map(type => 
                      levelsByType[type] && levelsByType[type].map(level => renderLevelRow(level, level.type))
                    )
                  ) : (
                    // In extended view, group by type
                    <>
                      {sortedTypes.map(type => 
                        levelsByType[type] && renderReferenceTypeSection(type, levelsByType[type])
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
    </div>
  );

  const renderEditModeContent = (tabPrefix) => (
    <div className="edit-mode-content">
      {references
        .filter(ref => ref.difficulty.name.startsWith(tabPrefix))
        .map((ref) => {
          const difficultyInfo = difficultyDict[ref.difficulty.id] || ref.difficulty;
          const hasChanges = changedDifficulties.has(ref.difficulty.id);
          
          return (
            <div key={ref.difficulty.id} className="edit-difficulty-row">
              <div 
                className="edit-difficulty-name"
                style={{ 
                  color: getContrastColor(difficultyInfo.color),
                  backgroundColor: `${difficultyInfo.color}1a`,
                  borderLeft: `4px solid ${difficultyInfo.color}`
                }}
              >
                <img 
                  src={selectIconSize(difficultyDict[difficultyInfo.id]?.icon, ICON_SIZE.MEDIUM)} 
                  alt={difficultyInfo.name} 
                  className="difficulty-icon"
                />
                {difficultyInfo.name}
                {user && (
                  <WatchBellButton
                    watched={watchedIds.has(ref.difficulty.id)}
                    disabled={watchSaving}
                    label={watchedIds.has(ref.difficulty.id)
                      ? t('references.popup.watch.unwatchDifficulty', { name: difficultyInfo.name })
                      : t('references.popup.watch.watchDifficulty', { name: difficultyInfo.name })}
                    onClick={() => toggleDifficultyWatch(ref.difficulty.id, difficultyInfo.name)}
                  />
                )}
              </div>
              <div className="edit-level-ids">
                <textarea
                  value={editedLevelIds[ref.difficulty.id] || ''}
                  onChange={(e) => handleLevelIdsChange(ref.difficulty.id, e.target.value)}
                  placeholder={t('references.popup.editMode.placeholder')}
                />
                {hasChanges && (
                  <div className="difficulty-actions">
                    <button 
                      className={`save-changes-btn ${saving ? 'saving' : ''}`}
                      onClick={() => handleSaveChanges(ref.difficulty.id)}
                      disabled={saving}
                    >
                      {saving ? t('loading.saving', { ns: 'common' }) : t('references.popup.buttons.saveChanges')}
                    </button>
                    <button 
                      className="cancel-edit-btn"
                      onClick={() => {
                        setEditedLevelIds(prev => ({
                          ...prev,
                          [ref.difficulty.id]: initialLevelIds[ref.difficulty.id]
                        }));
                        setChangedDifficulties(prev => {
                          const newSet = new Set(prev);
                          newSet.delete(ref.difficulty.id);
                          return newSet;
                        });
                      }}
                      disabled={saving}
                    >
                      {t('buttons.cancel', { ns: 'common' })}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
    </div>
  );

  // Add useEffect for keyboard listeners
  useEffect(() => {
    const handleKeyPress = (e) => {
      // Don't handle keyboard events when in edit mode
      if (isEditMode) return;

      switch (e.key) {
        case 'ArrowLeft':
          handleTabChange(-1);
          break;
        case 'ArrowRight':
          handleTabChange(1);
          break;
        default:
          break;
      }
    };

    // Add event listener when component mounts
    window.addEventListener('keydown', handleKeyPress);

    // Clean up event listener when component unmounts
    return () => {
      window.removeEventListener('keydown', handleKeyPress);
    };
  }, [onClose, activeTab, curationTab, viewMode, handleTabChange, isEditMode]);

  // Add click outside handler for help popup
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (helpRef.current && !helpRef.current.contains(event.target)) {
        setShowHelp(false);
      }
    };

    if (showHelp) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showHelp]);

  // Add helper function for type colors
  const getTypeColor = (type) => {
    switch (type) {
      case 'ROLLING': return '#ff4444';
      case 'INDEXING': return '#44ff44';
      case 'TECH': return '#4444ff';
      case 'KEYCOUNT': return '#ffff44';
      case 'KEYCOUNT_PLUS': return '#ff8844';
      case 'PSEUDO': return '#ccc';
      default: return '#888888';
    }
  };

  return (
    <PopupShell
      onClose={onClose}
      overlayClassName="references-popup-overlay"
      panelClassName="references-popup"
    >
        <div className="popup-header">
          <CloseButton
            variant="floating"
            onClick={onClose}
            aria-label={t('references.popup.buttons.close')}
          />
          
          <div className="tab-navigation">
            <button className="nav-arrow left" onClick={() => handleTabChange(-1)}>
              <svg viewBox="0 0 24 24" width="24" height="24">
                <path d="M15 6L9 12L15 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            <h2>
              {viewMode === 'curation'
                ? t(`references.popup.tabs.${curationTab}`)
                : t('references.popup.title', { tab: activeTab })}
            </h2>
            <button className="nav-arrow right" onClick={() => handleTabChange(1)}>
              <svg viewBox="0 0 24 24" width="24" height="24">
                <path d="M9 6L15 12L9 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </div>

          <div className="header-buttons">
            <button 
              className="help-button"
              onClick={() => setShowHelp(!showHelp)}
              title={t('references.popup.buttons.help')}
            >
              ?
            </button>
            {!isEditMode && (
              <>
                <button 
                  className="toggle-all-btn"
                  onClick={toggleAllDifficulties}
                >
                  {isAllExpanded ? t('references.popup.buttons.collapseAll') : t('references.popup.buttons.expandAll')}
                </button>
                <button 
                  className="view-format-btn"
                  onClick={() => setViewFormat(prev => prev === 'extended' ? 'compact' : 'extended')}
                  title={viewFormat === 'extended' ? t('references.popup.buttons.switchToCompact') : t('references.popup.buttons.switchToExtended')}
                >
                  <img 
                    src={viewFormat === 'extended' ? showIcons : hideIcons} 
                    alt={viewFormat === 'extended' ? 'Switch to compact view' : 'Switch to extended view'}
                  />
                </button>
              </>
            )}
          <div className="header-buttons-end">
          {user && hasFlag(user, permissionFlags.SUPER_ADMIN) && (
            <button 
              className="edit-mode-btn"
              onClick={handleEditModeToggle}
              disabled={saving}
            >
              {isEditMode ? t('references.popup.buttons.viewMode') : t('references.popup.buttons.editMode')}
            </button>
          )}
          {user && viewMode === 'difficulty' && (
            <WatchBellButton
              watched={isGroupWatched(activeTab)}
              disabled={watchSaving}
              label={isGroupWatched(activeTab)
                ? t('references.popup.watch.unwatchGroup', { group: activeTab })
                : t('references.popup.watch.watchGroup', { group: activeTab })}
              onClick={() => toggleGroupWatch(activeTab)}
            />
          )}
            <button
              type="button"
              className="view-mode-switch-btn"
              onClick={handleViewModeSwitch}
              title={viewMode === 'difficulty'
                ? t('references.popup.buttons.goToCuration')
                : t('references.popup.buttons.goToDifficulty')}
              aria-label={viewMode === 'difficulty'
                ? t('references.popup.buttons.goToCuration')
                : t('references.popup.buttons.goToDifficulty')}
            >
              {viewMode === 'difficulty'
                ? <SparkleIcon size={18} color="currentColor" />
                : <AdofaiIcon size={18} color="currentColor" rotation={-20} />}
            </button>
          </div>
          </div>


        </div>

        {viewMode === 'curation' && curationLoading ? (
          <div className="loading">{t('references.popup.loading')}</div>
        ) : viewMode === 'curation' && curationError ? (
          <div className="error">{curationError}</div>
        ) : viewMode !== 'curation' && loading ? (
          <div className="loading">{t('references.popup.loading')}</div>
        ) : viewMode !== 'curation' && error ? (
          <div className="error">{error}</div>
        ) : (
          <>
            {showHelp && (
              <div className="help-popup" ref={helpRef}>
                <div className="help-content">
                  {viewMode === 'curation' ? (
                    <>
                      <h3>{t('references.popup.curationHelp.title')}</h3>
                      <p>{t('references.popup.curationHelp.description')}</p>
                      <h4>{t('references.popup.curationHelp.charting.title')}</h4>
                      <p>{t('references.popup.curationHelp.charting.body')}</p>
                      <h4>{t('references.popup.curationHelp.vfx.title')}</h4>
                      <p>{t('references.popup.curationHelp.vfx.body')}</p>
                      <h4>{t('references.popup.curationHelp.types.title')}</h4>
                      <p>{t('references.popup.curationHelp.types.body')}</p>
                      {isEditMode && (
                        <>
                          <h4>{t('references.popup.editMode.help.format.title')}</h4>
                          <ul>
                            <li>{t('references.popup.editMode.curationFormat.typed')}</li>
                            <li>{t('references.popup.editMode.curationFormat.noType')}</li>
                          </ul>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      <h3>{t(isEditMode ? 'references.popup.editMode.help.title' : 'references.popup.help.title')}</h3>
                      <p>{t(isEditMode ? 'references.popup.editMode.help.description' : 'references.popup.help.description')}</p>
                      
                      <h4>{t(isEditMode ? 'references.popup.editMode.help.types.title' : 'references.popup.help.types.title')}</h4>
                      <ul>
                        <li><strong>R:</strong> {t(isEditMode ? 'references.popup.editMode.help.types.R' : 'references.popup.help.types.R')}</li>
                        <li><strong>I:</strong> {t(isEditMode ? 'references.popup.editMode.help.types.I' : 'references.popup.help.types.I')}</li>
                        <li><strong>T:</strong> {t(isEditMode ? 'references.popup.editMode.help.types.T' : 'references.popup.help.types.T')}</li>
                        <li><strong>K:</strong> {t(isEditMode ? 'references.popup.editMode.help.types.K' : 'references.popup.help.types.K')}</li>
                      </ul>

                      {isEditMode && (
                        <>
                          <h4>{t('references.popup.editMode.help.format.title')}</h4>
                          <ul>
                            <li>{t('references.popup.editMode.help.format.single')}</li>
                            <li>{t('references.popup.editMode.help.format.multiple')}</li>
                            <li>{t('references.popup.editMode.help.format.noType')}</li>
                          </ul>

                          <h4>{t('references.popup.editMode.help.rules.title')}</h4>
                          <ul>
                            {t('references.popup.editMode.help.rules.list', { returnObjects: true }).map((rule, index) => (
                              <li key={index}>{rule}</li>
                            ))}
                          </ul>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
            <div className="tabs-container">
              {viewMode === 'curation' ? (
                <div
                  className={`tabs-slider ${viewFormat === 'compact' ? 'compact-view' : ''}`}
                  style={{
                    transform: `translateX(${curationTab === 'charting' ? '0' : '-125%'})`
                  }}
                >
                  {isEditMode ? (
                    <>
                      <div className="tab-content edit-mode">
                        <CurationReferencesEdit
                          tab="charting"
                          items={curationReferences}
                          editedLevelIds={editedCurationLevelIds}
                          onChange={handleCurationLevelIdsChange}
                          onSave={handleSaveChanges}
                          onCancel={(id) => {
                            setEditedCurationLevelIds(prev => ({
                              ...prev,
                              [id]: initialCurationLevelIds[id]
                            }));
                            setChangedCurationTypes(prev => {
                              const newSet = new Set(prev);
                              newSet.delete(id);
                              return newSet;
                            });
                          }}
                          saving={saving}
                          changedIds={changedCurationTypes}
                        />
                      </div>
                      <div className="tab-content edit-mode">
                        <CurationReferencesEdit
                          tab="vfx"
                          items={curationReferences}
                          editedLevelIds={editedCurationLevelIds}
                          onChange={handleCurationLevelIdsChange}
                          onSave={handleSaveChanges}
                          onCancel={(id) => {
                            setEditedCurationLevelIds(prev => ({
                              ...prev,
                              [id]: initialCurationLevelIds[id]
                            }));
                            setChangedCurationTypes(prev => {
                              const newSet = new Set(prev);
                              newSet.delete(id);
                              return newSet;
                            });
                          }}
                          saving={saving}
                          changedIds={changedCurationTypes}
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <CurationReferences
                        tab="charting"
                        items={curationReferences}
                        expandedIds={expandedDiffs}
                        onToggle={toggleDifficulty}
                        viewFormat={viewFormat}
                        renderLevelRow={renderLevelRow}
                      />
                      <CurationReferences
                        tab="vfx"
                        items={curationReferences}
                        expandedIds={expandedDiffs}
                        onToggle={toggleDifficulty}
                        viewFormat={viewFormat}
                        renderLevelRow={renderLevelRow}
                      />
                    </>
                  )}
                </div>
              ) : (
                <div 
                  className={`tabs-slider ${viewFormat === 'compact' ? 'compact-view' : ''}`}
                  style={{ 
                    transform: `translateX(${activeTab === 'P' ? '0' : activeTab === 'G' ? '-125%' : '-250%'})` 
                  }}
                >
                  {!isEditMode ? (
                    <>
                      <div className="tab-content">{renderTabContent('P')}</div>
                      <div className="tab-content">{renderTabContent('G')}</div>
                      <div className="tab-content">{renderTabContent('U')}</div>
                    </>
                  ) : (
                    <>
                      <div className="tab-content edit-mode">{renderEditModeContent('P')}</div>
                      <div className="tab-content edit-mode">{renderEditModeContent('G')}</div>
                      <div className="tab-content edit-mode">{renderEditModeContent('U')}</div>
                    </>
                  )}
                </div>
              )}
            </div>
          </>
        )}
    </PopupShell>
  );
}; 

export default ReferencesPopup;