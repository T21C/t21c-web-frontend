import { routes } from '@/api/routes';
// tuf-search: #PassSubmissionEditableMeta #passSubmissionEditableMeta #admin #submissionManagement — Submission Management
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { SearchField } from '@/components/common/SearchField';
import { Tooltip } from '@/components/common/display/Tooltip';
import { toast } from 'react-hot-toast';
import api from '@/utils/api';
import { formatCreatorDisplay, ICON_SIZE, normalizeKeyCount, selectIconSize } from '@/utils/Utility';
import {
  getPassJudgementHitCountFromSubmissionJudgements,
  getEffectiveTilecount,
  getTilecountMismatchI18nSuffix,
  isTilecountJudgementMismatch,
} from '@/utils/passJudgementHitCount';
import { normalizeLevelSearchQuery } from '@/utils/normalizeEntitySearchQuery';
import { CustomSelect } from '@/components/common/selectors';
import {
  ADOFAI_VERSION,
  adofaiVersionFromPass,
  canUseXPerfectMode,
  keepStoredAdofaiVersion,
  visualAdofaiVersion,
} from '@/utils/adofaiVersion';
import { applyMidspinPerfectDecrement, willApplyMidspinDecrement } from '@/utils/midspinPerfectDecrement';
import calcAcc, { applyDerivedPerfects, isPureXPerfect } from '@/utils/CalcAcc';
import { formatAccuracyRatio } from '@/utils/statFormatters';
import { AdofaiVersionFlagTooltip } from '@/components/cards/PassFlags/PassAdofaiV2Flag';
import { getSongDisplayName } from '@/utils/levelHelpers';
import { foldPerfectBand } from '@/utils/xPerfectCombined';

function truncateString(str, maxLength) {
  if (str == null || typeof str !== 'string') return '';
  return str.length <= maxLength ? str : `${str.slice(0, maxLength)}…`;
}

const JUDGEMENT_KEYS = [
  'earlyDouble',
  'earlySingle',
  'ePerfect',
  'perfectMinus',
  'perfect',
  'perfectPlus',
  'lPerfect',
  'lateSingle',
  'lateDouble',
];

const JUDGEMENT_CLASS = {
  earlyDouble: 'early-double',
  earlySingle: 'early-single',
  ePerfect: 'e-perfect',
  perfectMinus: 'perfect-minus',
  perfect: 'perfect',
  perfectPlus: 'perfect-plus',
  lPerfect: 'l-perfect',
  lateSingle: 'late-single',
  lateDouble: 'late-double',
};

function shouldShowXPerfectJudgementKeys(flags, judgements) {
  if (flags?.isXPerfectMode) return true;
  return Number(judgements?.perfectMinus) > 0 || Number(judgements?.perfectPlus) > 0;
}

function visibleJudgementKeys(flags, judgements) {
  const keys = shouldShowXPerfectJudgementKeys(flags, judgements)
    ? JUDGEMENT_KEYS
    : JUDGEMENT_KEYS.filter((k) => k !== 'perfectMinus' && k !== 'perfectPlus');
  if (flags?.isXPerfectCombined) return keys.filter((k) => k !== 'perfectPlus');
  return keys;
}

function judgementsFromSubmission(sub) {
  const j = sub.judgements || {};
  const o = {};
  for (const k of JUDGEMENT_KEYS) {
    const v = j[k];
    o[k] = v !== null && v !== undefined ? String(v) : '0';
  }
  return o;
}

function keyCountDraftFromSubmission(sub) {
  return sub.keyCount != null ? String(sub.keyCount) : '';
}

function flagsFromSubmission(sub) {
  const f = sub.flags || {};
  const adofaiVersion = adofaiVersionFromPass({ flags: f, adofaiVersion: f.adofaiVersion, isAdofaiV2: f.isAdofaiV2 });
  return {
    isNoHoldTap: !!f.isNoHoldTap,
    isAdofaiV2: adofaiVersion === ADOFAI_VERSION.V2,
    adofaiVersion,
    isXPerfectMode: !!f.isXPerfectMode,
    isXPerfectCombined: !!f.isXPerfectCombined,
    passMetaFlags: f.passMetaFlags ?? 0,
  };
}

