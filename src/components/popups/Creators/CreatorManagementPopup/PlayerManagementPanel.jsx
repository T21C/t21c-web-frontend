import { routes } from '@/api/routes';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-hot-toast';
import { SearchField } from '@/components/common/SearchField';
import { PopupShell } from '@/components/common/PopupShell';
import { CloseButton } from '@/components/common/buttons';
import { CountrySelect } from '@/components/common/selectors';
import { BanDurationFields, BanExpiryStatus, useBanDuration } from '@/components/common/BanDuration';
import { useAuth } from '@/contexts/AuthContext';
import { hasFlag, isBanExpired, permissionFlags, setUserPermission } from '@/utils/UserPermissions';
import api from '@/utils/api';
import { CreatorAssignmentPanel } from '@/components/popups/Creators/CreatorAssignmentPopup/CreatorAssignmentPanel';
import { userAvatarDisplayUrl } from '@/utils/playerAvatarDisplay';
import { LargeTextarea } from '@/components/common/LargeTextarea';
import { LARGE_TEXT_MAX } from '@/utils/textLimits';
import AliasListEditor from './AliasListEditor';
import PassRuleModeration from './PassRuleModeration';
import '@/components/popups/Creators/CreatorAssignmentPopup/creatorAssignmentPopup.css';

const PLAYER_TABS = [
  { id: 'update', i18nKey: 'player.modes.update' },
  { id: 'moderation', i18nKey: 'player.modes.moderation' },
  { id: 'link', i18nKey: 'player.modes.link' },
  { id: 'merge', i18nKey: 'player.modes.merge' },
  { id: 'notice', i18nKey: 'player.modes.notice' },
];

const REJECT_RECENT_UNITS = ['hours', 'days'];

const playerBanIsActive = (playerRecord) => {
  const flagged =
    hasFlag(playerRecord?.user, permissionFlags.BANNED) || playerRecord?.isBanned || false;
  if (!flagged) return false;
  return !isBanExpired(playerRecord?.bannedUntil);
};

const toPlayerMergeSearchQuery = (raw) => {
  const trimmed = String(raw || '').trim();
  if (/^[0-9]+$/.test(trimmed)) return `pid:${trimmed}`;
  return trimmed;
};

const playerDisplayName = (subject) => subject?.user?.nickname || subject?.name || '';

