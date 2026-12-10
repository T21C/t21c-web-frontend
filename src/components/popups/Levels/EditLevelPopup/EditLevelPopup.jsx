import { routes } from '@/api/routes';
// tuf-search: #EditLevelPopup #editLevelPopup #popups #levels #editLevel
import { useState, useEffect, useCallback, useMemo } from 'react';
import { PopupShell } from '@/components/common/PopupShell';
import './editlevelpopup.css';
import api from '@/utils/api';
import { RatingInput } from '@/components/common/selectors';
import { useDifficultyContext } from '@/contexts/DifficultyContext';
import { useTranslation } from 'react-i18next';
import AliasManagementPopup from './AliasManagementPopup';
import LevelUploadManagementPopup from '../LevelUploadManagementPopup/LevelUploadManagementPopup';
import LevelPayloadSwapPopup from '../LevelPayloadSwapPopup/LevelPayloadSwapPopup';
import { UploadIcon, RefreshIcon, GearIcon } from '@/components/common/icons';
import toast from 'react-hot-toast';
import { LevelCreditsEditPopup, levelNeedsCreditHydration } from '@/components/popups/Creators';
import { TagManagementPopup } from './TagManagementPopup';
import { ICON_SIZE, isCdnUrl, selectIconSize } from '@/utils/Utility';
import { useUnsavedClose } from '@/hooks/useUnsavedClose';
import { useAuth } from '@/contexts/AuthContext';
import { hasAnyFlag, hasFlag, permissionFlags } from '@/utils/UserPermissions';
import { CurationSettlePopup } from './CurationSettlePopup';
import { CurationDisplayPopup } from './CurationDisplayPopup';
import { Tooltip } from '@/components/common/display/Tooltip';
import { SongSelectorPopup } from '@/components/popups/Songs';
import { CloseButton } from '@/components/common/buttons';
import { VideoLinkResolver } from '@/components/common/cores/VideoLinkResolver';
import { ChartIcon, GraphIcon } from '@/components/common/icons';
import { AdminLevelChartStatsPopup } from './AdminLevelChartStatsPopup';
import { AdminLevelXaccCurvePopup } from './AdminLevelXaccCurvePopup';
import { AdminReasonPrompt } from '@/components/common/AdminReasonPrompt';
import { LevelMentionField } from '@/components/misc';
import { ToQueueField } from './ToQueueField';