function diffJudgements(snapStr, draftStr) {
  const out = {};
  for (const k of JUDGEMENT_KEYS) {
    const a = parseInt(snapStr[k], 10);
    const b = parseInt(draftStr[k], 10);
    const an = Number.isNaN(a) ? 0 : a;
    const bn = Number.isNaN(b) ? 0 : b;
    if (an !== bn) out[k] = bn;
  }
  return out;
}

function diffFlags(snap, draft) {
  const out = {};
  if (snap.isNoHoldTap !== draft.isNoHoldTap) out.isNoHoldTap = draft.isNoHoldTap;
  if (snap.adofaiVersion !== draft.adofaiVersion) out.adofaiVersion = draft.adofaiVersion;
  if (snap.isXPerfectMode !== draft.isXPerfectMode) out.isXPerfectMode = draft.isXPerfectMode;
  if (!!snap.isXPerfectCombined !== !!draft.isXPerfectCombined) out.isXPerfectCombined = !!draft.isXPerfectCombined;
  return out;
}

function keyCountPatchValue(draftStr) {
  const trimmed = draftStr.trim();
  if (trimmed === '') return null;
  return normalizeKeyCount(trimmed);
}

function keyCountChanged(snapStr, draftStr) {
  const snapVal = snapStr.trim() === '' ? null : normalizeKeyCount(snapStr);
  const draftVal = keyCountPatchValue(draftStr);
  return snapVal !== draftVal;
}