const MergePlayerIdentity = ({ subject, tt, showOpenProfile = false }) => {
  const displayName = playerDisplayName(subject);
  const handle = subject?.user?.username ? `@${subject.user.username}` : null;
  const country = subject?.country && subject.country !== 'XX' ? subject.country : null;
  return (
    <div className="merge-compare-identity">
      <img src={userAvatarDisplayUrl(subject) || ''} alt="" className="player-pfp" />
      <div className="merge-compare-meta">
        <span className="player-name">{displayName}</span>
        {handle ? <span className="player-handle">{handle}</span> : null}
        {country ? <span className="player-handle">{country}</span> : null}
        <span className="player-id">{tt('player.merge.idLabel', { id: subject?.id })}</span>
        {showOpenProfile && subject?.id ? (
          <a
            className="merge-profile-link"
            href={`/profile/${subject.id}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {tt('player.merge.openProfile')}
          </a>
        ) : null}
      </div>
    </div>
  );
};

MergePlayerIdentity.propTypes = {
  subject: PropTypes.object,
  tt: PropTypes.func.isRequired,
  showOpenProfile: PropTypes.bool,
};

const PlayerManagementPanel = ({
  player,
  onClose,
  onUpdate,
  onCreatorUserLinkedUpdate,
  initialMode,
  onlyMode,
}) => {
  const { t } = useTranslation(['components', 'common']);
  const tt = (key, opts) => t(`creatorManagementPopup.${key}`, opts);
  const { user: authUser } = useAuth();

  const [mode, setMode] = useState(initialMode || 'update');
  const [playerName, setPlayerName] = useState(player?.name || '');
  const [selectedCountry, setSelectedCountry] = useState(player?.country || 'XX');
  const [aliases, setAliases] = useState(() => player?.playerAliases?.map((a) => a.name) ?? []);
  const [newAlias, setNewAlias] = useState('');
  const [isBanned, setIsBanned] = useState(() => playerBanIsActive(player));
  const [bannedUntil, setBannedUntil] = useState(player?.bannedUntil ?? null);
  const playerBan = useBanDuration();
  const [isSubmissionsPaused, setIsSubmissionsPaused] = useState(
    hasFlag(player?.user, permissionFlags.SUBMISSIONS_PAUSED) || player?.isSubmissionsPaused || false,
  );
  const [isRatingBanned, setIsRatingBanned] = useState(
    hasFlag(player?.user, permissionFlags.RATING_BANNED) || player?.user?.isRatingBanned || false,
  );
  const [isTagVoteBanned, setIsTagVoteBanned] = useState(
    hasFlag(player?.user, permissionFlags.TAG_VOTE_BANNED) || player?.user?.isTagVoteBanned || false,
  );
  const [isRerateRequestBanned, setIsRerateRequestBanned] = useState(
    hasFlag(player?.user, permissionFlags.RERATE_REQUEST_BANNED) || player?.user?.isRerateRequestBanned || false,
  );
  const [rerateRequestBannedUntil, setRerateRequestBannedUntil] = useState(player?.rerateRequestBannedUntil ?? null);
  const [showBanConfirm, setShowBanConfirm] = useState(false);
  const [showPauseConfirm, setShowPauseConfirm] = useState(false);
  const [showRatingBanConfirm, setShowRatingBanConfirm] = useState(false);
  const [showTagVoteBanConfirm, setShowTagVoteBanConfirm] = useState(false);
  const [showRerateRequestBanConfirm, setShowRerateRequestBanConfirm] = useState(false);
  const [pendingBanState, setPendingBanState] = useState(false);
  const [pendingPauseState, setPendingPauseState] = useState(false);
  const [pendingRatingBanState, setPendingRatingBanState] = useState(false);
  const [pendingTagVoteBanState, setPendingTagVoteBanState] = useState(false);
  const [pendingRerateRequestBanState, setPendingRerateRequestBanState] = useState(false);
  const rerateBan = useBanDuration();
  const [rejectRecent, setRejectRecent] = useState(false);
  const rejectRecentWindow = useBanDuration();
  const [mergeSearch, setMergeSearch] = useState('');
  const [mergeResults, setMergeResults] = useState([]);
  const [mergeSearchLoading, setMergeSearchLoading] = useState(false);
  const [mergeTarget, setMergeTarget] = useState(null);
  const [showMergeConfirm, setShowMergeConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const isSuperAdminViewer = Boolean(authUser && hasFlag(authUser, permissionFlags.SUPER_ADMIN));
  const showLinkTab = isSuperAdminViewer && Boolean(player?.user?.id);

  const visibleTabs = useMemo(
    () =>
      PLAYER_TABS.filter((tab) => {
        if (onlyMode && tab.id !== onlyMode) return false;
        if (tab.id === 'link') return showLinkTab;
        if (tab.id === 'merge') return isSuperAdminViewer;
        return true;
      }),
    [showLinkTab, isSuperAdminViewer, onlyMode],
  );

  const refreshPlayerAliasesFromServer = useCallback(async () => {
    if (!player?.id) return player?.playerAliases ?? [];
    const response = await api.get(`${routes.database.players.root()}/${player.id}`);
    const rows = response.data?.playerAliases ?? [];
    setAliases(rows.map((a) => a.name));
    return rows;
  }, [player?.id, player?.playerAliases]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await refreshPlayerAliasesFromServer();
      } catch {
        // keep prop aliases
      }
      if (cancelled) return;
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshPlayerAliasesFromServer]);

  useEffect(() => {
    setPlayerName(player?.name || '');
    setSelectedCountry(player?.country || 'XX');
    setIsBanned(playerBanIsActive(player));
    setBannedUntil(player?.bannedUntil ?? null);
    setIsSubmissionsPaused(hasFlag(player?.user, permissionFlags.SUBMISSIONS_PAUSED) || false);
    setIsRatingBanned(hasFlag(player?.user, permissionFlags.RATING_BANNED) || false);
    setIsTagVoteBanned(hasFlag(player?.user, permissionFlags.TAG_VOTE_BANNED) || player?.user?.isTagVoteBanned || false);
    setIsRerateRequestBanned(
      hasFlag(player?.user, permissionFlags.RERATE_REQUEST_BANNED) || player?.user?.isRerateRequestBanned || false,
    );
    setRerateRequestBannedUntil(player?.rerateRequestBannedUntil ?? null);
  }, [player?.id, player?.name, player?.country, player?.user, player?.isBanned, player?.bannedUntil, player?.rerateRequestBannedUntil]);

  useEffect(() => {
    if (!visibleTabs.some((tab) => tab.id === mode)) {
      setMode(visibleTabs[0]?.id || 'update');
    }
  }, [mode, visibleTabs]);

  useEffect(() => {
    if (mode === 'merge') return;
    setMergeSearch('');
    setMergeResults([]);
    setMergeSearchLoading(false);
    setMergeTarget(null);
    setShowMergeConfirm(false);
  }, [mode]);

  useEffect(() => {
    if (mode !== 'merge' || mergeTarget) return;
    const trimmed = mergeSearch.trim();
    if (trimmed.length < 1) {
      setMergeResults([]);
      setMergeSearchLoading(false);
      return;
    }
    const query = toPlayerMergeSearchQuery(trimmed);
    let cancelled = false;
    setMergeSearchLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(
          `${routes.playersV3.search()}?query=${encodeURIComponent(query)}`,
        );
        if (cancelled) return;
        const body = res.data;
        const results = Array.isArray(body) ? body : (body?.results ?? []);
        setMergeResults(results.filter((row) => row.id !== player?.id));
      } catch {
        if (!cancelled) setMergeResults([]);
      } finally {
        if (!cancelled) setMergeSearchLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mode, mergeSearch, mergeTarget, player?.id]);

  const originalAliases = useMemo(
    () => player?.playerAliases?.map((a) => a.name) ?? [],
    [player?.playerAliases],
  );

  const hasPendingUpdateChanges = useMemo(() => {
    const nameChanged = playerName.trim() !== (player?.name || '').trim();
    const countryChanged = selectedCountry !== player?.country;
    const aliasesChanged =
      JSON.stringify([...aliases]) !== JSON.stringify([...originalAliases]);
    return nameChanged || countryChanged || aliasesChanged;
  }, [playerName, selectedCountry, aliases, player, originalAliases]);

  const banUnitLabel = useCallback((unit) => tt(`player.moderation.units.${unit}`), [t]);

  const clearMessages = () => {
    setError('');
    setSuccess('');
  };

  const handleAddAlias = () => {
    const trimmed = newAlias.trim();
    if (trimmed && !aliases.includes(trimmed)) {
      setAliases([...aliases, trimmed]);
    }
    setNewAlias('');
  };

  const handleRemoveAlias = (alias) => {
    setAliases(aliases.filter((a) => a !== alias));
  };

  const handlePlayerUpdate = async () => {
    if (!player?.id || !hasPendingUpdateChanges) return;
    setIsLoading(true);
    clearMessages();
    try {
      if (playerName.trim() !== (player.name || '').trim()) {
        await api.put(`${routes.database.players.root()}/${player.id}/name`, {
          name: playerName.trim(),
        });
      }
      if (selectedCountry !== player.country) {
        await api.put(`${routes.database.players.root()}/${player.id}/country`, {
          country: selectedCountry,
        });
      }
      const aliasesChanged =
        JSON.stringify([...aliases]) !== JSON.stringify([...originalAliases]);
      let playerAliases = player.playerAliases;
      if (aliasesChanged) {
        const response = await api.put(`${routes.database.players.root()}/${player.id}/aliases`, {
          aliases,
        });
        playerAliases = response.data?.playerAliases ?? [];
        setAliases(playerAliases.map((a) => a.name));
      } else {
        try {
          playerAliases = await refreshPlayerAliasesFromServer();
        } catch {
          // best-effort
        }
      }

      onUpdate?.({
        ...player,
        name: playerName.trim(),
        country: selectedCountry,
        playerAliases,
      });
      setSuccess(tt('player.success.updated'));
      toast.success(tt('player.success.updated'));
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.details ||
        tt('player.errors.updateFailed');
      setError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleBanUpdate = async (confirmed) => {
    if (!confirmed) {
      setShowBanConfirm(false);
      setPendingBanState(isBanned);
      playerBan.reset();
      return;
    }
    if (pendingBanState && !playerBan.isReady) {
      setError(tt('player.errors.banDuration'));
      return;
    }
    setIsLoading(true);
    clearMessages();
    try {
      const body = pendingBanState
        ? { isBanned: true, ...playerBan.requestFields() }
        : { isBanned: false };
      const response = await api.patch(`${routes.database.players.root()}/${player.id}/ban`, body);
      const updatedPlayer = response.data?.player;
      const isBannedValue = updatedPlayer?.isBanned ?? pendingBanState;
      const nextBannedUntil = isBannedValue ? (updatedPlayer?.bannedUntil ?? null) : null;
      setIsBanned(isBannedValue);
      setBannedUntil(nextBannedUntil);
      onUpdate?.({
        ...player,
        ...updatedPlayer,
        isBanned: isBannedValue,
        bannedUntil: nextBannedUntil,
        user: player.user
          ? setUserPermission(player.user, permissionFlags.BANNED, isBannedValue)
          : player.user,
      });
      toast.success(tt('player.success.moderation'));
      playerBan.reset();
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.details || tt('player.errors.banUpdate'));
    } finally {
      setIsLoading(false);
      setShowBanConfirm(false);
    }
  };

  const handlePauseUpdate = async (confirmed) => {
    if (!confirmed) {
      setShowPauseConfirm(false);
      setPendingPauseState(isSubmissionsPaused);
      return;
    }
    setIsLoading(true);
    clearMessages();
    try {
      const response = await api.patch(`${routes.database.players.root()}/${player.id}/pause-submissions`, {
        isSubmissionsPaused: pendingPauseState,
      });
      const updatedPlayer = response.data?.player;
      const isPausedValue = updatedPlayer?.isSubmissionsPaused ?? pendingPauseState;
      setIsSubmissionsPaused(isPausedValue);
      onUpdate?.({
        ...player,
        ...updatedPlayer,
        isSubmissionsPaused: isPausedValue,
        user: player.user
          ? setUserPermission(player.user, permissionFlags.SUBMISSIONS_PAUSED, isPausedValue)
          : player.user,
      });
      toast.success(tt('player.success.moderation'));
    } catch (err) {
      setError(err.response?.data?.details || tt('player.errors.pauseUpdate'));
    } finally {
      setIsLoading(false);
      setShowPauseConfirm(false);
    }
  };

  const handleRatingBanUpdate = async (confirmed) => {
    if (!confirmed) {
      setShowRatingBanConfirm(false);
      setPendingRatingBanState(isRatingBanned);
      return;
    }
    setIsLoading(true);
    clearMessages();
    try {
      const response = await api.patch(routes.admin.users.ratingBan(player.id), {
        isRatingBanned: pendingRatingBanState,
      });
      const isRatingBannedValue =
        response.data?.user?.isRatingBanned ?? pendingRatingBanState;
      setIsRatingBanned(isRatingBannedValue);
      onUpdate?.({
        ...player,
        isRatingBanned: isRatingBannedValue,
        user: player.user
          ? setUserPermission(player.user, permissionFlags.RATING_BANNED, isRatingBannedValue)
          : player.user,
      });
      toast.success(tt('player.success.moderation'));
    } catch (err) {
      setError(err.response?.data?.details || tt('player.errors.ratingBanUpdate'));
    } finally {
      setIsLoading(false);
      setShowRatingBanConfirm(false);
    }
  };

  const handleTagVoteBanUpdate = async (confirmed) => {
    if (!confirmed) {
      setShowTagVoteBanConfirm(false);
      setPendingTagVoteBanState(isTagVoteBanned);
      return;
    }
    setIsLoading(true);
    clearMessages();
    try {
      const response = await api.patch(routes.admin.users.tagVoteBan(player.id), {
        isTagVoteBanned: pendingTagVoteBanState,
      });
      const isTagVoteBannedValue =
        response.data?.user?.isTagVoteBanned ?? pendingTagVoteBanState;
      setIsTagVoteBanned(isTagVoteBannedValue);
      onUpdate?.({
        ...player,
        isTagVoteBanned: isTagVoteBannedValue,
        user: player.user
          ? setUserPermission(player.user, permissionFlags.TAG_VOTE_BANNED, isTagVoteBannedValue)
          : player.user,
      });
      toast.success(tt('player.success.moderation'));
    } catch (err) {
      setError(err.response?.data?.details || tt('player.errors.tagVoteBanUpdate'));
    } finally {
      setIsLoading(false);
      setShowTagVoteBanConfirm(false);
    }
  };

  const handleRerateRequestBanUpdate = async (confirmed) => {
    if (!confirmed) {
      setShowRerateRequestBanConfirm(false);
      setPendingRerateRequestBanState(isRerateRequestBanned);
      setRejectRecent(false);
      return;
    }
    if (pendingRerateRequestBanState && !rerateBan.isReady) {
      setError(tt('player.errors.banDuration'));
      return;
    }
    setIsLoading(true);
    clearMessages();
    try {
      const body = { isBanned: pendingRerateRequestBanState };
      if (pendingRerateRequestBanState) {
        Object.assign(body, rerateBan.requestFields());
        if (rejectRecent) {
          const windowFields = rejectRecentWindow.requestFields();
          body.rejectRecent = true;
          body.rejectRecentDuration = windowFields.duration;
          body.rejectRecentUnit = windowFields.unit;
        }
      }
      const response = await api.patch(routes.database.players.rerateRequestBan(player.id), body);
      const updatedPlayer = response.data?.player;
      const banned = Boolean(updatedPlayer?.isRerateRequestBanned ?? pendingRerateRequestBanState);
      const until = banned ? (updatedPlayer?.rerateRequestBannedUntil ?? null) : null;
      setIsRerateRequestBanned(banned);
      setRerateRequestBannedUntil(until);
      onUpdate?.({
        ...player,
        isRerateRequestBanned: banned,
        rerateRequestBannedUntil: until,
        user: player.user
          ? setUserPermission(player.user, permissionFlags.RERATE_REQUEST_BANNED, banned)
          : player.user,
      });
      toast.success(tt('player.success.moderation'));
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.details || tt('player.errors.moderationUpdate'));
    } finally {
      setIsLoading(false);
      setShowRerateRequestBanConfirm(false);
      setRejectRecent(false);
    }
  };

  const handleMergePlayer = async () => {
    if (!mergeTarget?.id) return;
    if (mergeTarget.id === player.id) {
      setError(tt('player.errors.mergeSelf'));
      setShowMergeConfirm(false);
      return;
    }
    setIsLoading(true);
    clearMessages();
    try {
      await api.post(routes.database.players.merge(player.id), {
        targetPlayerId: mergeTarget.id,
      });
      toast.success(tt('player.success.merge'));
      onClose();
      window.location.href = `/profile/${mergeTarget.id}`;
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.details ||
        tt('player.errors.mergeFailed');
      setError(msg);
      toast.error(msg);
      setShowMergeConfirm(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendNotice = async () => {
    const userId = player?.user?.id;
    const message = noticeMessage.trim();
    if (!userId || !message) return;
    if (message.length > LARGE_TEXT_MAX) {
      const msg = tt('player.errors.noticeLength', { max: LARGE_TEXT_MAX });
      setError(msg);
      toast.error(msg);
      return;
    }
    setIsLoading(true);
    clearMessages();
    try {
      await api.post(routes.admin.users.notice(userId), { message });
      setNoticeMessage('');
      setSuccess(tt('player.success.notice'));
      toast.success(tt('player.success.notice'));
    } catch (err) {
      const msg = err.response?.data?.error || tt('player.errors.noticeFailed');
      setError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreatorAssignmentUserUpdate = (updatedUser) => {
    // Assign/unassign APIs return a partial user (id/playerId/creatorId[/permissionFlags]).
    // Merge onto the existing user so permissionFlags and profile fields are not wiped.
    const mergedUser = updatedUser
      ? {
          ...player?.user,
          ...updatedUser,
          permissionFlags:
            updatedUser.permissionFlags ?? player?.user?.permissionFlags ?? 0,
        }
      : player?.user;
    onUpdate?.({ ...player, user: mergedUser });
    onCreatorUserLinkedUpdate?.(mergedUser);
  };

  const headerSubtitle = player?.user?.username ? `@${player.user.username}` : null;

  return (
    <PopupShell
      onClose={onClose}
      overlayClassName="creator-management-popup-container creator-management-popup-overlay"
      panelClassName="creator-management-popup"
    >
          <CloseButton variant="floating" onClick={onClose} aria-label={tt('close')} />

          <div className="popup-header">
            <h2 className="popup-header__title-block">
              <span className="popup-header-title">{player?.name || tt('player.titleFallback')}</span>
              <span className="popup-header-meta">
                {tt('player.idLabel', { id: player?.id })}
                {headerSubtitle ? ` · ${headerSubtitle}` : ''}
              </span>
            </h2>
            <div className="mode-selector popup-btn-grid">
              {visibleTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`mode-btn ${mode === tab.id ? 'active' : ''}`}
                  onClick={() => {
                    setMode(tab.id);
                    clearMessages();
                  }}
                >
                  {tt(tab.i18nKey)}
                </button>
              ))}
            </div>
          </div>

          {error ? <div className="error-message">{error}</div> : null}
          {success ? <div className="success-message">{success}</div> : null}

          <div className="popup-content">
            {mode === 'update' && (
              <div className="update-form">
                <div className="form-group">
                  <label>{tt('player.update.name.label')}</label>
                  <input
                    type="text"
                    autoComplete="off"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder={tt('player.update.name.placeholder')}
                    disabled={isLoading}
                  />
                </div>

                <div className="form-group">
                  <label>{tt('player.update.country.label')}</label>
                  <CountrySelect
                    value={selectedCountry}
                    onChange={setSelectedCountry}
                  />
                </div>

                <AliasListEditor
                  aliases={aliases}
                  newAlias={newAlias}
                  onNewAliasChange={setNewAlias}
                  onAdd={handleAddAlias}
                  onRemove={handleRemoveAlias}
                  disabled={isLoading}
                  label={tt('update.aliases.label')}
                  placeholder={tt('update.aliases.placeholder')}
                  addLabel={tt('update.aliases.add')}
                />

                <button
                  type="button"
                  className={`action-button ${isLoading ? 'loading' : ''}`}
                  onClick={handlePlayerUpdate}
                  disabled={isLoading || !hasPendingUpdateChanges || !playerName.trim()}
                >
                  {isLoading ? (
                    <svg className="spinner spinner-svg spinner-medium" viewBox="0 0 50 50">
                      <circle cx="25" cy="25" r="20" fill="none" strokeWidth="5" />
                    </svg>
                  ) : (
                    tt('player.update.saveButton')
                  )}
                </button>
              </div>
            )}

            {mode === 'moderation' && (
              <div className="player-moderation-form">
                <div className="moderation-option">
                  <label className="moderation-option__label">
                    <input
                      type="checkbox"
                      checked={showBanConfirm ? pendingBanState : isBanned}
                      onChange={(e) => {
                        setPendingBanState(e.target.checked);
                        setShowBanConfirm(true);
                        if (e.target.checked) {
                          playerBan.reset();
                        }
                      }}
                      disabled={isLoading || showBanConfirm}
                    />
                    <span>{tt('player.moderation.ban')}</span>
                  </label>
                  {isBanned && !showBanConfirm && (
                    <BanExpiryStatus
                      until={bannedUntil}
                      className="moderation-option__status"
                      untilText={(date) => tt('player.moderation.bannedUntil', { date })}
                      permanentText={tt('player.moderation.bannedPermanently')}
                    />
                  )}
                  {showBanConfirm && (
                    <div className="moderation-confirm">
                      <p>{pendingBanState ? tt('player.moderation.banConfirm') : tt('player.moderation.unbanConfirm')}</p>
                      {pendingBanState && (
                        <BanDurationFields
                          duration={playerBan.duration}
                          unit={playerBan.unit}
                          onDurationChange={playerBan.setDuration}
                          onUnitChange={playerBan.setUnit}
                          disabled={isLoading}
                          label={tt('player.moderation.banFor')}
                          durationAria={tt('player.moderation.banDurationAria')}
                          unitAria={tt('player.moderation.banUnitAria')}
                          unitLabel={banUnitLabel}
                        />
                      )}
                      <div className="moderation-confirm__actions popup-btn-grid">
                        <button
                          type="button"
                          className="action-button"
                          onClick={() => handleBanUpdate(true)}
                          disabled={isLoading || (pendingBanState && !playerBan.isReady)}
                        >
                          {t('buttons.confirm', { ns: 'common' })}
                        </button>
                        <button type="button" className="mode-btn" onClick={() => handleBanUpdate(false)} disabled={isLoading}>
                          {t('buttons.cancel', { ns: 'common' })}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {player?.id && <PassRuleModeration playerId={player.id} />}

                <div className="moderation-option">
                  <label className="moderation-option__label">
                    <input
                      type="checkbox"
                      checked={showPauseConfirm ? pendingPauseState : isSubmissionsPaused}
                      onChange={(e) => {
                        setPendingPauseState(e.target.checked);
                        setShowPauseConfirm(true);
                      }}
                      disabled={isLoading || showPauseConfirm}
                    />
                    <span>{tt('player.moderation.pause')}</span>
                  </label>
                  {showPauseConfirm ? (
                    <div className="moderation-confirm">
                      <p>{pendingPauseState ? tt('player.moderation.pauseConfirm') : tt('player.moderation.resumeConfirm')}</p>
                      <div className="moderation-confirm__actions popup-btn-grid">
                        <button type="button" className="action-button" onClick={() => handlePauseUpdate(true)} disabled={isLoading}>
                          {t('buttons.confirm', { ns: 'common' })}
                        </button>
                        <button type="button" className="mode-btn" onClick={() => handlePauseUpdate(false)} disabled={isLoading}>
                          {t('buttons.cancel', { ns: 'common' })}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="moderation-option">
                  <label className="moderation-option__label">
                    <input
                      type="checkbox"
                      checked={showRatingBanConfirm ? pendingRatingBanState : isRatingBanned}
                      onChange={(e) => {
                        setPendingRatingBanState(e.target.checked);
                        setShowRatingBanConfirm(true);
                      }}
                      disabled={isLoading || showRatingBanConfirm}
                    />
                    <span>{tt('player.moderation.ratingBan')}</span>
                  </label>
                  {showRatingBanConfirm ? (
                    <div className="moderation-confirm">
                      <p>
                        {pendingRatingBanState
                          ? tt('player.moderation.ratingBanConfirm')
                          : tt('player.moderation.ratingUnbanConfirm')}
                      </p>
                      <div className="moderation-confirm__actions popup-btn-grid">
                        <button type="button" className="action-button" onClick={() => handleRatingBanUpdate(true)} disabled={isLoading}>
                          {t('buttons.confirm', { ns: 'common' })}
                        </button>
                        <button type="button" className="mode-btn" onClick={() => handleRatingBanUpdate(false)} disabled={isLoading}>
                          {t('buttons.cancel', { ns: 'common' })}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="moderation-option">
                  <label className="moderation-option__label">
                    <input
                      type="checkbox"
                      checked={showTagVoteBanConfirm ? pendingTagVoteBanState : isTagVoteBanned}
                      onChange={(e) => {
                        setPendingTagVoteBanState(e.target.checked);
                        setShowTagVoteBanConfirm(true);
                      }}
                      disabled={isLoading || showTagVoteBanConfirm}
                    />
                    <span>{tt('player.moderation.tagVoteBan')}</span>
                  </label>
                  {showTagVoteBanConfirm ? (
                    <div className="moderation-confirm">
                      <p>
                        {pendingTagVoteBanState
                          ? tt('player.moderation.tagVoteBanConfirm')
                          : tt('player.moderation.tagVoteUnbanConfirm')}
                      </p>
                      <div className="moderation-confirm__actions popup-btn-grid">
                        <button type="button" className="action-button" onClick={() => handleTagVoteBanUpdate(true)} disabled={isLoading}>
                          {t('buttons.confirm', { ns: 'common' })}
                        </button>
                        <button type="button" className="mode-btn" onClick={() => handleTagVoteBanUpdate(false)} disabled={isLoading}>
                          {t('buttons.cancel', { ns: 'common' })}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>

                {isSuperAdminViewer && (
                <div className="moderation-option">
                  <label className="moderation-option__label">
                    <input
                      type="checkbox"
                      checked={showRerateRequestBanConfirm ? pendingRerateRequestBanState : isRerateRequestBanned}
                      onChange={(e) => {
                        setPendingRerateRequestBanState(e.target.checked);
                        setShowRerateRequestBanConfirm(true);
                      }}
                      disabled={isLoading || showRerateRequestBanConfirm}
                    />
                    <span>{tt('player.moderation.rerateRequestBan')}</span>
                  </label>
                  {isRerateRequestBanned && !showRerateRequestBanConfirm && (
                    <BanExpiryStatus
                      until={rerateRequestBannedUntil}
                      className="moderation-option__status"
                      untilText={(date) => tt('player.moderation.bannedUntil', { date })}
                      permanentText={tt('player.moderation.bannedPermanently')}
                    />
                  )}
                  {showRerateRequestBanConfirm && (
                    <div className="moderation-confirm">
                      <p>
                        {pendingRerateRequestBanState
                          ? tt('player.moderation.rerateRequestBanConfirm')
                          : tt('player.moderation.rerateRequestUnbanConfirm')}
                      </p>
                      {pendingRerateRequestBanState && (
                        <>
                          <BanDurationFields
                            duration={rerateBan.duration}
                            unit={rerateBan.unit}
                            onDurationChange={rerateBan.setDuration}
                            onUnitChange={rerateBan.setUnit}
                            disabled={isLoading}
                            label={tt('player.moderation.banFor')}
                            durationAria={tt('player.moderation.banDurationAria')}
                            unitAria={tt('player.moderation.banUnitAria')}
                            unitLabel={banUnitLabel}
                          />
                          <label className="moderation-option__label">
                            <input
                              type="checkbox"
                              checked={rejectRecent}
                              onChange={(e) => setRejectRecent(e.target.checked)}
                              disabled={isLoading}
                            />
                            <span>{tt('player.moderation.rejectRecent')}</span>
                          </label>
                          {rejectRecent && (
                            <BanDurationFields
                              duration={rejectRecentWindow.duration}
                              unit={rejectRecentWindow.unit}
                              onDurationChange={rejectRecentWindow.setDuration}
                              onUnitChange={rejectRecentWindow.setUnit}
                              disabled={isLoading}
                              allowForever={false}
                              units={REJECT_RECENT_UNITS}
                              label={tt('player.moderation.banFor')}
                              durationAria={tt('player.moderation.rejectRecentDurationAria')}
                              unitAria={tt('player.moderation.rejectRecentUnitAria')}
                              unitLabel={banUnitLabel}
                            />
                          )}
                        </>
                      )}
                      <div className="moderation-confirm__actions popup-btn-grid">
                        <button
                          type="button"
                          className="action-button"
                          onClick={() => handleRerateRequestBanUpdate(true)}
                          disabled={isLoading || (pendingRerateRequestBanState && !rerateBan.isReady)}
                        >
                          {t('buttons.confirm', { ns: 'common' })}
                        </button>
                        <button type="button" className="mode-btn" onClick={() => handleRerateRequestBanUpdate(false)} disabled={isLoading}>
                          {t('buttons.cancel', { ns: 'common' })}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                )}
              </div>
            )}

            {mode === 'link' && showLinkTab && (
              <div className="player-link-form">
                <p className="form-hint">{tt('player.link.hint')}</p>
                <div className="creator-assignment-popup-host creator-assignment-popup-host--embedded">
                  <div className="creator-assignment-popup">
                    <CreatorAssignmentPanel
                      user={player.user}
                      onUserUpdate={handleCreatorAssignmentUserUpdate}
                      showIntro={false}
                    />
                  </div>
                </div>
              </div>
            )}

            {mode === 'merge' && isSuperAdminViewer && (
              <div className="merge-form">
                <div className="warning-notice">
                  <div className="warning-notice-icon">!</div>
                  <div className="warning-notice-content">
                    <strong>{tt('player.merge.warning.title')}</strong>{' '}
                    {tt('player.merge.warning.message', { name: playerDisplayName(player) })}
                  </div>
                </div>

                {mergeTarget ? (
                  <>
                    <div className="merge-compare">
                      <div className="merge-compare-card merge-compare-card--source">
                        <span className="merge-compare-label">{tt('player.merge.source.label')}</span>
                        <MergePlayerIdentity subject={player} tt={tt} />
                      </div>
                      <div className="merge-compare-card merge-compare-card--dest">
                        <span className="merge-compare-label">{tt('player.merge.destination.label')}</span>
                        <MergePlayerIdentity subject={mergeTarget} tt={tt} showOpenProfile />
                      </div>
                    </div>
                    <div className="merge-compare-actions">
                      <button
                        type="button"
                        className="mode-btn"
                        onClick={() => {
                          setMergeTarget(null);
                          setShowMergeConfirm(false);
                        }}
                        disabled={isLoading}
                      >
                        {tt('player.merge.changeDestination')}
                      </button>
                      <button
                        type="button"
                        className={`action-button warning ${isLoading ? 'loading' : ''}`}
                        onClick={() => setShowMergeConfirm(true)}
                        disabled={isLoading || !mergeTarget?.id || mergeTarget.id === player.id}
                      >
                        {tt('player.merge.mergeButton')}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="form-group">
                      <label>{tt('player.merge.search.label')}</label>
                      <SearchField
                        type="text"
                        autoComplete="off"
                        value={mergeSearch}
                        onChange={(e) => setMergeSearch(e.target.value)}
                        placeholder={tt('player.merge.search.placeholder')}
                        disabled={isLoading}
                      />
                    </div>
                    <p className="form-hint">{tt('player.merge.search.hint')}</p>
                    <div className="player-results-list">
                      {mergeSearchLoading ? (
                        <div className="player-loading-row">
                          {t('loading.generic', { ns: 'common' })}
                        </div>
                      ) : mergeResults.length === 0 ? (
                        <div className="player-empty-row">
                          {mergeSearch.trim().length > 0
                            ? tt('player.merge.search.noResults')
                            : tt('player.merge.search.empty')}
                        </div>
                      ) : (
                        mergeResults.map((result) => (
                          <div key={result.id} className="player-result-row">
                            <img
                              src={userAvatarDisplayUrl(result) || ''}
                              alt=""
                              className="player-pfp"
                            />
                            <div className="player-result-info">
                              <span className="player-name">
                                {playerDisplayName(result)}
                              </span>
                              {result.user?.username ? (
                                <span className="player-handle">@{result.user.username}</span>
                              ) : null}
                              <span className="player-id">
                                {tt('player.merge.idLabel', { id: result.id })}
                              </span>
                            </div>
                            <button
                              type="button"
                              className="assign-row-button"
                              onClick={() => setMergeTarget(result)}
                              disabled={isLoading}
                            >
                              {tt('player.merge.search.selectButton')}
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )}

                {showMergeConfirm && mergeTarget ? (
                  <div className="confirm-dialog">
                    <div className="confirm-content confirm-content--merge">
                      <div className="merge-compare">
                        <div className="merge-compare-card merge-compare-card--source">
                          <span className="merge-compare-label">{tt('player.merge.source.label')}</span>
                          <MergePlayerIdentity subject={player} tt={tt} />
                        </div>
                        <div className="merge-compare-card merge-compare-card--dest">
                          <span className="merge-compare-label">{tt('player.merge.destination.label')}</span>
                          <MergePlayerIdentity subject={mergeTarget} tt={tt} showOpenProfile />
                        </div>
                      </div>
                      <p>
                        {tt('player.merge.confirm.message', {
                          sourceName: playerDisplayName(player),
                          destName: playerDisplayName(mergeTarget),
                        })}
                      </p>
                      <div className="confirm-buttons popup-btn-grid">
                        <button
                          type="button"
                          className="confirm-yes"
                          onClick={handleMergePlayer}
                          disabled={isLoading}
                        >
                          {tt('player.merge.confirm.confirmButton', {
                            name: playerDisplayName(mergeTarget),
                          })}
                        </button>
                        <button
                          type="button"
                          className="confirm-no"
                          onClick={() => setShowMergeConfirm(false)}
                          disabled={isLoading}
                        >
                          {t('buttons.cancel', { ns: 'common' })}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            )}

            {mode === 'notice' && (
              <div className="player-notice-form">
                {!player?.user?.id && (
                  <p className="player-notice-form__hint">{tt('player.notice.noAccount')}</p>
                )}
                <div className="form-group">
                  <label htmlFor="player-notice-message">{tt('player.notice.notes.label')}</label>
                  <LargeTextarea
                    id="player-notice-message"
                    value={noticeMessage}
                    onChange={(e) => setNoticeMessage(e.target.value)}
                    placeholder={tt('player.notice.notes.placeholder')}
                    rows={6}
                    disabled={isLoading || !player?.user?.id}
                  />
                </div>
                <button
                  type="button"
                  className={`action-button ${isLoading ? 'loading' : ''}`}
                  onClick={handleSendNotice}
                  disabled={
                    isLoading
                    || !player?.user?.id
                    || !noticeMessage.trim()
                  }
                >
                  {isLoading ? (
                    <svg className="spinner spinner-svg spinner-medium" viewBox="0 0 50 50">
                      <circle cx="25" cy="25" r="20" fill="none" strokeWidth="5" />
                    </svg>
                  ) : (
                    tt('player.notice.sendButton')
                  )}
                </button>
              </div>
            )}
          </div>
    </PopupShell>
  );
};

PlayerManagementPanel.propTypes = {
  player: PropTypes.shape({
    id: PropTypes.number.isRequired,
    name: PropTypes.string,
    country: PropTypes.string,
    isBanned: PropTypes.bool,
    bannedUntil: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
    isSubmissionsPaused: PropTypes.bool,
    isRatingBanned: PropTypes.bool,
    isTagVoteBanned: PropTypes.bool,
    user: PropTypes.object,
    playerAliases: PropTypes.array,
  }).isRequired,
  onClose: PropTypes.func.isRequired,
  onUpdate: PropTypes.func,
  onCreatorUserLinkedUpdate: PropTypes.func,
  initialMode: PropTypes.string,
  onlyMode: PropTypes.string,
};

export default PlayerManagementPanel;