export const EditLevelPopup = ({ level, onClose, onUpdate, isFromAnnouncementPage = false, isRemotelySettled = false }) => {
  const { t } = useTranslation(['components', 'common']);
  const { user } = useAuth();
  const isSuperAdmin = hasFlag(user, permissionFlags.SUPER_ADMIN);
  
  // Fields allowed for non-admin creators
  const ALLOWED_CREATOR_FIELDS = ['song', 'suffix', 'videoLink', 'dlLink', 'workshopLink'];
  
  // Check if a field is allowed for non-admin users
  const isFieldAllowed = (fieldName) => {
    if (isSuperAdmin) return true;
    return ALLOWED_CREATOR_FIELDS.includes(fieldName);
  };

  // Check if dlLink field should be disabled for non-admin creators
  // Based on server logic: canEdit && level.clears > 0 && level.dlLink && !isCdnUrl(level.dlLink)
  const isDlLinkDisabled = () => {
    if (isSuperAdmin) return false;
    if (!isFieldAllowed('dlLink')) return true;
    // Disable if level has clears and has a non-CDN dlLink
    // This matches server-side restriction in upload endpoint
    if (level?.clears > 0 && level?.dlLink && !isCdnUrl(level.dlLink)) {
      return true;
    }
    return false;
  };

  // Get disabled reason for dlLink field
  const getDlLinkDisabledReason = () => {
    if (isSuperAdmin) return null;
    if (!isFieldAllowed('dlLink')) return 'This field is only available to administrators';
    if (level?.clears > 0 && level?.dlLink && !isCdnUrl(level.dlLink)) {
      return 'Download link cannot be changed when level has clears and a non-CDN download link';
    }
    return null;
  };

  const [formData, setFormData] = useState({
    song: '',
    songId: null,
    songPassDedupDisabled: false,
    suffix: '',
    creator: '',
    charter: '',
    vfxer: '',
    team: '',
    diffId: '',
    previousDiffId: null,
    ppBaseScore: '',
    ppDiffId: '',
    baseScore: '',
    videoLink: '',
    dlLink: '',
    workshopLink: '',
    publicComments: '',
    description: '',
    notes: '',
    rerateNum: '',
    toRate: false,
    rerateReason: '',
    curationRerateNum: '',
    toCuration: false,
    curationBulk: false,
    curationRerateReason: '',
    isDeleted: false,
    isHidden: false,
    isAnnounced: false,
  });

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);
  const [isHideMode, setIsHideMode] = useState(false);
  const [isPermanentDeleteMode, setIsPermanentDeleteMode] = useState(false);
  const [reasonPrompt, setReasonPrompt] = useState(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const { difficulties } = useDifficultyContext();
  const xaccEditorLevel = useMemo(() => {
    const parsedBase =
      formData.baseScore !== null &&
      formData.baseScore !== '' &&
      !Number.isNaN(parseFloat(formData.baseScore))
        ? parseFloat(formData.baseScore)
        : null;
    const diffId =
      formData.diffId !== '' && formData.diffId != null
        ? Number(formData.diffId)
        : level?.diffId;
    const difficulty =
      difficulties?.find((d) => d.id === diffId) ?? level?.difficulty;
    const parsedPpBase =
      formData.ppBaseScore !== null &&
      formData.ppBaseScore !== '' &&
      !Number.isNaN(parseFloat(formData.ppBaseScore))
        ? parseFloat(formData.ppBaseScore)
        : null;
    return {
      ...level,
      diffId,
      baseScore:
        parsedBase ??
        (level?.baseScore > 0 ? level.baseScore : difficulty?.baseScore ?? null),
      ppBaseScore: parsedPpBase ?? level?.ppBaseScore ?? null,
      ppDiffId:
        formData.ppDiffId !== '' && formData.ppDiffId != null
          ? Number(formData.ppDiffId)
          : level?.ppDiffId ?? null,
      difficulty,
    };
  }, [level, formData.baseScore, formData.ppBaseScore, formData.ppDiffId, formData.diffId, difficulties]);
  const [showAliasManagement, setShowAliasManagement] = useState(false);
  const [showPayloadSwap, setShowPayloadSwap] = useState(false);
  const [showCurationDisplay, setShowCurationDisplay] = useState(false);
  const [showUploadManagement, setShowUploadManagement] = useState(false);
  const [showTagManagement, setShowTagManagement] = useState(false);
  const [showCurationSettle, setShowCurationSettle] = useState(false);
  const [levelTags, setLevelTags] = useState([]);
  const [isExternallyAvailable, setIsExternallyAvailable] = useState(false);
  const [isRefreshingTags, setIsRefreshingTags] = useState(false);
  const [showSongSelector, setShowSongSelector] = useState(false);
  const [showChartStatsPopup, setShowChartStatsPopup] = useState(false);
  const [showXaccCurvePopup, setShowXaccCurvePopup] = useState(false);
  const [selectedSong, setSelectedSong] = useState(null);
  const needsEditorHydration = (value) =>
    Boolean(value?.id) && (
      levelNeedsCreditHydration(value) ||
      (!value.song && !value.songObject)
    );
  const [editorLevel, setEditorLevel] = useState(level);
  const [isHydratingLevel, setIsHydratingLevel] = useState(() => needsEditorHydration(level));
  const [showCreditsEdit, setShowCreditsEdit] = useState(false);
  const levelCredits = Array.isArray(editorLevel?.levelCredits) ? editorLevel.levelCredits : [];
  const sameLevelCreator = (credit) =>
    Number(credit.creatorId ?? credit.creator?.id) === Number(user?.creatorId);
  const isExplicitLevelOwner = Boolean(
    user?.creatorId &&
    levelCredits.some((credit) => sameLevelCreator(credit) && credit.isOwner)
  );
  const charterCredits = levelCredits.filter(
    (credit) => String(credit.role || '').toLowerCase() === 'charter'
  );
  const isImplicitLevelOwner = Boolean(
    user?.creatorId &&
    charterCredits.length <= 2 &&
    charterCredits.some(sameLevelCreator)
  );
  const isLevelOwner = isExplicitLevelOwner || isImplicitLevelOwner;
  const canManageCredits = isSuperAdmin || isExplicitLevelOwner;
  const curationBlockedByCreator = (value) =>
    value?.curationBlockedByCreator === true || value?.curationBlockedByCreator === 1;
  const curationQueueBlocked = curationBlockedByCreator(editorLevel) || curationBlockedByCreator(level);
  const curationBlockedTooltipId = `curation-blocked-by-creator-${level?.id ?? 'level'}`;
  const songDedupTooltipId = `edit-level-song-pass-dedup-${level?.id ?? 'level'}`;
  const canSettleCuration = hasAnyFlag(user, [
    permissionFlags.CURATOR,
    permissionFlags.HEAD_CURATOR,
    permissionFlags.SUPER_ADMIN,
  ]);
  const hasOpenCurationRating = Boolean(editorLevel?.toCuration || level?.toCuration);
  const canManageCharterTags = (() => {
    if (isSuperAdmin) return true;
    const creatorId = user?.creatorId;
    const credits = Array.isArray(editorLevel?.levelCredits) ? editorLevel.levelCredits : [];
    if (!creatorId || credits.length === 0) return false;
    const sameCreator = (credit) => Number(credit.creatorId ?? credit.creator?.id) === Number(creatorId);
    if (credits.some((credit) => sameCreator(credit) && credit.isOwner)) return true;
    const charters = credits.filter((credit) => String(credit.role || '').toLowerCase() === 'charter');
    return charters.some(sameCreator) && charters.length <= 2;
  })();
  const creditsLevel = useMemo(() => {
    if (!editorLevel) return editorLevel;
    const teamFromObject =
      editorLevel.team && typeof editorLevel.team === 'object' && editorLevel.team.id
        ? { id: editorLevel.team.id, name: editorLevel.team.name }
        : null;
    const teamFromTeamObject = editorLevel.teamObject
      ? { id: editorLevel.teamObject.id, name: editorLevel.teamObject.name }
      : null;
    return {
      ...editorLevel,
      team: teamFromObject || teamFromTeamObject,
    };
  }, [editorLevel]);
  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (!level) {
        return;
      }

      const needsFetch = needsEditorHydration(level);

      let src = level;
      if (needsFetch) {
        setIsHydratingLevel(true);
        try {
          const response = await api.get(`${routes.database.levels.root()}/${level.id}`);
          const full = response.data?.level ?? response.data;
          if (!cancelled && full) {
            src = full;
          }
        } catch (err) {
          console.error('Error loading full level for editor:', err);
        }
      }

      if (cancelled) {
        return;
      }

      setEditorLevel(src);
      setFormData((prev) => ({
        ...prev,
        song: src.songObject?.name || src.song || '',
        songId: src.songId ?? null,
        songPassDedupDisabled: Boolean(src.songPassDedupDisabled),
        suffix: src.suffix ?? '',
        diffId: src.diffId != null ? src.diffId : 0,
        baseScore: src.baseScore != null ? src.baseScore : null,
        ppBaseScore:
          src.ppBaseScore != null && src.ppBaseScore !== ''
            ? String(src.ppBaseScore)
            : '',
        ppDiffId: src.ppDiffId != null ? src.ppDiffId : '',
        videoLink: src.videoLink ?? '',
        dlLink: src.dlLink ?? '',
        workshopLink: src.workshopLink ?? '',
        publicComments: src.publicComments ?? '',
        description: src.description ?? '',
        notes: src.notes ?? '',
        rerateNum: src.rerateNum ?? '',
        toRate: Boolean(src.toRate),
        rerateReason: src.rerateReason ?? '',
        curationRerateNum: src.curationRerateNum ?? '',
        toCuration: Boolean(src.toCuration) && src.curationBlockedByCreator !== true && src.curationBlockedByCreator !== 1,
        curationBulk: src.curationFlow === 'bulk',
        curationRerateReason: src.curationRerateReason ?? '',
        isDeleted: Boolean(src.isDeleted),
        isHidden: Boolean(src.isHidden),
        isAnnounced: Boolean(src.isAnnounced),
        previousDiffId: src.previousDiffId ?? null,
        previousBaseScore: src.previousBaseScore != null ? src.previousBaseScore : null,
      }));
      setSelectedSong(src.songId ? { id: src.songId, name: src.songObject?.name || src.song || '' } : null);
      setHasUnsavedChanges(false);
      setIsPermanentDeleteMode(false);
      setIsExternallyAvailable(src.isExternallyAvailable);
      setIsHydratingLevel(false);

      const fetchTags = async () => {
        try {
          const response = await api.get(`${routes.database.difficulties.root()}/levels/${level.id}/tags`);
          if (!cancelled) {
            setLevelTags(response.data || []);
          }
        } catch (err) {
          console.error('Error fetching level tags:', err);
          if (!cancelled) {
            setLevelTags([]);
          }
        }
      };
      fetchTags();
    };

    run();

    return () => {
      cancelled = true;
    };
  }, [level, isSuperAdmin]);

  const hasNestedPopupOpen =
    showPayloadSwap ||
    showCurationDisplay ||
    showSongSelector ||
    showUploadManagement ||
    showTagManagement ||
    showCurationSettle ||
    showAliasManagement ||
    showChartStatsPopup ||
    showXaccCurvePopup ||
    showCreditsEdit;

  const { requestClose } = useUnsavedClose({
    isDirty: hasUnsavedChanges,
    onClose,
  });

  const handleCreditsSaved = useCallback(async () => {
    try {
      const response = await api.get(`${routes.database.levels.root()}/${level.id}`);
      const updatedLevel = response.data?.level;
      if (updatedLevel && onUpdate) {
        onUpdate({ level: updatedLevel, keepEditOpen: true });
      }
    } catch (err) {
      console.error(err);
      toast.error(t('levelPopups.edit.errors.update'));
    }
  }, [level?.id, onUpdate, t]);

  const handleInputChange = (e) => {
    const { name, type, value, checked } = e.target;
    
    // Prevent non-admin users from setting CDN URLs directly for dlLink
    // CDN URLs must be set through the upload endpoint
    if (name === 'dlLink' && !isSuperAdmin && isCdnUrl(value)) {
      toast.error('CDN URLs cannot be set directly. Please use the upload button to manage CDN files.');
      return;
    }
    
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
      ...(name === 'toCuration' && !checked ? {curationBulk: false} : {}),
    }));
    setHasUnsavedChanges(true);
  };

  const handlePreviousBaseScoreChange = (value) => {
    setFormData(prev => ({
      ...prev,
      previousBaseScore: value
    }));
    setHasUnsavedChanges(true);
  };

  const handleDifficultyChange = (value, field = 'diffId') => {
    const selectedDiff = difficulties.find(d => d.name === value);
    if (!selectedDiff) return;

    const scoreField = field === 'ppDiffId' ? 'ppBaseScore' : 'baseScore';
    const shouldUpdateScore = (() => {
      if (field !== 'diffId' && field !== 'ppDiffId') return false;
      const raw = formData[scoreField];
      if (raw === null || raw === undefined || raw === '') return false;
      const baseScore = parseFloat(raw);
      const matchingDiff = difficulties.find(d => d.baseScore === baseScore);
      const display = matchingDiff ? matchingDiff.name : String(raw);
      return display === value;
    })();

    setFormData(prev => ({
      ...prev,
      [field]: selectedDiff.id,
      ...(shouldUpdateScore ? { [scoreField]: selectedDiff.baseScore } : {}),
    }));
    setHasUnsavedChanges(true);
  };

  const handleBaseScoreChange = (value, isFromDropdown) => {
    if (isFromDropdown) {
      const selectedDiff = difficulties.find(d => d.name === value);
      if (selectedDiff) {
        setFormData(prev => ({
          ...prev,
          baseScore: selectedDiff.baseScore
        }));
        setHasUnsavedChanges(true);
      } else {
        const numericValue = parseFloat(value);
        if (!isNaN(numericValue)) {
          setFormData(prev => ({
            ...prev,
            baseScore: numericValue
          }));
          setHasUnsavedChanges(true);
        }
      }
    } else {
      setFormData(prev => ({
        ...prev,
        baseScore: value === "" ? null : value
      }));
    }
  };

  const handlePpBaseScoreChange = (value, isFromDropdown) => {
    if (isFromDropdown) {
      const selectedDiff = difficulties.find(d => d.name === value);
      if (selectedDiff) {
        setFormData(prev => ({
          ...prev,
          ppBaseScore: selectedDiff.baseScore
        }));
        setHasUnsavedChanges(true);
      } else {
        const numericValue = parseFloat(value);
        if (!isNaN(numericValue)) {
          setFormData(prev => ({
            ...prev,
            ppBaseScore: numericValue
          }));
          setHasUnsavedChanges(true);
        }
      }
    } else {
      setFormData(prev => ({
        ...prev,
        ppBaseScore: value === "" ? null : value
      }));
      setHasUnsavedChanges(true);
    }
  };

  const handleSongSelect = (songData) => {
    // Only allow existing songs (no new requests)
    if (songData.isNewRequest) {
      toast.error(t('levelPopups.edit.errors.cannotCreateSong') || 'Cannot create new songs from level edit');
      return;
    }

    setFormData(prev => ({
      ...prev,
      song: songData.songName || '',
      songId: songData.songId || null
    }));
    setSelectedSong({ id: songData.songId, name: songData.songName });
    setShowSongSelector(false);
    setHasUnsavedChanges(true);
  };
  

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);

    try {
      const submitData = { ...formData };
      
      if (!isFromAnnouncementPage) {
        delete submitData.previousDiffId;
        delete submitData.previousBaseScore;
      }

      // Ensure suffix and songId are included in submission
      const levelData = {
        ...submitData,
        suffix: submitData.suffix || null,
        songId: submitData.songId || null,
        isExternallyAvailable,
      };
      if (curationQueueBlocked) {
        levelData.toCuration = false;
        levelData.curationBulk = false;
      }

      const response = await api.put(
        isSuperAdmin ? `${routes.database.levels.root()}/${level.id}` : `${routes.database.levels.root()}/own/${level.id}`,
        levelData
      );

      if (response.data && response.data.level) {
        onUpdate(response.data);
        setHasUnsavedChanges(false);
        onClose();
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || err.response?.data?.message || t('levelPopups.edit.errors.update'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (isHideMode) {
      await handleToggleHidden();
      return;
    }

    setReasonPrompt('delete');
  };

  const runSoftDelete = async (reason) => {
    setIsSaving(true);
    setError(null);

    try {
      const response = await api.delete(
        `${routes.database.levels.root()}/${level.id}`,
        reason ? { data: { reason } } : undefined,
      );
      if (response.data) {
        const updatedFields = response.data.level || response.data || {};
        if (onUpdate) {
          await onUpdate({ level: updatedFields });
        }
        setHasUnsavedChanges(false);
        onClose();
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || t('levelPopups.edit.errors.delete'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleHidden = async () => {
    if (level.isHidden) {
      if (!window.confirm(t('levelPopups.edit.confirmations.unhide'))) {
        return;
      }
      await runToggleHidden();
      return;
    }

    setReasonPrompt('hide');
  };

  const runToggleHidden = async (reason) => {
    setIsSaving(true);
    setError(null);

    try {
      const response = await api.patch(
        `${routes.database.levels.root()}/${level.id}/toggle-hidden`,
        reason ? { reason } : {},
      );
      if (response.data) {
        const updatedFields = response.data.level || response.data || {};
        if (onUpdate) {
          await onUpdate({ level: updatedFields });
        }
        setHasUnsavedChanges(false);
        onClose();
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || t('levelPopups.edit.errors.toggleHidden'));
    } finally {
      setIsSaving(false);
    }
  };

  const toggleMode = (e) => {
    e.stopPropagation();
    setIsHideMode(!isHideMode);
  };

  const toggleRestoreMode = (e) => {
    e.stopPropagation();
    setIsPermanentDeleteMode(!isPermanentDeleteMode);
  };

  const handleRestore = async () => {
    if (!window.confirm(t('levelPopups.edit.confirmations.restore'))) {
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const response = await api.patch(`${routes.database.levels.root()}/${level.id}/restore`);
      if (response.data) {
        const updatedFields = response.data.level || response.data || {};
        if (onUpdate) {
          await onUpdate({ level: updatedFields });
        }
        onClose();
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || t('levelPopups.edit.errors.restore'));
    } finally {
      setIsSaving(false);
    }
  };

  const handlePermanentDelete = async () => {
    if (!window.confirm(t('levelPopups.edit.confirmations.permanentDelete'))) {
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      await api.delete(`${routes.database.levels.root()}/${level.id}/permanent`);
      if (onUpdate) {
        await onUpdate({ permanentDelete: true, deletedLevelId: level.id });
      }
      setHasUnsavedChanges(false);
      onClose();
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          t('levelPopups.edit.errors.permanentDelete'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const getDifficultyName = useCallback((diffId) => {
    if (!difficulties) return '';
    const diff = difficulties.find(d => d.id === parseInt(diffId));
    return diff ? diff.name : '';
  }, [difficulties]);

  const getBaseScoreDisplay = useCallback((field = "baseScore") => {
    if (formData[field] === null || formData[field] === undefined) {
      return '';
    }
    const baseScore = parseFloat(formData[field]);
    const matchingDiff = difficulties.find(d => d.baseScore === baseScore);
    return matchingDiff ? matchingDiff.name : formData[field]?.toString();
  }, [formData, difficulties]);

  const handleOpenTagManagement = (e) => {
    if (e) e.stopPropagation();
    setShowTagManagement(true);
  };

  const handleTagSave = async (updatedTags) => {
    setLevelTags(updatedTags);
    // Update the level data if onUpdate is available
    if (onUpdate) {
      await onUpdate({ level: { ...level, tags: updatedTags } });
    }
  };

  const handleRefreshAutoTags = async (e) => {
    if (e) e.stopPropagation();
    if (isRefreshingTags) return;

    setIsRefreshingTags(true);
    try {
      const response = await api.post(`${routes.database.levels.root()}/${level.id}/refresh-tags`);
      if (response.data?.success) {
        const { removedTags, assignedTags } = response.data;
        
        // Build toast message
        const changes = [];
        if (removedTags?.length > 0) {
          changes.push(`Removed: ${removedTags.join(', ')}`);
        }
        if (assignedTags?.length > 0) {
          changes.push(`Added: ${assignedTags.join(', ')}`);
        }
        
        if (changes.length > 0) {
          toast.success(changes.join('\n'), { duration: 4000 });
        } else {
          toast('No tag changes needed', { icon: 'ℹ️' });
        }

        // Fetch updated tags
        const tagsResponse = await api.get(`${routes.database.difficulties.root()}/levels/${level.id}/tags`);
        setLevelTags(tagsResponse.data || []);
        // Update the level data if onUpdate is available
        if (onUpdate) {
          await onUpdate({ level: { ...level, tags: tagsResponse.data } });
        }
      }
    } catch (err) {
      console.error('Error refreshing auto tags:', err);
      toast.error(err.response?.data?.error || 'Failed to refresh auto tags');
    } finally {
      setIsRefreshingTags(false);
    }
  };

  const handleOpenUploadManagement = (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    // Check if upload is disabled
    if (isDlLinkDisabled()) {
      const reason = getDlLinkDisabledReason();
      toast.error(reason || 'Upload is not available');
      return;
    }
    
    setShowUploadManagement(true);
  };

  const overlayClassName = `edit-level-popup-overlay${isRemotelySettled ? ' edit-level-popup-overlay--remotely-settled' : ''}`;

  if (isHydratingLevel) {
    return (
      <PopupShell
        onClose={requestClose}
        overlayClassName={overlayClassName}
        panelClassName="edit-level-popup"
      >
        <div className="loader-shell loader-shell--fill">
          <div className="loader loader-relative" />
        </div>
      </PopupShell>
    );
  }

  return (
    <>
    <PopupShell
      onClose={requestClose}
      closeDisabled={hasNestedPopupOpen || Boolean(reasonPrompt)}
      overlayClassName={overlayClassName}
      panelClassName="edit-level-popup"
    >
        <div className="popup-header">
          <h2>{t('levelPopups.edit.title')}</h2>
          <div className="popup-actions">
            {isLevelOwner && (
              <button
                type="button"
                className="swap-payload-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowCurationDisplay(true);
                }}
                title={t('levelPopups.curationDisplay.openButtonTitle')}
              >
                {t('levelPopups.curationDisplay.openButton')}
              </button>
            )}
            {isSuperAdmin && (
              <button
                type="button"
                className="swap-payload-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowPayloadSwap(true);
                }}
                title={t('levelPopups.payloadSwap.openButtonTitle')}
              >
                {t('levelPopups.payloadSwap.openButton')}
              </button>
            )}
            <CloseButton
              className="edit-level-popup-header-close"
              variant="floating"
              onClick={(e) => {
                e.stopPropagation();
                requestClose();
              }}
              aria-label={t('levelPopups.edit.close')}
            />
          </div>
        </div>
        <div className="popup-content">
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className={`form-group ${isFieldAllowed('song') ? 'field-enabled' : ''}`}>
                <label htmlFor="song">{t('levelPopups.edit.form.labels.song')}</label>
                <div
                  className={`song-selector-field${isSuperAdmin ? ' song-selector-field--has-dedup-toggle' : ''}`}
                  onClick={() => isFieldAllowed('song') && setShowSongSelector(true)}
                >
                  <input
                    type="text"
                    autoComplete='off'
                    id="song"
                    name="song"
                    value={formData.song}
                    readOnly
                    disabled={!isFieldAllowed('song')}
                    placeholder={t('levelPopups.edit.form.placeholders.selectSong')}
                    style={{ cursor: isFieldAllowed('song') ? 'pointer' : 'not-allowed' }}
                  />
                  {selectedSong && (
                    <span className="selector-badge">{t('levelPopups.edit.form.badges.selected')}</span>
                  )}
                  {isSuperAdmin && (
                    <label
                      className="song-pass-dedup-toggle"
                      data-tooltip-id={songDedupTooltipId}
                      data-tooltip-content={t('levelPopups.edit.form.checkboxes.songPassDedupDisabledHint')}
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        name="songPassDedupDisabled"
                        checked={Boolean(formData.songPassDedupDisabled)}
                        onChange={handleInputChange}
                        aria-label={t('levelPopups.edit.form.checkboxes.songPassDedupDisabled')}
                      />
                    </label>
                  )}
                </div>
                {isSuperAdmin && (
                  <Tooltip id={songDedupTooltipId} place="top" />
                )}
              </div>

              <div className={`form-group ${isFieldAllowed('suffix') ? 'field-enabled' : ''}`}>
                <label htmlFor="suffix">{t('levelPopups.edit.form.labels.suffix')}</label>
                <input
                  type="text"
                  autoComplete='level-suffix'
                  id="suffix"
                  name="suffix"
                  value={formData.suffix}
                  onChange={handleInputChange}
                  disabled={!isFieldAllowed('suffix')}
                  placeholder={t('levelPopups.edit.form.placeholders.suffix')}
                />
              </div>

              {canManageCredits && (
              <div className="form-group field-enabled">
                <button
                type="button"
                className="manage-creators-btn"
                disabled={isHydratingLevel}
                onClick={() => setShowCreditsEdit(true)}>
                  Manage Creators
                </button>
              </div>
              )}
              {isFromAnnouncementPage &&
              <>
              <div className={`form-group ${isSuperAdmin ? 'field-enabled' : ''}`}>
                <label htmlFor="baseScore">{t('levelPopups.edit.form.labels.previousBaseScore')}</label>
              <RatingInput
                disabled={!isSuperAdmin}
                value={(() => {
                  if (formData.previousBaseScore === null || formData.previousBaseScore === undefined) {
                    return '';
                  }
                  return String(formData.previousBaseScore);
                })()}
                onChange={handlePreviousBaseScoreChange}
                difficulties={difficulties}
                allowCustomInput={true}
                placeholder={t('levelPopups.edit.form.placeholders.baseScore')}
              />
                {getBaseScoreDisplay('previousBaseScore') !== "" && (
                  <div className="base-score-display">
                    Equal to {getBaseScoreDisplay('previousBaseScore')}
                  </div>
                )}
            </div>
            </>
            }

              <div className={`form-group ${isSuperAdmin ? 'field-enabled' : ''}`}>
                <RatingInput
                  disabled={!isSuperAdmin}
                  value={(() => {
                    if (formData.baseScore === null || formData.baseScore === undefined) {
                      return '';
                    }
                    return String(formData.baseScore);
                  })()}
                  onChange={handleBaseScoreChange}
                  difficulties={difficulties}
                  allowCustomInput={true}
                  placeholder={t('levelPopups.edit.form.placeholders.baseScore')}
                />
                {getBaseScoreDisplay() !== "" && (
                  <div className="base-score-display">
                    Equal to {getBaseScoreDisplay()}
                  </div>
                )}
              </div>

              <div className={`form-group ${isSuperAdmin ? 'field-enabled' : ''}`}>
                <RatingInput
                  value={getDifficultyName(formData.diffId)}
                  diffId={parseInt(formData.diffId)}
                  onChange={(value) => handleDifficultyChange(value, 'diffId')}
                  difficulties={difficulties}
                  showDiff={true}
                  disabled={!isSuperAdmin}
                />
                {isFromAnnouncementPage ? (
                  <div className="base-score-display">
                    Current
                  </div>
                ) : (
                  <div className="base-score-display">
                    {difficulties.find(d => d.id === parseInt(formData.diffId))?.baseScore} PP
                  </div>
                )}
              </div>

              {isFromAnnouncementPage ? (
                <div className={`form-group ${isSuperAdmin ? 'field-enabled' : ''}`}>
                  <RatingInput
                    value={getDifficultyName(formData.previousDiffId)}
                    diffId={parseInt(formData.previousDiffId)}
                    onChange={(value) => handleDifficultyChange(value, 'previousDiffId')}
                    difficulties={difficulties}
                    showDiff={true}
                    disabled={!isSuperAdmin}
                    placeholder={t('levelPopups.edit.form.labels.previousDifficulty')}
                  />
                  <div className="base-score-display">
                    Previous
                  </div>
                </div>
              ) : (
                <ToQueueField
                  enabled={isSuperAdmin}
                  checked={formData.toRate}
                  checkboxName="toRate"
                  checkboxLabel={t('levelPopups.edit.form.checkboxes.toRate')}
                  numberName="rerateNum"
                  numberValue={formData.rerateNum}
                  numberPlaceholder={t('levelPopups.edit.form.placeholders.rerateNumber')}
                  reasonName="rerateReason"
                  reasonValue={formData.rerateReason}
                  reasonPlaceholder={t('levelPopups.edit.form.placeholders.rerateReason')}
                  onChange={handleInputChange}
                />
              )}
              
              <div className={`form-group ${isSuperAdmin ? 'field-enabled' : ''}`}>
                <label htmlFor="ppBaseScore">{t('levelPopups.edit.form.labels.ppBaseScore')}</label>
                <RatingInput
                  disabled={!isSuperAdmin}
                  value={(() => {
                    if (formData.ppBaseScore === null || formData.ppBaseScore === undefined) {
                      return '';
                    }
                    return String(formData.ppBaseScore);
                  })()}
                  onChange={handlePpBaseScoreChange}
                  difficulties={difficulties}
                  allowCustomInput={true}
                  placeholder={t('levelPopups.edit.form.placeholders.ppBaseScore')}
                />
                {getBaseScoreDisplay('ppBaseScore') !== "" && (
                  <div className="base-score-display">
                    Equal to {getBaseScoreDisplay('ppBaseScore')}
                  </div>
                )}
              </div>

              <div className={`form-group ${isSuperAdmin ? 'field-enabled' : ''}`}>
              <label htmlFor="ppDiffId">{t('levelPopups.edit.form.placeholders.ppDiffId')}</label>
                <RatingInput
                  value={getDifficultyName(formData.ppDiffId)}
                  diffId={parseInt(formData.ppDiffId)}
                  onChange={(value) => handleDifficultyChange(value, 'ppDiffId')}
                  difficulties={difficulties}
                  showDiff={true}
                  disabled={!isSuperAdmin}
                />
                {difficulties.find(d => d.id === parseInt(formData.ppDiffId))?.baseScore != null && (
                  <div className="base-score-display">
                    {difficulties.find(d => d.id === parseInt(formData.ppDiffId))?.baseScore} PP
                  </div>
                )}
              </div>
              <div className="edit-level-popup__curation-queue-row">
                <ToQueueField
                  enabled={isSuperAdmin && !curationQueueBlocked}
                  checked={formData.toCuration}
                  checkboxName="toCuration"
                  checkboxLabel={t('levelPopups.edit.form.checkboxes.toCuration')}
                  accessory="bulk"
                  bulkLabel={t('levelPopups.edit.form.buttons.bulk')}
                  bulkOn={formData.curationBulk}
                  onBulkChange={(next) => {
                    setFormData((prev) => ({ ...prev, curationBulk: next }));
                    setHasUnsavedChanges(true);
                  }}
                  onChange={handleInputChange}
                  tooltipId={isSuperAdmin && curationQueueBlocked ? curationBlockedTooltipId : undefined}
                  tooltipContent={
                    isSuperAdmin && curationQueueBlocked
                      ? t('levelPopups.curationDisplay.blockedTooltip')
                      : undefined
                  }
                  trailing={
                    canSettleCuration && hasOpenCurationRating && (
                      <button
                        type="button"
                        className="edit-level-popup__manage-curations-button"
                        onClick={() => setShowCurationSettle(true)}
                        aria-label={t('levelPopups.edit.form.buttons.manageCurations')}
                        title={t('levelPopups.edit.form.buttons.manageCurations')}
                      >
                        <GearIcon size={18} color="currentColor" />
                      </button>
                    )
                  }
                />
              </div>
              {isSuperAdmin && curationQueueBlocked && (
                <Tooltip id={curationBlockedTooltipId} place="bottom" />
              )}
            </div>

            <div className={`form-group ${canManageCharterTags ? 'field-enabled' : ''}`}>
              <label>{t('levelPopups.edit.form.labels.tags')}</label>
              <div className="edit-level-popup__tag-preview-container">
              <button
                  type="button"
                  className="edit-level-popup__manage-tags-button"
                  onClick={handleOpenTagManagement}
                  disabled={!canManageCharterTags}
                >
                  {t('levelPopups.edit.form.buttons.manageTags')}
                </button>
                <div className="edit-level-popup__tag-icons">
                  {levelTags.map(tag => (
                    <div
                      key={tag.id}
                      className="edit-level-popup__tag-icon"
                      data-letter-only={!tag.icon}
                      style={{
                        '--tag-bg-color': `${tag.color}aa`,
                      }}
                      title={tag.name}
                    >
                      {tag.icon ? (
                        <img src={selectIconSize(tag.icon, ICON_SIZE.SMALL)} alt={tag.name} />
                      ) : (
                        <span className="edit-level-popup__tag-icon-fallback">
                          {tag.name.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className={`edit-level-popup__refresh-tags-button ${isRefreshingTags ? 'refreshing' : ''}`}
                  onClick={handleRefreshAutoTags}
                  disabled={isRefreshingTags || !isSuperAdmin}
                  title="Refresh auto-assigned tags"
                >
                  <RefreshIcon color="white" size={16} />
                </button>
                <button
                  type="button"
                  disabled={!isSuperAdmin}
                  className={`edit-level-popup__xacc-curve-button ${isSuperAdmin ? 'field-enabled' : ''}`}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowXaccCurvePopup(true);
                  }}
                  title={t('levelPopups.edit.xaccCurve.openButtonTitle')}
                >
                  <GraphIcon size="20px" />
                </button>
              </div>
            </div>

            <div className={`form-group ${isFieldAllowed('videoLink') ? 'field-enabled' : ''}`}>
              <label htmlFor="videoLink">{t('levelPopups.edit.form.labels.videoLink')}</label>
              <input
                type="text"
                autoComplete='level-video-link'
                id="videoLink"
                name="videoLink"
                value={formData.videoLink}
                onChange={handleInputChange}
                disabled={!isFieldAllowed('videoLink')}
              />
              <VideoLinkResolver
                value={formData.videoLink}
                onResolve={(url) => setFormData((prev) => ({ ...prev, videoLink: url }))}
                enabled={isFieldAllowed('videoLink')}
              />
            </div>

            <div 
            className={`form-group ${isFieldAllowed('dlLink') && !isDlLinkDisabled() ? 'field-enabled' : ''}`}>
              <label htmlFor="dlLink">{t('levelPopups.edit.form.labels.dlLink')}</label>
              {isCdnUrl(formData.dlLink) ? (
                <div className="edit-level-popup__cdn-managed">
                  <div className="edit-level-popup__cdn-info">
                    <span>CDN Managed File</span>
                    <a href={formData.dlLink} target="_blank" rel="noopener noreferrer">
                      {formData.dlLink}
                    </a>
                  </div>
                  <button
                    className="edit-level-popup__manage-button"
                    onClick={handleOpenUploadManagement}
                    disabled={isDlLinkDisabled()}
                    title={isDlLinkDisabled() ? getDlLinkDisabledReason() : 'Manage Upload'}
                  >
                    Manage Upload
                  </button>
                </div>
              ) : (
                <>
                <div className="edit-level-popup__dl-link-container">
                  <input
                    type="text"
                    autoComplete='level-dl-link'
                    id="dlLink"
                    name="dlLink"
                    value={formData.dlLink}
                    onChange={handleInputChange}
                    placeholder="Download Link"
                    disabled={isDlLinkDisabled()}
                    title={isDlLinkDisabled() ? getDlLinkDisabledReason() : ''}
                    style={{cursor: isDlLinkDisabled() ? 'help' : ''}}
                  />
                  {isSuperAdmin && (
                    <>
                      <button
                        type="button"
                        className="edit-level-popup__chart-stats-button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (isDlLinkDisabled()) {
                            toast.error(getDlLinkDisabledReason() || 'Unavailable');
                            return;
                          }
                          setShowChartStatsPopup(true);
                        }}
                        title={t('levelPopups.edit.chartStats.openButtonTitle')}
                        disabled={isDlLinkDisabled()}
                      >
                        <ChartIcon color="white" size={20} />
                      </button>
                    </>
                  )}
                  <button
                    className="edit-level-popup__upload-button"
                    onClick={handleOpenUploadManagement}
                    title={isDlLinkDisabled() ? getDlLinkDisabledReason() : 'Upload Level File'}
                    disabled={isDlLinkDisabled()}
                  >
                    <UploadIcon color="white" size={20} />
                  </button>
                </div>
                <div className={`checkbox-group ${isSuperAdmin ? 'field-enabled' : ''}`}
                  onClick={() => isSuperAdmin && setIsExternallyAvailable(!isExternallyAvailable)}
                  style={{ opacity: !isSuperAdmin ? 0.5 : (isExternallyAvailable ? 1 : 0.5), cursor: !isSuperAdmin ? 'not-allowed' : 'pointer' }}>
                <input
                  type="checkbox"
                  checked={isExternallyAvailable}
                  onChange={() => {}} // Empty handler to prevent warning, actual logic handled by div onClick
                  readOnly
                  disabled={!isSuperAdmin}
                />
                {t('levelPopups.edit.form.labels.isExternallyAvailable')}
            </div> 
                </>
              )}
            </div>

            <div className={`form-group ${isFieldAllowed('workshopLink') ? 'field-enabled' : ''}`}>
              <label htmlFor="workshopLink">{t('levelPopups.edit.form.labels.workshopLink')}</label>
              <input
                type="text"
                autoComplete='level-workshop-link'
                id="workshopLink"
                name="workshopLink"
                value={formData.workshopLink}
                onChange={handleInputChange}
                disabled={!isFieldAllowed('workshopLink')}
              />
            </div>

            <div className={`form-group ${isSuperAdmin ? 'field-enabled' : ''}`}>
              <label htmlFor="publicComments">{t('levelPopups.edit.form.labels.publicComments')}</label>
              <textarea
                autoComplete='off'
                id="publicComments"
                name="publicComments"
                value={formData.publicComments}
                onChange={handleInputChange}
                disabled={!isSuperAdmin}
              />
            </div>

            <div className={`form-group ${isSuperAdmin ? 'field-enabled' : ''}`}>
              <label htmlFor="description">{t('levelPopups.edit.form.labels.description')}</label>
              <textarea
                autoComplete='off'
                id="description"
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                disabled={!isSuperAdmin}
                maxLength={2000}
                rows={4}
              />
            </div>

            <div className={`form-group ${isSuperAdmin ? 'field-enabled' : ''}`}>
              <label htmlFor="notes">{t('levelPopups.edit.form.labels.notes')}</label>
              <LevelMentionField
                autoComplete='off'
                id="notes"
                name="notes"
                value={formData.notes}
                onChange={handleInputChange}
                disabled={!isSuperAdmin}
              />
            </div>

            {error && <div className="error-message">{error}</div>}
            
            <div className="button-group">
              <button type="submit" disabled={isSaving} className="save-button btn-fill-primary">
                {isSaving ? t('loading.saving', { ns: 'common' }) : t('levelPopups.edit.form.buttons.save.default')}
              </button>
              {level.isDeleted ? (
                isSuperAdmin ? (
                  <button
                    type="button"
                    className={`restore-toggle-button ${isPermanentDeleteMode ? 'btn-fill-danger permanent-delete-mode' : 'btn-fill-success'}`}
                    onClick={isPermanentDeleteMode ? handlePermanentDelete : handleRestore}
                    disabled={isSaving}
                  >
                    <span className="restore-toggle-button-text">
                    {isSaving
                      ? isPermanentDeleteMode
                        ? t('levelPopups.edit.form.buttons.permanentDelete.deleting')
                        : t('levelPopups.edit.form.buttons.restore.restoring')
                      : isPermanentDeleteMode
                        ? t('levelPopups.edit.form.buttons.permanentDelete.default')
                        : t('levelPopups.edit.form.buttons.restore.default')}
                    </span>
                    <div className="toggle-arrow" onClick={toggleRestoreMode} aria-hidden />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="restore-button btn-fill-success"
                    onClick={handleRestore}
                    disabled={isSaving}
                  >
                    {isSaving ? t('levelPopups.edit.form.buttons.restore.restoring') : t('levelPopups.edit.form.buttons.restore.default')}
                  </button>
                )
              ) : level.isHidden ? (
                <button 
                  type="button"
                  className="restore-button btn-fill-success"
                  onClick={handleToggleHidden}
                  disabled={isSaving}
                >
                  {isSaving ? t('levelPopups.edit.form.buttons.restore.restoring') : t('levelPopups.edit.form.buttons.restore.default')}
                </button>
              ) : (
                <>
                  {isSuperAdmin ? (
                    <button 
                      type="button" 
                      className={`delete-button btn-fill-danger ${isHideMode ? 'hide-mode' : ''}`}
                      onClick={handleDelete}
                      disabled={isSaving}
                    >
                      {isSaving ? 
                        (isHideMode ? t('levelPopups.edit.form.buttons.delete.processing') : t('levelPopups.edit.form.buttons.delete.deleting')) : 
                        (isHideMode ? 
                          (level.isHidden ? t('levelPopups.edit.form.buttons.delete.unhide') : t('levelPopups.edit.form.buttons.delete.hide')) : 
                          t('levelPopups.edit.form.buttons.delete.default'))}
                      <div className="toggle-arrow" onClick={toggleMode}></div>
                    </button>
                  ) : (
                    <button 
                      type="button" 
                      className="delete-button hide-mode btn-fill-neutral-muted"
                      onClick={handleToggleHidden}
                      disabled={isSaving}
                    >
                      {isSaving ? 
                        t('levelPopups.edit.form.buttons.delete.processing') : 
                        (level.isHidden ? t('levelPopups.edit.form.buttons.delete.unhide') : t('levelPopups.edit.form.buttons.delete.hide'))}
                    </button>
                  )}
                </>
              )}
            </div>
          </form>
        </div>
    </PopupShell>

      {showAliasManagement && (
        <AliasManagementPopup
          levelId={level.id}
          onClose={() => setShowAliasManagement(false)}
          onAliasesUpdate={(updatedLevel) => {
            if (onUpdate) {
              onUpdate(updatedLevel);
            }
          }}
        />
      )}

      {showCurationDisplay && (
        <CurationDisplayPopup
          levelId={level.id}
          onClose={() => setShowCurationDisplay(false)}
          onSaved={(payload) => {
            const next = payload?.level;
            if (!next) return;
            setEditorLevel((prev) => ({ ...(prev || level), ...next }));
            setFormData((prev) => ({
              ...prev,
              toCuration: Boolean(next.toCuration) && !curationBlockedByCreator(next),
              curationBulk: Boolean(next.toCuration) && !curationBlockedByCreator(next) && prev.curationBulk,
            }));
            if (onUpdate) {
              onUpdate({ keepEditOpen: true, level: next });
            }
          }}
        />
      )}

      {showPayloadSwap && (
        <LevelPayloadSwapPopup
          sourceLevel={level}
          onClose={() => setShowPayloadSwap(false)}
          onSuccess={(swappedLevel) => {
            if (onUpdate) {
              onUpdate({ level: swappedLevel });
            }
            setHasUnsavedChanges(false);
          }}
        />
      )}

      {showUploadManagement && (
        <LevelUploadManagementPopup
          zipTarget={{
            kind: 'level',
            id: level.id,
            dlLink: formData.dlLink,
            workshopLink: formData.workshopLink,
          }}
          onDlLinkChange={(newDlLink) => {
            setFormData((prev) => ({ ...prev, dlLink: newDlLink }));
            if (onUpdate) {
              onUpdate({ level: { ...level, dlLink: newDlLink } });
            }
          }}
          onLevelRefresh={(fullLevel, hint) => {
            setFormData((prev) => ({
              ...prev,
              dlLink: hint ?? fullLevel.dlLink ?? prev.dlLink,
              videoLink: fullLevel.videoLink ?? prev.videoLink,
              workshopLink: fullLevel.workshopLink ?? prev.workshopLink,
              songId: fullLevel.songId ?? prev.songId,
              song: fullLevel.songObject?.name ?? fullLevel.song ?? prev.song,
              suffix: fullLevel.suffix ?? prev.suffix,
            }));
            if (onUpdate) {
              onUpdate({ level: hint ? { ...fullLevel, dlLink: hint } : fullLevel });
            }
          }}
          onClose={() => setShowUploadManagement(false)}
          allowDelete
          isSuperAdmin={isSuperAdmin}
        />
      )}

      {showCurationSettle && (
        <CurationSettlePopup
          levelId={level.id}
          onClose={() => setShowCurationSettle(false)}
          onSettled={(settled) => {
            const settledLevel = settled?.level;
            const nextLevel = {
              ...editorLevel,
              ...settledLevel,
              toCuration: false,
              curationFlow: null,
            };
            setEditorLevel(nextLevel);
            setFormData((prev) => ({
              ...prev,
              toCuration: false,
              curationBulk: false,
              curationRerateReason: settledLevel?.curationRerateReason ?? prev.curationRerateReason,
            }));
            if (typeof onUpdate === 'function' && settledLevel) {
              onUpdate({ keepEditOpen: true, level: nextLevel });
            }
          }}
        />
      )}
      {showTagManagement && (
        <TagManagementPopup
          levelId={level.id}
          currentTags={levelTags}
          onClose={() => setShowTagManagement(false)}
          onSave={handleTagSave}
          charterOnly={!isSuperAdmin}
        />
      )}

      {showSongSelector && (
        <SongSelectorPopup
          onClose={() => setShowSongSelector(false)}
          onSelect={handleSongSelect}
          initialSong={selectedSong}
          selectedArtist={null} // No artist filtering for level edit
          allowCreate={false} // Only allow selecting existing songs
        />
      )}

      {showChartStatsPopup && (
        <AdminLevelChartStatsPopup
          level={level}
          onClose={() => setShowChartStatsPopup(false)}
          onSaved={(patch) => {
            if (onUpdate) {
              onUpdate({ level: { id: level.id, ...patch } });
            }
          }}
        />
      )}

      {showCreditsEdit && !isHydratingLevel && (
        <LevelCreditsEditPopup
          level={creditsLevel}
          actingCreatorId={isSuperAdmin ? null : user?.creatorId != null ? Number(user.creatorId) : null}
          onClose={() => setShowCreditsEdit(false)}
          onSaved={handleCreditsSaved}
        />
      )}

      {showXaccCurvePopup && (
        <AdminLevelXaccCurvePopup
          level={xaccEditorLevel}
          onClose={() => setShowXaccCurvePopup(false)}
          onSaved={(patch) => {
            if (onUpdate) {
              onUpdate({
                level: { id: level.id, ...patch },
                refetchPasses: Boolean(patch?.refetchPasses),
                passesRecalculated: patch?.passesRecalculated,
              });
            }
          }}
        />
      )}
      <AdminReasonPrompt
        isOpen={reasonPrompt === 'delete' || reasonPrompt === 'hide'}
        title={
          reasonPrompt === 'hide'
            ? t('levelPopups.edit.reasonPrompt.hideTitle')
            : t('levelPopups.edit.reasonPrompt.deleteTitle')
        }
        message={
          reasonPrompt === 'hide'
            ? t('levelPopups.edit.confirmations.hide')
            : t('levelPopups.edit.confirmations.delete')
        }
        confirmLabel={
          reasonPrompt === 'hide'
            ? t('levelPopups.edit.form.buttons.delete.hide')
            : t('levelPopups.edit.form.buttons.delete.default')
        }
        submitting={isSaving}
        onCancel={() => setReasonPrompt(null)}
        onConfirm={(reason) => {
          const type = reasonPrompt;
          setReasonPrompt(null);
          if (type === 'hide') {
            void runToggleHidden(reason);
          } else if (type === 'delete') {
            void runSoftDelete(reason);
          }
        }}
      />
    </>
  );
}; 