export default function PassSubmissionEditableMeta({
  submission,
  difficultyDict,
  onPatched,
  betweenLevelAndSpeed,
  betweenSpeedAndJudgements,
}) {
  const { t } = useTranslation('components');

  const [editingLevel, setEditingLevel] = useState(false);
  const [editingJudgements, setEditingJudgements] = useState(false);
  const [editingSpeed, setEditingSpeed] = useState(false);
  const [editingFlags, setEditingFlags] = useState(false);

  const [levelInput, setLevelInput] = useState('');
  const [levelSearchResults, setLevelSearchResults] = useState([]);
  const [levelExpanded, setLevelExpanded] = useState(false);
  const [levelPreview, setLevelPreview] = useState(null);
  const [levelLoading, setLevelLoading] = useState(false);
  const levelSearchContainerRef = useRef(null);
  const levelDropdownRef = useRef(null);
  const searchTimeoutRef = useRef(null);
  const searchCancelTokenRef = useRef(null);
  const levelFetchCancelTokenRef = useRef(null);

  const snapLevelIdRef = useRef(null);
  const snapJudgementsRef = useRef(null);
  const snapSpeedRef = useRef(null);
  const snapFlagsRef = useRef(null);
  const snapKeyCountRef = useRef(null);

  const [draftJudgements, setDraftJudgements] = useState(() => judgementsFromSubmission(submission));
  const [draftSpeed, setDraftSpeed] = useState('');
  const [draftKeyCount, setDraftKeyCount] = useState(() => keyCountDraftFromSubmission(submission));
  const [draftFlags, setDraftFlags] = useState(() => flagsFromSubmission(submission));
  const [draftCombined, setDraftCombined] = useState(() => !!submission.flags?.isXPerfectCombined);

  const judgementHitSum = useMemo(
    () => getPassJudgementHitCountFromSubmissionJudgements(submission.judgements),
    [submission.judgements],
  );

  const hasTilecountMismatch = useMemo(
    () =>
      isTilecountJudgementMismatch(
        submission.level?.tilecount,
        judgementHitSum,
        submission.level?.autoTileCount,
        submission.level?.midspinCount,
      ),
    [submission.level?.tilecount, submission.level?.autoTileCount, submission.level?.midspinCount, judgementHitSum],
  );

  const levelTilecountForTooltip = useMemo(() => {
    return getEffectiveTilecount(
      submission.level?.tilecount,
      submission.level?.autoTileCount,
      submission.level?.midspinCount,
    );
  }, [submission.level?.tilecount, submission.level?.autoTileCount, submission.level?.midspinCount]);

  const levelAutoTileCountForTooltip = useMemo(() => {
    const raw = submission.level?.autoTileCount;
    if (raw == null || !Number.isFinite(Number(raw))) return 0;
    return Math.floor(Number(raw));
  }, [submission.level?.autoTileCount]);

  const levelMidspinCountForTooltip = useMemo(() => {
    const raw = submission.level?.midspinCount;
    if (raw == null || !Number.isFinite(Number(raw))) return 0;
    return Math.floor(Number(raw));
  }, [submission.level?.midspinCount]);

  const tilecountTooltipId = `pass-submission-tilecount-${submission.id}`;

  const eraOptions = useMemo(
    () => [
      { value: ADOFAI_VERSION.V3_4_0, label: t('passSubmissions.details.flags.era.latest') },
      { value: ADOFAI_VERSION.PRE_3_4_0, label: t('passSubmissions.details.flags.era.pre340') },
      { value: ADOFAI_VERSION.V2, label: t('passSubmissions.details.flags.era.v2') },
    ],
    [t],
  );

  const viewingFlags = flagsFromSubmission(submission);
  const activeFlags = editingFlags ? draftFlags : viewingFlags;
  const activePerfect = editingJudgements
    ? parseInt(draftJudgements.perfect, 10)
    : parseInt(String(submission.judgements?.perfect ?? '0'), 10);
  const derivedPreview = applyDerivedPerfects({
    judgements: editingJudgements
      ? { ...submission.judgements, ...draftJudgements }
      : submission.judgements,
    tilecount: submission.level?.tilecount,
    autoTileCount: submission.level?.autoTileCount,
  });
  const midspinPreview = applyMidspinPerfectDecrement({
    judgements: { perfect: Number.isInteger(activePerfect) ? activePerfect : 0 },
    adofaiVersion: activeFlags.adofaiVersion,
    passMetaFlags: viewingFlags.passMetaFlags,
    midspinCount: submission.level?.midspinCount,
  });
  const willSubtractMidspin = willApplyMidspinDecrement({
    adofaiVersion: activeFlags.adofaiVersion,
    passMetaFlags: viewingFlags.passMetaFlags,
    midspinCount: submission.level?.midspinCount,
    perfect: Number.isInteger(activePerfect) ? activePerfect : undefined,
  });
  let midspinWarningText = null;
  if (!derivedPreview.applied) {
    if (submission.level && midspinPreview.skippedReason === 'midspin_missing') {
      midspinWarningText = t('passSubmissions.midspinWarning.missing');
    } else if (Number.isInteger(activePerfect) && midspinPreview.skippedReason === 'perfect_lt_midspin') {
      midspinWarningText = t('passSubmissions.midspinWarning.perfectLt');
    } else if (willSubtractMidspin) {
      midspinWarningText = t('passSubmissions.midspinWarning.willApply', {
        count: midspinPreview.subtracted || Number(submission.level?.midspinCount) || 0,
      });
    }
  }

  const { judgementAccuracy, accuracyGlowClass } = useMemo(() => {
    const source = editingJudgements ? draftJudgements : submission.judgements;
    const raw = calcAcc(source);
    const glow = isPureXPerfect(source, activeFlags.isXPerfectMode)
      ? 'pure-xperfect'
      : raw === 1
        ? 'pure-perfect'
        : '';
    return {
      judgementAccuracy: formatAccuracyRatio(raw),
      accuracyGlowClass: glow,
    };
  }, [editingJudgements, draftJudgements, submission.judgements, activeFlags.isXPerfectMode]);

  const displayJudgementKeys = visibleJudgementKeys(viewingFlags, submission.judgements);
  const editJudgementKeys = visibleJudgementKeys(
    {
      isXPerfectMode: viewingFlags.isXPerfectMode || draftFlags.isXPerfectMode,
      isXPerfectCombined: editingJudgements ? draftCombined : viewingFlags.isXPerfectCombined,
    },
    { ...submission.judgements, ...draftJudgements },
  );
  const showXPerfectJudgementUi = displayJudgementKeys.includes('perfectMinus');
  const showXPerfectJudgementEdit = editJudgementKeys.includes('perfectMinus');
  const showXPerfectToggle = canUseXPerfectMode(draftFlags.adofaiVersion);
  const eraDisplayKey =
    viewingFlags.adofaiVersion === ADOFAI_VERSION.V2
      ? 'v2'
      : viewingFlags.adofaiVersion === ADOFAI_VERSION.PRE_3_4_0
        ? 'pre340'
        : viewingFlags.adofaiVersion === ADOFAI_VERSION.V3_4_0
          ? 'latest'
          : null;

  const patch = useCallback(
    async (body) => {
      const res = await api.put(
        `${routes.admin.submissions.root()}/passes/${submission.id}`,
        body,
        { headers: { 'Content-Type': 'application/json' } },
      );
      if (res.data?.submission) {
        onPatched(res.data.submission);
      }
      toast.success(t('passSubmissions.success.patch'));
    },
    [onPatched, submission.id, t],
  );

  useEffect(() => {
    if (!editingLevel) return;
    const idStr = levelInput.trim();
    if (!/^\d+$/.test(idStr)) {
      setLevelLoading(false);
      setLevelPreview(null);
      return;
    }
    setLevelLoading(true);
    setLevelPreview(null);
    if (levelFetchCancelTokenRef.current) {
      levelFetchCancelTokenRef.current.cancel('New level fetch');
    }
    levelFetchCancelTokenRef.current = api.CancelToken.source();
    api
      .get(`${routes.database.levels.root()}/${idStr}`, {
        cancelToken: levelFetchCancelTokenRef.current.token,
      })
      .then((response) => {
        if (response.data.level?.isDeleted) {
          setLevelPreview(null);
          setLevelLoading(false);
          return;
        }
        setLevelPreview(response.data.level || null);
        setLevelLoading(false);
      })
      .catch((error) => {
        if (!api.isCancel(error)) {
          setLevelPreview(null);
          setLevelLoading(false);
        }
      });
    return () => {
      if (levelFetchCancelTokenRef.current) {
        levelFetchCancelTokenRef.current.cancel('Cleanup');
      }
    };
  }, [levelInput, editingLevel]);

  const searchLevels = async (query) => {
    const normalizedQuery = normalizeLevelSearchQuery(query);
    if (!normalizedQuery) {
      setLevelSearchResults([]);
      return;
    }
    if (searchCancelTokenRef.current) {
      searchCancelTokenRef.current.cancel('New search');
    }
    searchCancelTokenRef.current = api.CancelToken.source();
    try {
      const response = await api.get(`${routes.database.levels.root()}`, {
        params: { query: normalizedQuery, limit: 50, offset: 0 },
        cancelToken: searchCancelTokenRef.current.token,
      });
      setLevelSearchResults(response.data.results || []);
    } catch (error) {
      if (!api.isCancel(error)) {
        setLevelSearchResults([]);
      }
    }
  };

  const handleLevelInputChange = (e) => {
    const value = normalizeLevelSearchQuery(e.target.value);
    setLevelInput(value);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      if (value) searchLevels(value);
      else setLevelSearchResults([]);
    }, 500);
  };

  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        levelDropdownRef.current &&
        levelSearchContainerRef.current &&
        !levelDropdownRef.current.contains(event.target) &&
        !levelSearchContainerRef.current.contains(event.target)
      ) {
        setLevelExpanded(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const beginEditLevel = () => {
    snapLevelIdRef.current = submission.levelId;
    setLevelInput(String(submission.levelId ?? ''));
    setLevelPreview(submission.level || null);
    setLevelSearchResults([]);
    setLevelExpanded(false);
    setEditingLevel(true);
  };

  const cancelEditLevel = () => {
    setEditingLevel(false);
    setLevelSearchResults([]);
    setLevelExpanded(false);
  };

  const saveLevel = async () => {
    const idNum = parseInt(levelInput.trim(), 10);
    if (Number.isNaN(idNum) || idNum <= 0) {
      toast.error(t('passSubmissions.errors.patch'));
      return;
    }
    if (idNum === snapLevelIdRef.current) {
      cancelEditLevel();
      return;
    }
    try {
      await patch({ levelId: idNum });
      cancelEditLevel();
    } catch {
      toast.error(t('passSubmissions.errors.patch'));
    }
  };

  const handleLevelSelect = (selectedLevel) => {
    setLevelInput(String(selectedLevel.id));
    setLevelPreview(selectedLevel);
    setLevelExpanded(false);
  };

  const beginEditJudgements = () => {
    snapJudgementsRef.current = judgementsFromSubmission(submission);
    setDraftJudgements(judgementsFromSubmission(submission));
    setDraftCombined(!!viewingFlags.isXPerfectCombined);
    setEditingJudgements(true);
  };

  const cancelEditJudgements = () => {
    setEditingJudgements(false);
  };

  const saveJudgements = async () => {
    const diff = diffJudgements(snapJudgementsRef.current, draftJudgements);
    const combinedChanged = !!draftCombined !== !!viewingFlags.isXPerfectCombined;
    if (Object.keys(diff).length === 0 && !combinedChanged) {
      cancelEditJudgements();
      return;
    }
    const body = {};
    if (Object.keys(diff).length > 0) body.judgements = diff;
    if (combinedChanged) body.flags = { isXPerfectCombined: !!draftCombined };
    try {
      await patch(body);
      cancelEditJudgements();
    } catch {
      toast.error(t('passSubmissions.errors.patch'));
    }
  };

  const beginEditSpeed = () => {
    const s = submission.speed;
    const str = s !== null && s !== undefined ? String(s) : '1.0';
    snapSpeedRef.current = str;
    setDraftSpeed(str);
    setEditingSpeed(true);
  };

  const cancelEditSpeed = () => {
    setEditingSpeed(false);
  };

  const saveSpeed = async () => {
    const trimmed = draftSpeed.trim();
    const parsed = trimmed === '' ? 1 : parseFloat(trimmed);
    if (Number.isNaN(parsed)) {
      toast.error(t('passSubmissions.errors.patch'));
      return;
    }
    const snapParsed = parseFloat(snapSpeedRef.current || '1');
    if (parsed === snapParsed) {
      cancelEditSpeed();
      return;
    }
    try {
      await patch({ speed: parsed });
      cancelEditSpeed();
    } catch {
      toast.error(t('passSubmissions.errors.patch'));
    }
  };

  const beginEditFlags = () => {
    snapKeyCountRef.current = keyCountDraftFromSubmission(submission);
    snapFlagsRef.current = flagsFromSubmission(submission);
    setDraftKeyCount(keyCountDraftFromSubmission(submission));
    setDraftFlags(flagsFromSubmission(submission));
    setEditingFlags(true);
  };

  const cancelEditFlags = () => {
    setEditingFlags(false);
  };

  const saveFlags = async () => {
    const trimmed = draftKeyCount.trim();
    if (trimmed !== '' && keyCountPatchValue(trimmed) === null) {
      toast.error(t('passSubmissions.errors.invalidKeyCount'));
      return;
    }

    const flagsDiff = diffFlags(snapFlagsRef.current, draftFlags);
    const keyCountDiff = keyCountChanged(snapKeyCountRef.current, draftKeyCount);

    if (!keyCountDiff && Object.keys(flagsDiff).length === 0) {
      cancelEditFlags();
      return;
    }

    const body = {};
    if (keyCountDiff) {
      body.keyCount = keyCountPatchValue(draftKeyCount);
    }
    if (Object.keys(flagsDiff).length > 0) {
      body.flags = flagsDiff;
    }

    try {
      await patch(body);
      cancelEditFlags();
    } catch {
      toast.error(t('passSubmissions.errors.patch'));
    }
  };

  const level = submission.level;
  const flags = submission.flags;

  const keyCountDisplay = useMemo(() => {
    const count = normalizeKeyCount(submission.keyCount);
    if (count != null) {
      return t('passSubmissions.details.flags.keyCount', { count });
    }
    if (flags?.is16K) return t('passSubmissions.details.flags.types.16k');
    if (flags?.is12K) return t('passSubmissions.details.flags.types.12k');
    return null;
  }, [submission.keyCount, flags?.is12K, flags?.is16K, t]);
  const diffIconKey = level?.diffId;

  return (
    <div className="pass-submission-meta-edit">
      <div className="detail-row pass-submission-meta-row">
        <span className="detail-label">{t('passSubmissions.details.level')}</span>
        <div className="pass-submission-meta-row-main">
          {!editingLevel ? (
            <>
              <div
                className="level-info"
                onClick={() => {
                  if (level?.id) {
                    window.open(`/levels/${level.id}`, '_blank');
                  }
                }}
              >
                <img
                  src={selectIconSize(difficultyDict[diffIconKey]?.icon, ICON_SIZE.MEDIUM)}
                  alt={getSongDisplayName(level)}
                  className="diff-icon"
                />
                <span className="detail-value">{getSongDisplayName(level) || 'Null'}</span>
              </div>
              <button type="button" className="pass-submission-meta-edit-btn" onClick={beginEditLevel}>
                {t('passSubmissions.edit.edit')}
              </button>
            </>
          ) : (
            <div className="pass-submission-level-edit">
              <div className="id-input">
                <div className="search-container" ref={levelSearchContainerRef}>
                  <SearchField
                    type="text"
                    autoComplete="off"
                    placeholder={t('passSubmissions.edit.levelPlaceholder')}
                    name="levelId"
                    value={levelInput}
                    onChange={handleLevelInputChange}
                  />
                  {levelSearchResults.length > 0 && (
                    <button
                      type="button"
                      className={`expand-button btn-fill-primary ${levelExpanded ? 'expanded' : ''}`}
                      onClick={() => setLevelExpanded((e) => !e)}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </button>
                  )}
                </div>
                <div className={`level-dropdown ${levelExpanded ? 'expanded' : ''}`} ref={levelDropdownRef}>
                  {levelSearchResults.map((result) => (
                    <div
                      key={result.id}
                      className="level-option"
                      onClick={() => handleLevelSelect(result)}
                    >
                      <img
                        src={selectIconSize(difficultyDict[result.diffId]?.icon, ICON_SIZE.MEDIUM)}
                        alt={difficultyDict[result.diffId]?.name}
                        className="difficulty-icon"
                      />
                      <div className="level-content">
                        <div className="level-title">
                          {getSongDisplayName(result)} (ID: {result.id})
                        </div>
                        <div className="level-details">
                          <span>{result.artist}</span>
                          <span>{formatCreatorDisplay(result)}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="information">
                  {levelPreview && levelInput && /^\d+$/.test(levelInput.trim()) ? (
                    <a href={`/levels/${levelPreview.id}`} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }} target="_blank" rel="noopener noreferrer">
                      <img
                        src={selectIconSize(difficultyDict[levelPreview.diffId]?.icon, ICON_SIZE.MEDIUM)}
                        alt={difficultyDict[levelPreview.diffId]?.name}
                        className="level-icon"
                      />
                      <div className="level-info">
                        <h2 className="level-info-sub">{truncateString(getSongDisplayName(levelPreview), 30)}</h2>
                        <div className="level-info-sub">
                          <span>{truncateString(levelPreview.artist, 15)}</span>
                          {" | "}
                          <span>{formatCreatorDisplay(levelPreview)}</span>
                        </div>
                      </div>
                    </a>
                  ) : (
                    <div className="level-info">
                      <h2 className="level-info-sub" style={{ color: '#aaa' }}>
                        {levelLoading ? t('passSubmissions.edit.fetchingLevel') : t('passSubmissions.edit.songPlaceholder')}
                      </h2>
                    </div>
                  )}
                </div>
              </div>
              <div className="pass-submission-meta-actions">
                <button type="button" className="pass-submission-meta-save" onClick={saveLevel}>
                  {t('buttons.save', { ns: 'common' })}
                </button>
                <button type="button" className="pass-submission-meta-cancel" onClick={cancelEditLevel}>
                  {t('buttons.cancel', { ns: 'common' })}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {betweenLevelAndSpeed}

      <div className="detail-row pass-submission-meta-row">
        <span className="detail-label">{t('passSubmissions.details.speed')}</span>
        <div className="pass-submission-meta-row-main">
          {!editingSpeed ? (
            <>
              <span className="detail-value">{submission.speed ?? '1.0'}</span>
              <button type="button" className="pass-submission-meta-edit-btn" onClick={beginEditSpeed}>
                {t('passSubmissions.edit.edit')}
              </button>
            </>
          ) : (
            <div className="pass-submission-inline-edit">
              <input
                type="text"
                autoComplete="off"
                value={draftSpeed}
                onChange={(e) => setDraftSpeed(e.target.value)}
                className="pass-submission-speed-input"
              />
              <div className="pass-submission-meta-actions">
                <button type="button" className="pass-submission-meta-save" onClick={saveSpeed}>
                  {t('buttons.save', { ns: 'common' })}
                </button>
                <button type="button" className="pass-submission-meta-cancel" onClick={cancelEditSpeed}>
                  {t('buttons.cancel', { ns: 'common' })}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {betweenSpeedAndJudgements}

      <div className="detail-row pass-submission-meta-row">
        <span className="detail-label">{t('passSubmissions.details.judgements.label')}</span>
        <div className="pass-submission-meta-row-main">
          {!editingJudgements ? (
            <>
              <div
                className={`judgements-details${showXPerfectJudgementUi ? ' judgements-details--xperfect' : ''}${hasTilecountMismatch ? ' judgements-details--tilecount-mismatch pass-submission-judgements-tooltip-anchor' : ''}`}
                data-tooltip-id={
                  hasTilecountMismatch && levelTilecountForTooltip != null ? tilecountTooltipId : undefined
                }
              >
                <div className="judgements-details-list">
                  {displayJudgementKeys.map((k) => (
                    <span key={k} className={`judgement ${JUDGEMENT_CLASS[k]}`}>
                      {submission.judgements?.[k] !== null && submission.judgements?.[k] !== undefined
                        ? submission.judgements[k]
                        : '0'}
                    </span>
                  ))}
                </div>
                <span className={`pass-submission-judgements-accuracy${accuracyGlowClass ? ` ${accuracyGlowClass}` : ''}`}>{judgementAccuracy}</span>
              </div>
              <button type="button" className="pass-submission-meta-edit-btn" onClick={beginEditJudgements}>
                {t('passSubmissions.edit.edit')}
              </button>
            </>
          ) : (
            <div className="pass-submission-judgements-edit">
              <div className="pass-submission-judgements-stack">
                <div
                  className={`pass-submission-judgements-inputs${showXPerfectJudgementEdit ? ' pass-submission-judgements-inputs--xperfect' : ''}${hasTilecountMismatch ? ' pass-submission-judgements-inputs--tilecount-mismatch pass-submission-judgements-tooltip-anchor' : ''}`}
                  data-tooltip-id={
                    hasTilecountMismatch && levelTilecountForTooltip != null ? tilecountTooltipId : undefined
                  }
                >
                  {editJudgementKeys.map((k) => {
                    const labelKey = showXPerfectJudgementEdit && k === 'perfect'
                      ? 'passSubmissions.details.judgements.fields.xPerfect'
                      : draftCombined && k === 'perfectMinus'
                        ? 'passSubmissions.details.judgements.fields.perfectCombined'
                        : `passSubmissions.details.judgements.fields.${k}`;
                    const combineLabel = t('passSubmissions.details.flags.types.combinePerfects', {
                      defaultValue: 'Check this if Perfect+ and Perfect- are combined as a single judgement',
                    });
                    const showCombine = k === 'perfectMinus' && showXPerfectJudgementEdit;
                    return (
                      <div key={k} className={`pass-submission-judgement-field ${JUDGEMENT_CLASS[k] || ''}`}>
                        <span className="pass-submission-judgement-label">
                          {t(labelKey, { defaultValue: showXPerfectJudgementEdit && k === 'perfect' ? 'XPerfect' : undefined })}
                        </span>
                        <span className="pass-submission-judgement-input-row">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={draftJudgements[k]}
                            onChange={(e) =>
                              setDraftJudgements((prev) => ({ ...prev, [k]: e.target.value }))
                            }
                          />
                          {showCombine && (
                            <label className="pass-submission-combine-perfects" title={combineLabel}>
                              <input
                                type="checkbox"
                                checked={!!draftCombined}
                                aria-label={combineLabel}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setDraftCombined(checked);
                                  if (checked) {
                                    setDraftJudgements((prev) => ({
                                      ...prev,
                                      perfectMinus: foldPerfectBand(prev.perfectMinus, prev.perfectPlus),
                                      perfectPlus: '0',
                                    }));
                                  }
                                }}
                              />
                            </label>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <span className={`pass-submission-judgements-accuracy${accuracyGlowClass ? ` ${accuracyGlowClass}` : ''}`}>{judgementAccuracy}</span>
              </div>
              <div className="pass-submission-meta-actions">
                <button type="button" className="pass-submission-meta-save" onClick={saveJudgements}>
                  {t('buttons.save', { ns: 'common' })}
                </button>
                <button type="button" className="pass-submission-meta-cancel" onClick={cancelEditJudgements}>
                  {t('buttons.cancel', { ns: 'common' })}
                </button>
              </div>
            </div>
            )}
        </div>
      </div>

      {midspinWarningText ? (
        <p className="pass-submission-midspin-warning">{midspinWarningText}</p>
      ) : null}

      {hasTilecountMismatch && levelTilecountForTooltip != null && (
        <Tooltip
          id={tilecountTooltipId}
          place="top"
          className="pass-submission-tilecount-tooltip"
        >
          <Trans
            i18nKey={`passSubmissions.details.judgements.tilecountMismatchTooltip${getTilecountMismatchI18nSuffix(levelAutoTileCountForTooltip, levelMidspinCountForTooltip)}`}
            ns="components"
            values={{
              hitSum: judgementHitSum,
              tilecount: levelTilecountForTooltip,
              rawTilecount: submission.level?.tilecount,
              autoTileCount: levelAutoTileCountForTooltip,
              midspinCount: levelMidspinCountForTooltip,
            }}
            components={{ b: <b /> }}
          />
        </Tooltip>
      )}

      <div className="detail-row pass-submission-meta-row">
        <span className="detail-label">{t('passSubmissions.details.flags.label')}</span>
        <div className="pass-submission-meta-row-main">
          {!editingFlags ? (
            <>
              <div className="flags-details">
                {keyCountDisplay && <span>{keyCountDisplay}</span>}
                {flags?.isNoHoldTap && <span>{t('passSubmissions.details.flags.types.nht')}</span>}
                {eraDisplayKey === 'v2' ? (
                  <AdofaiVersionFlagTooltip variant="v2">
                    {t('passSubmissions.details.flags.era.v2')}
                  </AdofaiVersionFlagTooltip>
                ) : eraDisplayKey ? (
                  <span>{t(`passSubmissions.details.flags.era.${eraDisplayKey}`)}</span>
                ) : null}
                {flags?.isXPerfectMode && <span>{t('passSubmissions.details.flags.types.xPerfect')}</span>}
              </div>
              <button type="button" className="pass-submission-meta-edit-btn" onClick={beginEditFlags}>
                {t('passSubmissions.edit.edit')}
              </button>
            </>
          ) : (
            <div className="pass-submission-flags-edit">
              <label className="pass-submission-keycount-field">
                <span className="pass-submission-keycount-label">
                  {t('passSubmissions.details.flags.keyCountLabel')}
                </span>
                <input
                  type="number"
                  min={1}
                  step={1}
                  autoComplete="off"
                  placeholder={t('passSubmissions.details.flags.keyCountPlaceholder')}
                  value={draftKeyCount}
                  onChange={(e) => setDraftKeyCount(e.target.value)}
                  className="pass-submission-keycount-input"
                />
              </label>
              <label className="pass-submission-flag-field">
                <input
                  type="checkbox"
                  checked={draftFlags.isNoHoldTap}
                  onChange={(e) => setDraftFlags((f) => ({ ...f, isNoHoldTap: e.target.checked }))}
                />
                <span>{t('passSubmissions.details.flags.types.nht')}</span>
              </label>
              {showXPerfectToggle ? (
                <label className="pass-submission-flag-field">
                  <input
                    type="checkbox"
                    checked={!!draftFlags.isXPerfectMode}
                    onChange={(e) =>
                      setDraftFlags((f) => ({
                        ...f,
                        isXPerfectMode: e.target.checked,
                        isXPerfectCombined: e.target.checked ? f.isXPerfectCombined : false,
                      }))
                    }
                  />
                  <span>{t('passSubmissions.details.flags.types.xPerfect')}</span>
                </label>
              ) : null}
              <label className="pass-submission-flag-field pass-submission-era-field">
                <span>{t('passSubmissions.details.flags.types.adofaiVersion')}</span>
                <div className="pass-submission-era-select">
                  <CustomSelect
                    options={eraOptions}
                    value={eraOptions.find((o) => o.value === visualAdofaiVersion(draftFlags.adofaiVersion)) ?? eraOptions[0]}
                    onChange={(opt) => {
                      const version = keepStoredAdofaiVersion(opt?.value, draftFlags.adofaiVersion);
                      setDraftFlags((f) => ({
                        ...f,
                        adofaiVersion: version,
                        isAdofaiV2: version === ADOFAI_VERSION.V2,
                        isXPerfectMode: canUseXPerfectMode(version) ? f.isXPerfectMode : false,
                        isXPerfectCombined: canUseXPerfectMode(version) ? f.isXPerfectCombined : false,
                      }));
                    }}
                    placeholder={t('passSubmissions.details.flags.types.adofaiVersion')}
                    width="12rem"
                    isSearchable={false}
                  />
                </div>
              </label>
              <div className="pass-submission-meta-actions">
                <button type="button" className="pass-submission-meta-save" onClick={saveFlags}>
                  {t('buttons.save', { ns: 'common' })}
                </button>
                <button type="button" className="pass-submission-meta-cancel" onClick={cancelEditFlags}>
                  {t('buttons.cancel', { ns: 'common' })}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
