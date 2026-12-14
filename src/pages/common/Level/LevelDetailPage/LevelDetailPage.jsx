import { routes } from '@/api/routes';
// tuf-search: #LevelDetailPage #levelDetailPage #level #levelDetail — {{song}}
/* eslint-disable no-unused-vars */
// eslint-disable-next-line no-unused-vars
import "./leveldetailpage.css"
import placeholder from "@/assets/placeholder/3.png";
import React, { useEffect, useLayoutEffect, useState, useRef, useCallback, useMemo } from "react";
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { SearchField } from "@/components/common/SearchField";
import { Portal } from "@/components/common/Portal";
import { PopupShell } from "@/components/common/PopupShell";
import { PORTALED_PANEL_CLASS, usePortaledPanelAnchor } from "@/hooks/usePortaledPanelAnchor";
import { communityTagHoverTitle, formatCommunityTagScore, groupTagsByGroup, sortTagsByGroupThenSortOrder } from '@/utils/communityTags';
import TagConfidenceBar from '@/components/common/display/TagConfidenceBar/TagConfidenceBar';

import { getPrimaryVideoLink, getVideoProvider, getLocalVideoPreview, getVideoEmbedModifierClass, getVideoIframeReferrerPolicy, getVideoIframeScrolling, splitVideoLinks } from "@/utils/videoLink";
import { getBilibiliCoverUrl } from "@/utils/bilibiliCover";
import { getDouyinCoverUrl } from "@/utils/douyinCover";

import { Tooltip } from '@/components/common/display/Tooltip';
import { useTranslation } from "react-i18next";
import { ClearCard } from "@/components/cards";
import { VirtualList, useScrollParent } from "@/components/common/VirtualList";
import {
  EditLevelPopup,
  LevelDownloadPopup,
  LinkedLevelsPopup,
  WebAdofaiViewerButton,
} from "@/components/popups/Levels";
import { RatingDetailPopup } from "@/components/popups/Rating";
import { AddToPackPopup } from "@/components/popups/Packs";
import { SongPopup } from "@/components/popups/Songs";
import { ArtistPopup } from "@/components/popups/Artists";
import { useAuth } from "@/contexts/AuthContext";
import { useZenMode } from "@/contexts/ZenModeContext";
import api from "@/utils/api";
import { useDifficultyContext } from "@/contexts/DifficultyContext";
import { ArtistGenAiChip, MetaTags, ScoreV2GraphDropdown, PpBasescoreEditTooltip } from "@/components/common/display";
import { buildLevelMeta } from "@/utils/meta";
import { StatusBanner } from "@/components/common/display/StatusBanner/StatusBanner";
import LevelCensorReasons from "@/components/levels/LevelCensorReasons";
import { LinkIcon } from "@/components/common/icons/LinkIcon";
import { 
  DownloadIcon, 
  EditIcon,
  HistoryListIcon, 
  SteamIcon, 
  PackIcon, 
  TournamentAppearanceIcon,
  ChartIcon, 
  MetronomeIcon, 
  SpeedIcon, 
  LegacyDiffIcon, 
  PercentIcon, 
  CalendarIcon, 
  ScoreIcon,
  RefreshIcon,
  ShuffleIcon,
  TimeIcon,
  ArrowIcon,
  VideoLinkIcon,
  TUFHelperLiteOpenIcon,
  BellIcon,
  BellOffIcon,
  SparkleIcon,
  EyeIcon,
  EyeOffIcon,
  ReferenceIcon,
} from "@/components/common/icons";
import { CreatorIcon } from "@/components/common/icons/CreatorIcon";
import { createEventSystem, creatorTeamLabel, formatBaseScore, formatDate, formatPassDate, ICON_SIZE, isCdnUrl, normalizeKeyCount, selectIconSize, sortLevelCredits } from "@/utils/Utility";
import { formatAccuracyRatio } from "@/utils/statFormatters";
import {
  formatAutoTilecountTooltip,
  formatBpmMultiple,
  getBpmDoubleMultiples,
  getSongDisplayName,
  getArtistDisplayName,
  formatDuration,
} from "@/utils/levelHelpers";
import { RouletteWheel, SlotMachine, StateDisplay } from '@/components/common/selectors';
import { CloseButton, LikeButton } from '@/components/common/buttons';
import { CommentFormatter } from '@/components/misc';
import CommunityTagVotePopup from './CommunityTagVotePopup';
import LevelRequestMenu from '@/components/requests/LevelRequestMenu';
import HeaderReportButton from '@/components/requests/HeaderReportButton';
import { userCanEditLevel } from '@/components/requests/levelRequestShared';
import { toast } from 'react-hot-toast';
import { ABILITIES, hasBit } from '@/utils/Abilities';
import { canUseCurationZen, hasFlag, permissionFlags } from "@/utils/UserPermissions";
import { LevelPackViewModes } from "@/utils/constants";
import { resolveTournamentAppearanceHref } from "@/utils/tournamentPlacements";
import {
  getCurationTypesResolved,
  hasAbility,
  hydrateCurationWithCatalog,
  sortCurationsForDisplay,
} from "@/utils/curationTypeUtils";
import i18next from "i18next";
import { getTufHelperLiteDownloadState, openTufHelperLiteLevelById, openTufHelperLiteLevelByUrl, useTufHelperLiteDownloadedIds, useTufHelperLiteHealth, useTufHelperLiteJobs } from '@/hooks/useTufHelperLiteIpc';
import { navigateExternal } from '@/utils/externalNavigationGate';

const minus2Reasons = []
const gimmickReasons = []


const ENABLE_ROULETTE = import.meta.env.VITE_APRIL_FOOLS === "true";

const LEVEL_DETAIL_TOOLTIP_STYLE = { zIndex: 1000 };

function LevelDetailTooltip({ style, ...props }) {
  return (
    <Portal>
      <Tooltip
        {...props}
        positionStrategy="fixed"
        style={{ ...LEVEL_DETAIL_TOOLTIP_STYLE, ...style }}
      />
    </Portal>
  );
}

const getHighScores = (players) => {
  if (!players?.length) return null;
  const sortedPlayers = [...players].sort((a, b) => 
    new Date(a.vidUploadTime) - new Date(b.vidUploadTime));
  const keyedPasses = sortedPlayers.filter((pass) => normalizeKeyCount(pass.keyCount) != null);
  return {
    firstClear: sortedPlayers[0],
    highestScore: sortedPlayers.reduce((a, b) => 
      b.scoreV2 > a.scoreV2 ? b : a),
    highestAcc: sortedPlayers.reduce((a, b) => 
      b.accuracy > a.accuracy ? b : a),
    highestSpeed: sortedPlayers.some(p => p.speed) ? 
      sortedPlayers.reduce((a, b) => (b.speed || 0) > (a.speed || 0) ? b : a) : null,
    lowestKeyCount: keyedPasses.length
      ? keyedPasses.reduce((a, b) =>
          normalizeKeyCount(b.keyCount) < normalizeKeyCount(a.keyCount) ? b : a)
      : null,
  };
};

const getPassUploadTime = (pass) => (
  pass.vidUploadTime ? new Date(pass.vidUploadTime).getTime() : 0
);

const getLeaderboardSortValue = (pass, sortType) => {
  switch (sortType) {
    case 'TIME':
      return getPassUploadTime(pass);
    case 'ACC':
      return pass.judgements?.accuracy ?? pass.accuracy ?? 0;
    case 'SPEED':
      return pass.speed ?? 0;
    case 'SCR':
    default:
      return pass.scoreV2 ?? 0;
  }
};

const pickBestPassForSort = (existing, candidate, sortType, sortDirection) => {
  if (sortType === 'TIME') {
    const preferHigher = sortDirection === 'desc';
    const existingTime = getPassUploadTime(existing);
    const candidateTime = getPassUploadTime(candidate);
    if (candidateTime !== existingTime) {
      return preferHigher
        ? (candidateTime > existingTime ? candidate : existing)
        : (candidateTime < existingTime ? candidate : existing);
    }
  } else {
    const existingVal = getLeaderboardSortValue(existing, sortType);
    const candidateVal = getLeaderboardSortValue(candidate, sortType);
    if (candidateVal !== existingVal) {
      return candidateVal > existingVal ? candidate : existing;
    }
  }

  const existingTime = getPassUploadTime(existing);
  const candidateTime = getPassUploadTime(candidate);
  if (candidateTime !== existingTime) {
    return candidateTime > existingTime ? candidate : existing;
  }
  return (candidate.id ?? 0) > (existing.id ?? 0) ? candidate : existing;
};

const dedupePassesByPlayer = (passes, sortType, sortDirection) => {
  const byPlayer = new Map();
  for (const pass of passes) {
    const playerKey = pass.playerId ?? pass.id;
    const existing = byPlayer.get(playerKey);
    if (!existing) {
      byPlayer.set(playerKey, pass);
    } else {
      byPlayer.set(playerKey, pickBestPassForSort(existing, pass, sortType, sortDirection));
    }
  }
  return Array.from(byPlayer.values());
};

const passMatchesPlayerSearch = (pass, query) => {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const haystacks = [
    pass?.player?.name,
    pass?.player?.user?.username,
    pass?.player?.user?.nickname,
  ];
  return haystacks.some((value) => String(value || '').toLowerCase().includes(needle));
};

const StatClearLink = ({ pass, children, title }) => {
  if (!pass?.id) {
    return (
      <span className="info-desc" title={title}>
        {children}
      </span>
    );
  }
  return (
    <Link className="info-desc info-desc-link" to={`/passes/${pass.id}`} title={title}>
      {children}
    </Link>
  );
};

const StatPlayerValue = ({ pass, player, text }) => {
  const name = player || '';
  const valueText = name && text.startsWith(name) ? text.slice(name.length) : '';

  return (
    <StatClearLink pass={pass} title={text}>
      {name && valueText ? (
        <>
          <span className="info-desc-name">{name}</span>
          <span className="info-desc-value">{valueText}</span>
        </>
      ) : (
        text
      )}
    </StatClearLink>
  );
};

const AliasesDropdown = ({ aliases, show, onClose }) => {
  const { t } = useTranslation('pages');
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  const handleDropdownClick = (e) => {
    e.stopPropagation();
  };

  if (!show || !aliases?.length) return null;

  return (
    <div className="aliases-dropdown" ref={dropdownRef} onClick={handleDropdownClick}>
      <div className="aliases-header">{t('levelDetail.aliases.header')}</div>
      <div className="aliases-list">
        {aliases.map((alias, index) => (
          <div key={index} className="alias-item">
            <span className="alias-label">{alias.alias}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const TagsDropdown = ({ tags, show, onClose, anchorRef, onVoteClick, level, difficultyDict }) => {
  const { t } = useTranslation('pages');
  const panelRef = useRef(null);

  const { panelStyle, placement, portalRoot } = usePortaledPanelAnchor({
    open: show,
    anchorRef,
    panelRef,
    reanchorDeps: [tags?.length, Boolean(onVoteClick)],
  });

  useEffect(() => {
    const handleClickOutside = (event) => {
      const dropdownEl = panelRef.current;
      const anchorEl = anchorRef?.current;
      const target = event.target;

      if (dropdownEl?.contains(target)) return;
      if (anchorEl?.contains(target)) return;

      if (dropdownEl) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose, anchorRef]);

  const handleDropdownClick = (e) => {
    e.stopPropagation();
  };

  if (!show || !portalRoot) return null;
  if (!tags?.length && typeof onVoteClick !== 'function') return null;

  const groupedTags = groupTagsByGroup(tags || []);

  return (
    <Portal root={portalRoot}>
    <div
      className={`tags-dropdown ${PORTALED_PANEL_CLASS} portaled-panel--z-dropdown`}
      ref={panelRef}
      onClick={handleDropdownClick}
      data-placement={placement}
      style={panelStyle}
    >
      <div className="tags-header">
        <span className="tags-header-title">{t("levelDetail.tags.header") || "Tags"}</span>
        {typeof onVoteClick === 'function' && (
          <button
            type="button"
            className="tags-header-vote"
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={(e) => {
              e.stopPropagation();
              onVoteClick();
            }}
          >
            {t("levelDetail.tags.vote.open")}
          </button>
        )}
      </div>
      {groupedTags.length > 0 && (
      <div className="tags-grouped-list">
        {groupedTags.map((group) => (
          <div key={group.name || "ungrouped"} className="tags-group">
            {group.name && <div className="tags-group-header">{group.name}</div>}
            <div className="tags-group-items">
              {group.tags.map((tag) => (
                <PpBasescoreEditTooltip
                  key={tag.id}
                  tag={tag}
                  level={level}
                  difficultyDict={difficultyDict}
                >
                  <div
                    className="tag-chip"
                    style={{
                      "--tag-bg-color": `${tag.color}40`,
                      "--tag-border-color": tag.color,
                      "--tag-text-color": tag.color,
                    }}
                    title={communityTagHoverTitle(tag)}
                  >
                    <span className="tag-chip-icon-wrap">
                      <TagConfidenceBar score={tag.score} show={Boolean(tag.isCommunity)}>
                        {tag.icon ? (
                          <img src={selectIconSize(tag.icon, ICON_SIZE.SMALL)} alt={tag.name} className="tag-chip-icon" />
                        ) : (
                          <span className="tag-chip-letter">{tag.name.charAt(0).toUpperCase()}</span>
                        )}
                      </TagConfidenceBar>
                    </span>
                    <span className="tag-chip-name">{tag.name}</span>
                    {tag.isCommunity && formatCommunityTagScore(tag.score) ? (
                      <span className="tag-chip-score">{formatCommunityTagScore(tag.score)}</span>
                    ) : null}
                  </div>
                </PpBasescoreEditTooltip>
              ))}
            </div>
          </div>
        ))}
      </div>
      )}
    </div>
    </Portal>
  );
};

const FullInfoPopup = ({ level, onClose, videoDetail, difficulty, onArtistClick }) => {
  const { t } = useTranslation('pages');

  const formatCredits = () => {
    if (!level.levelCredits || level.levelCredits.length === 0) {
      return (
        <div className="each-info">
          <span>{t('levelDetail.info.creator')}:</span>
          <span>{level.creator}</span>
        </div>
      );
    }

    const creditsByRole = sortLevelCredits(level.levelCredits).reduce((acc, credit) => {
      const role = String(credit?.role ?? '').toLowerCase();
      if (!role) return acc;
      if (!acc[role]) {
        acc[role] = [];
      }
      
      const aliasNames = credit.creator?.creatorAliases?.slice(0, 6).map(alias => alias.name).join(', ');
      const moreCount = credit.creator?.creatorAliases?.length > 6 ? ` (+${credit.creator.creatorAliases.length - 6} more)` : '';
      const creatorName = credit.creator?.creatorAliases?.length > 0 
        ? `${credit.creator.name} (${aliasNames}${moreCount})`
        : credit.creator?.name;
      if (!creatorName) return acc;
      acc[role].push({name: creatorName, isOwner: credit.isOwner, id: credit.creator.id});
      return acc;
    }, {});

    const charters = creditsByRole['charter'] || [];
    const vfxers = creditsByRole['vfxer'] || [];
    const specialThanks = creditsByRole['specialthanks'] || creditsByRole['specialThanks'] || [];

    return (
      <div className="credits-grid">
        <div className="credits-column">
          <div className="role-header">{t('levelDetail.info.roles.charter')}</div>
          {charters.map((charter, index) => (
            <div key={`charter-${index}`} className="creator-item">
              {charter.isOwner && <div className="owner-badge" title="Owner">Owner</div>}
              <Link className="creator-name" to={`/creator/${charter.id}`}>{charter.name}</Link>
            </div>
          ))}
        </div>
        <div className="credits-column">
          <div className="role-header">{t('levelDetail.info.roles.vfxer')}</div>
          {vfxers.map((vfxer, index) => (
            <Link key={`vfxer-${index}`} className="creator-name" to={`/creator/${vfxer.id}`}>{vfxer.name}</Link>
          ))}
        </div>
        {specialThanks.length > 0 && (
          <div className="credits-column credits-column--thanks">
            <div className="role-header">{t('levelDetail.info.roles.specialThanks')}</div>
            {specialThanks.map((credit, index) => (
              <Link key={`specialThanks-${index}`} className="creator-name" to={`/creator/${credit.id}`}>{credit.name}</Link>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderArtists = () => {
    const artists = level?.songObject?.artists;
    if (!Array.isArray(artists) || artists.length === 0) return null;
    return (
      <div className="each-info each-info--artists">
        <span className="each-info__artist-list">
          {artists.map((artist, idx) => (
            <span key={artist?.id ?? `${artist?.name ?? 'artist'}-${idx}`} className="each-info__artist-item">
              <span
                className="each-info__artist-name"
                onClick={onArtistClick ? () => onArtistClick(artist) : undefined}
                role={onArtistClick ? 'button' : undefined}
                tabIndex={onArtistClick ? 0 : undefined}
                onKeyDown={(e) => {
                  if (!onArtistClick) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onArtistClick(artist);
                  }
                }}
              >
                {artist?.name ?? '—'}
              </span>
              <ArtistGenAiChip artist={artist} />
              {idx < artists.length - 1 ? <span className="each-info__artist-sep"> & </span> : null}
            </span>
          ))}
        </span>
      </div>
    );
  };
  return (
    <PopupShell
      onClose={onClose}
      overlayClassName="level-detail-popup-overlay"
      panelClassName="level-detail-popup"
    >
        <div className="popup-content">
          <div className="popup-header" style={{ '--popup-header-bg': difficulty?.color ? `${difficulty.color}cc` : undefined }}>
            <h2>{getSongDisplayName(level)}</h2>
            {level?.songObject?.artists && Array.isArray(level.songObject.artists) && level.songObject.artists.length > 0 ? (
              <p className="popup-header__artists">{renderArtists()}</p>
            ) : (
              <p>{getArtistDisplayName(level)}</p>
            )}
            <span className="createdAt">{t('levelDetail.info.createdAt')}: {formatDate(level.createdAt, i18next?.language)}</span>
            <CloseButton
              variant="floating"
              className="popup-close-button"
              onClick={onClose}
              title={t('levelDetail.buttons.close')}
              aria-label={t('levelDetail.buttons.close')}
            />
          </div>
          <div className="popup-body">
            <div className="team-info">
              {level.teamObject && (
                <div id="team" className="each-info team-name">
                  <span>{t('levelDetail.info.team')}:</span>
                  <span>{level.teamObject.name}</span>
                </div>
              )}
              <div id="difficulty" className="each-info">
                <span>{t('levelDetail.info.difficulty')}:</span>
                <span>{difficulty?.name ?? '—'}</span>
              </div>
              {(level.baseScore || difficulty?.baseScore) != null ? (
                <div id="base-score" className="each-info">
                  <span>{t('levelDetail.info.baseScore')}:</span>
                  <span>{level.baseScore || difficulty?.baseScore}PP</span>
                </div>
              ) : null}
              {(level.ppBaseScore || difficulty?.ppBaseScore) != null ? (
                <div id="pp-base-score" className="each-info">
                  <span>{t('levelDetail.info.ppBaseScore')}:</span>
                  <span>{level.ppBaseScore || difficulty?.ppBaseScore}PP</span>
                </div>
              ) : null}
              {level.aliases && level.aliases.length > 0 && (
                <div id="aliases" className="each-info">
                  <span>{t('levelDetail.info.aliases')}:</span>
                  <span>
                    {level.aliases.map(alias => 
                      `${alias.field}: ${alias.alias}`
                    ).join(', ')}
                  </span>
                </div>
              )}
              {level.description && (
                <div id="description" className="each-info each-info--description">
                  <span>{t('levelDetail.info.description')}:</span>
                  <span>{level.description}</span>
                </div>
              )}
              {level.publicComments && (
                <div id="comments" className="each-info">
                  <span>{t('levelDetail.info.comments')}:</span>
                  <span>{level.publicComments}</span>
                </div>
              )}
            </div>
            {formatCredits()}
            <div className="links">
              {level.videoLink && (
                <a href={getPrimaryVideoLink(level.videoLink)} target="_blank" rel="noopener noreferrer" title={t('levelDetail.links.thumbnailNotFound.goToVideo')}>
                  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" stroke="#ffffff" strokeWidth="1.5"/>
                    <path d="M15.91 11.672a.375.375 0 010 .656l-5.603 3.113a.375.375 0 01-.557-.328V8.887c0-.286.307-.466.557-.327l5.603 3.112z" stroke="#ffffff" strokeWidth="1.5"/>
                  </svg>
                </a>
              )}
              {level.dlLink && (
                <a href={level.dlLink} target="_blank" rel="noopener noreferrer" title={t('levelDetail.links.download')}>
                  <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path d="M17 17H17.01M17.4 14H18C18.9319 14 19.3978 14 19.7654 14.1522C20.2554 14.3552 20.6448 14.7446 20.8478 15.2346C21 15.6022 21 16.0681 21 17C21 17.9319 21 18.3978 20.8478 18.7654C20.6448 19.2554 20.2554 19.6448 19.7654 19.8478C19.3978 20 18.9319 20 18 20H6C5.06812 20 4.60218 20 4.23463 19.8478C3.74458 19.6448 3.35523 19.2554 3.15224 18.7654C3 18.3978 3 17.9319 3 17C3 16.0681 3 15.6022 3.15224 15.2346C3.35523 14.7446 3.74458 14.3552 4.23463 14.1522C4.60218 14 5.06812 14 6 14H6.6M12 15V4M12 15L9 12M12 15L15 12" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </a>
              )}
              {level.workshopLink && (
                <a href={level.workshopLink} target="_blank" rel="noopener noreferrer" title={t('levelDetail.links.workshop')}>
                  <SteamIcon color="#ffffff" size={50} />
                </a>
              )}
            </div>
          </div>
        </div>
    </PopupShell>
  );
};

function pendingQueueText(value) {
  if (value === undefined || value === null) return '';
  return String(value).trim();
}

const PENDING_QUEUE = {
  curation: {
    isActive: (level) => Boolean(level?.toCuration),
    zenMode: 'curation',
    headerKey: 'levelDetail.toCurationPending.header',
    numberKey: 'levelDetail.toCurationPending.number',
    requesterKey: null,
    messageKey: 'levelDetail.toCurationPending.message',
    emptyKey: 'levelDetail.toCurationPending.noDetails',
    openKey: 'levelDetail.toCurationPending.open',
    number: (level) => level.curationRerateNum,
    requester: () => '',
    reason: (level) => level.curationRerateReason,
    openPath: (levelId) => `/admin/curations/rating/${levelId}`,
    zenPath: '/admin/curations/rating/zen',
    zenLockedKey: 'rating.curationRating.zenLocked',
    zenAllowed: canUseCurationZen,
  },
  rerate: {
    isActive: (level) => Boolean(level?.toRate),
    zenMode: 'difficulty',
    headerKey: 'levelDetail.toRatePending.header',
    numberKey: 'levelDetail.toRatePending.rerateNumber',
    requesterKey: 'levelDetail.toRatePending.requesterFR',
    messageKey: 'levelDetail.toRatePending.rerateMessage',
    emptyKey: 'levelDetail.toRatePending.noDetails',
    openKey: 'levelDetail.toRatePending.openRating',
    number: (level) => level.rerateNum,
    requester: (level) => level.requesterFR,
    reason: (level) => level.rerateReason,
    openPath: (levelId) => `/rating/${levelId}`,
    zenPath: '/rating/zen',
    zenLockedKey: 'rating.zen.errors.normalRatingLocked',
    zenAllowed: (user) => Boolean(user?.id),
  },
};

const PendingQueueDropdown = ({ show, onClose, level, containerRef, kind }) => {
  const spec = PENDING_QUEUE[kind];
  const { t } = useTranslation(['pages', 'common']);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { hasUnfinishedDeck } = useZenMode(spec.zenMode);
  const zenAllowed = spec.zenAllowed(user);

  useEffect(() => {
    if (!show) return;
    const handlePointerDownCapture = (event) => {
      if (containerRef?.current?.contains(event.target)) return;
      onClose();
    };
    document.addEventListener('mousedown', handlePointerDownCapture, true);
    return () => document.removeEventListener('mousedown', handlePointerDownCapture, true);
  }, [show, onClose, containerRef]);

  useEffect(() => {
    if (!show) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [show, onClose]);

  if (!show || !spec.isActive(level)) return null;

  const number = pendingQueueText(spec.number(level));
  const requester = spec.requesterKey ? pendingQueueText(spec.requester(level)) : '';
  const reason = pendingQueueText(spec.reason(level));

  return (
    <div className="to-rate-pending-dropdown">
      <div className="to-rate-pending-header">{t(spec.headerKey)}</div>
      <div className="to-rate-pending-body">
        {number && (
          <p>
            <b>{t(spec.numberKey)}</b>
            <span>{number}</span>
          </p>
        )}
        {requester && (
          <p>
            <b>{t(spec.requesterKey)}</b>
            <span>{requester}</span>
          </p>
        )}
        {reason && (
          <p className="to-rate-pending-reason">
            <b>{t(spec.messageKey)}</b>
            <CommentFormatter>{reason}</CommentFormatter>
          </p>
        )}
        {!number && !requester && !reason && (
          <p className="to-rate-pending-empty">{t(spec.emptyKey)}</p>
        )}
        {level.id && (
          hasUnfinishedDeck && zenAllowed ? (
            <button
              type="button"
              className="btn-fill-primary btn-block to-rate-pending-open"
              onClick={() => {
                toast.error(t(spec.zenLockedKey));
                navigate(spec.zenPath);
              }}
            >
              {t(spec.openKey)}
            </button>
          ) : (
            <Link
              className="btn-fill-primary btn-block to-rate-pending-open"
              to={spec.openPath(level.id)}
            >
              {t(spec.openKey)}
            </Link>
          )
        )}
      </div>
    </div>
  );
};

const WeeklyAppearanceDropdown = ({ schedules, show, onClose, containerRef }) => {
  const { t } = useTranslation(['pages', 'common']);

  useEffect(() => {
    if (!show) return;
    const handlePointerDownCapture = (event) => {
      if (containerRef?.current?.contains(event.target)) return;
      onClose();
    };
    document.addEventListener('mousedown', handlePointerDownCapture, true);
    return () => document.removeEventListener('mousedown', handlePointerDownCapture, true);
  }, [show, onClose, containerRef]);

  useEffect(() => {
    if (!show) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [show, onClose]);

  if (!show || !schedules?.length) return null;

  // Sort schedules by weekStart (most recent first)
  const sortedSchedules = [...schedules].sort((a, b) => {
    return new Date(b.weekStart) - new Date(a.weekStart);
  });

  return (
    <div className="weekly-appearance-dropdown">
      <div className="weekly-appearance-header">{t('levelDetail.weeklyAppearance.header')}</div>
      <div className="weekly-appearance-list">
        {sortedSchedules.map((schedule, index) => (
          <div 
            key={schedule.id || index} 
            className={`weekly-appearance-item weekly-appearance-item-${schedule.listType}`}
          >
            <div className="weekly-appearance-date">
              {formatDate(schedule.weekStart, i18next?.language)}
            </div>
            <div className="weekly-appearance-list-type">
              {schedule.listType === 'primary' 
                ? t('levelDetail.weeklyAppearance.primary') 
                : t('levelDetail.weeklyAppearance.secondary')}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const PackAppearanceDropdown = ({ packs, show, onClose, containerRef }) => {
  const { t } = useTranslation(['pages', 'common']);
  const panelRef = useRef(null);

  const { panelStyle, placement, portalRoot } = usePortaledPanelAnchor({
    open: show,
    anchorRef: containerRef,
    panelRef,
    horizontalAlign: 'end',
    reanchorDeps: [packs?.length],
    maxHeightCap: typeof window !== 'undefined' ? window.innerHeight * 0.7 : 640,
  });

  useEffect(() => {
    if (!show) return;
    const handlePointerDownCapture = (event) => {
      if (containerRef?.current?.contains(event.target)) return;
      if (panelRef?.current?.contains(event.target)) return;
      onClose();
    };
    document.addEventListener('mousedown', handlePointerDownCapture, true);
    return () => document.removeEventListener('mousedown', handlePointerDownCapture, true);
  }, [show, onClose, containerRef]);

  useEffect(() => {
    if (!show) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [show, onClose]);

  if (!show || !portalRoot) return null;
  if (!packs?.length) return null;

  return (
    <Portal root={portalRoot}>
    <div
      ref={panelRef}
      className={`pack-appearance-dropdown ${PORTALED_PANEL_CLASS} portaled-panel--z-dropdown`}
      data-placement={placement}
      style={panelStyle}
      role="dialog"
      aria-label={t('levelDetail.packAppearance.header')}
    >
      <div className="pack-appearance-header">{t('levelDetail.packAppearance.header')}</div>
      <div className="pack-appearance-list">
        {packs.map((pack) => {
          const ownerLabel =
            pack.packOwner?.username || pack.packOwner?.nickname || t('levelDetail.packAppearance.unknownOwner');
          return (
            <Link
              key={pack.id}
              to={`/packs/${pack.id}`}
              className="pack-appearance-item"
              onClick={onClose}
            >
              <div className="pack-appearance-icon">
                {pack.iconUrl ? (
                  <img src={selectIconSize(pack.iconUrl, ICON_SIZE.MEDIUM)} alt="" className="pack-appearance-icon-image" />
                ) : (
                  <span className="pack-appearance-icon-placeholder" aria-hidden>📦</span>
                )}
              </div>
              <div className="pack-appearance-info">
                <span className="pack-appearance-name">{pack.name}</span>
                <span className="pack-appearance-meta">
                  {t('levelDetail.packAppearance.by', { owner: ownerLabel })}
                  {' · '}
                  {pack.totalLevelCount || 0} {t('levelDetail.packAppearance.levels')}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
    </Portal>
  );
};

const TournamentAppearanceDropdown = ({ appearances, show, onClose, containerRef }) => {
  const { t } = useTranslation(['pages', 'common']);
  const panelRef = useRef(null);

  const { panelStyle, placement, portalRoot } = usePortaledPanelAnchor({
    open: show,
    anchorRef: containerRef,
    panelRef,
    horizontalAlign: 'end',
    reanchorDeps: [appearances?.length],
    maxHeightCap: typeof window !== 'undefined' ? window.innerHeight * 0.7 : 640,
  });

  useEffect(() => {
    if (!show) return;
    const handlePointerDownCapture = (event) => {
      if (containerRef?.current?.contains(event.target)) return;
      if (panelRef?.current?.contains(event.target)) return;
      onClose();
    };
    document.addEventListener('mousedown', handlePointerDownCapture, true);
    return () => document.removeEventListener('mousedown', handlePointerDownCapture, true);
  }, [show, onClose, containerRef]);

  useEffect(() => {
    if (!show) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [show, onClose]);

  if (!show || !portalRoot) return null;
  if (!appearances?.length) return null;

  const renderRowContent = (appearance) => {
    const tournament = appearance.tournament ?? {};
    const tierLabel = appearance.tier?.label || appearance.tier?.code || '';
    const tournamentName = tournament.fullName || tournament.shortName || '';
    const iconUrl = tournament.iconUrl || appearance.tier?.iconUrl || null;

    const metaParts = [tierLabel];
    if (tournament.sortYear) {
      metaParts.push(String(tournament.sortYear));
    } else if (tournament.series?.name) {
      metaParts.push(tournament.series.name);
    }

    return (
      <>
        <div className="tournament-appearance-icon">
          {iconUrl ? (
            <img src={selectIconSize(iconUrl, ICON_SIZE.MEDIUM)} alt="" className="tournament-appearance-icon-image" />
          ) : (
            <TournamentAppearanceIcon
              color="var(--color-white)"
              size="18px"
              className="tournament-appearance-icon-placeholder"
            />
          )}
        </div>
        <div className="tournament-appearance-info">
          <span className="tournament-appearance-name">{tournamentName}</span>
          <span className="tournament-appearance-meta">{metaParts.filter(Boolean).join(' · ')}</span>
        </div>
      </>
    );
  };

  return (
    <Portal root={portalRoot}>
    <div
      ref={panelRef}
      className={`tournament-appearance-dropdown ${PORTALED_PANEL_CLASS} portaled-panel--z-dropdown`}
      data-placement={placement}
      style={panelStyle}
      role="dialog"
      aria-label={t('levelDetail.tournamentAppearance.header')}
    >
      <div className="tournament-appearance-header">{t('levelDetail.tournamentAppearance.header')}</div>
      <div className="tournament-appearance-list">
        {appearances.map((appearance) => {
          const { href, external } = resolveTournamentAppearanceHref(appearance);
          const key = appearance.placementId ?? `${appearance.tournament?.id}-${appearance.tier?.code}`;

          if (href && external) {
            return (
              <a
                key={key}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="tournament-appearance-item"
                onClick={onClose}
              >
                {renderRowContent(appearance)}
              </a>
            );
          }

          if (href) {
            return (
              <Link
                key={key}
                to={href}
                className="tournament-appearance-item"
                onClick={onClose}
              >
                {renderRowContent(appearance)}
              </Link>
            );
          }

          return (
            <div key={key} className="tournament-appearance-item tournament-appearance-item--static">
              {renderRowContent(appearance)}
            </div>
          );
        })}
      </div>
    </div>
    </Portal>
  );
};

const RerateHistoryDropdown = ({ show, onClose, rerateHistory, difficultyDict, containerRef, boundaryRef }) => {
  const { t } = useTranslation(['pages', 'common']);
  const panelRef = useRef(null);

  const { panelStyle, placement, portalRoot } = usePortaledPanelAnchor({
    open: show,
    anchorRef: containerRef,
    panelRef,
    boundaryRef,
    horizontalAlign: 'end',
    reanchorDeps: [rerateHistory?.length],
    maxHeightCap: typeof window !== 'undefined' ? window.innerHeight * 0.7 : 640,
  });

  useEffect(() => {
    if (!show) return;
    const handlePointerDownCapture = (event) => {
      if (containerRef?.current?.contains(event.target)) return;
      if (panelRef?.current?.contains(event.target)) return;
      onClose();
    };
    document.addEventListener('mousedown', handlePointerDownCapture, true);
    return () => document.removeEventListener('mousedown', handlePointerDownCapture, true);
  }, [show, onClose, containerRef]);

  useEffect(() => {
    if (!show) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [show, onClose]);

  if (!show || !rerateHistory?.length || !portalRoot) return null;

  return (
    <Portal root={portalRoot}>
    <div
      ref={panelRef}
      className={`rerate-history-dropdown ${PORTALED_PANEL_CLASS} portaled-panel--z-dropdown`}
      data-placement={placement}
      style={panelStyle}
    >
      <div className="rerate-history-header">{t('levelDetail.rerateHistory.header', { defaultValue: 'Rerate History' })}</div>
      <div className="rerate-history-sequence">
        {rerateHistory.slice().reverse().map((entry, idx) => {
          const prevDiff = difficultyDict[entry.previousDiffId];
          const newDiff = difficultyDict[entry.newDiffId];
          const legacyPrevDiff = entry.oldLegacyValue;
          const legacyNewDiff = entry.newLegacyValue;
          return (
            <div className="rerate-history-row" key={entry.id || idx}>
              <div className="rerate-history-step">
                <div className="rerate-history-icon" title={prevDiff?.name || entry.previousDiffId}>
                  {legacyPrevDiff ? 
                  <LegacyDiffIcon diff={legacyPrevDiff} /> 
                  : prevDiff?.icon ? 
                  <img src={selectIconSize(prevDiff.icon, ICON_SIZE.SMALL)} alt={prevDiff.name} /> 
                  : <span>{prevDiff?.name || entry.previousDiffId}</span>}
                  {(entry.previousBaseScore || difficultyDict[entry.previousDiffId]?.baseScore !== undefined) && <div className="rerate-history-basescore">{entry.previousBaseScore || difficultyDict[entry.previousDiffId]?.baseScore}PP</div>}
                </div>
                <span className="rerate-history-arrow">➔</span>
                <div className="rerate-history-icon" title={newDiff?.name || entry.newDiffId}>
                  {legacyNewDiff ? 
                  <LegacyDiffIcon diff={legacyNewDiff} /> 
                  : newDiff?.icon ? 
                  <img src={selectIconSize(newDiff.icon, ICON_SIZE.SMALL)} alt={newDiff.name} /> : <span>{newDiff?.name || entry.newDiffId}</span>}
                  {(entry.newBaseScore || difficultyDict[entry.newDiffId]?.baseScore !== undefined) && <div className="rerate-history-basescore">{entry.newBaseScore || difficultyDict[entry.newDiffId]?.baseScore}PP</div>}
                </div>
                <div className="rerate-history-meta">
                  <span>{formatDate(entry.createdAt, i18next?.language)}</span>
                  {entry.user && <span className="rerate-history-user">{entry.user.username || entry.reratedBy}</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
    </Portal>
  );
};

function CurationHistoryTypeIcons({ typeIds, curationTypesDict }) {
  const { t } = useTranslation(['pages']);
  const types = getCurationTypesResolved({ typeIds }, curationTypesDict);
  if (!types.length) {
    return (
      <span
        className="curation-history-empty"
        title={t('levelDetail.curationHistory.empty', { defaultValue: 'None' })}
      >
        —
      </span>
    );
  }
  return (
    <div className="curation-history-icons">
      {types.map((type) => (
        <div className="curation-history-icon" key={type.id ?? type.name} title={type.name || String(type.id)}>
          {type.icon ? (
            <img src={selectIconSize(type.icon, ICON_SIZE.SMALL)} alt={type.name || ''} />
          ) : (
            <span>{type.name || type.id}</span>
          )}
        </div>
      ))}
    </div>
  );
}

const CurationHistoryList = ({ curationHistory, curationTypesDict }) => {
  const { t } = useTranslation(['pages', 'common']);
  if (!curationHistory?.length) return null;
  return (
    <div className="curation-history">
      <div className="curation-history-header">
        {t('levelDetail.curationHistory.header', { defaultValue: 'Curation History' })}
      </div>
      <div className="curation-history-sequence">
        {curationHistory.slice().reverse().map((entry, idx) => (
          <div className="curation-history-row" key={entry.id || idx}>
            <div className="curation-history-step">
              <CurationHistoryTypeIcons typeIds={entry.previousTypeIds} curationTypesDict={curationTypesDict} />
              <span className="curation-history-arrow">➔</span>
              <CurationHistoryTypeIcons typeIds={entry.newTypeIds} curationTypesDict={curationTypesDict} />
              <div className="curation-history-meta">
                <span className="curation-history-date">{formatDate(entry.createdAt, i18next?.language)}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const CurationHistoryDropdown = ({ show, onClose, curationHistory, curationTypesDict, containerRef, boundaryRef }) => {
  const panelRef = useRef(null);

  const { panelStyle, placement, portalRoot } = usePortaledPanelAnchor({
    open: show,
    anchorRef: containerRef,
    panelRef,
    boundaryRef,
    horizontalAlign: 'end',
    reanchorDeps: [curationHistory?.length],
    maxHeightCap: typeof window !== 'undefined' ? window.innerHeight * 0.7 : 640,
  });

  useEffect(() => {
    if (!show) return;
    const handlePointerDownCapture = (event) => {
      if (containerRef?.current?.contains(event.target)) return;
      if (panelRef?.current?.contains(event.target)) return;
      onClose();
    };
    document.addEventListener('mousedown', handlePointerDownCapture, true);
    return () => document.removeEventListener('mousedown', handlePointerDownCapture, true);
  }, [show, onClose, containerRef]);

  useEffect(() => {
    if (!show) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [show, onClose]);

  if (!show || !curationHistory?.length || !portalRoot) return null;

  return (
    <Portal root={portalRoot}>
      <div
        ref={panelRef}
        className={`curation-history-dropdown ${PORTALED_PANEL_CLASS} portaled-panel--z-dropdown`}
        data-placement={placement}
        style={panelStyle}
      >
        <CurationHistoryList curationHistory={curationHistory} curationTypesDict={curationTypesDict} />
      </div>
    </Portal>
  );
};

const LevelBannerWarningIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
    />
  </svg>
);

function removeInjectedCurationStyles(levelId) {
  if (levelId == null || levelId === '') {
    return;
  }
  document.querySelectorAll(
    [
      `[data-curation-styles="level-${levelId}"]`,
      `[data-custom-color-styles="level-${levelId}"]`,
    ].join(', '),
  ).forEach((el) => el.remove());
}

function removeInjectedExternalStyles(levelId) {
  if (levelId == null || levelId === '') {
    return;
  }
  document.querySelectorAll(
    `style[data-external-override="true"][data-level-id="${levelId}"]`,
  ).forEach((el) => el.remove());
}

const LevelDetailPageContent = ({ mockData = null }) => {
  const { t } = useTranslation(['pages', 'common', 'components']);
  const { id } = useParams();
  const detailPage = useLocation();
  const navigate = useNavigate();
  
  // Use previewLevelId if in preview mode, otherwise use URL parameter
  const effectiveId = id || mockData?.level.id;
  const [res, setRes] = useState(null);
  const [leaderboardSort, setLeaderboardSort] = useState("SCR");
  const [sortDirection, setSortDirection] = useState("desc"); // "desc" or "asc"
  const [leaderboardDedupe, setLeaderboardDedupe] = useState("on");
  const [leaderboardSearch, setLeaderboardSearch] = useState("");
  const [leaderboardShowHidden, setLeaderboardShowHidden] = useState("off");
  const [inclusivePasses, setInclusivePasses] = useState(null);
  const [infoLoading, setInfoLoading] = useState(true);
  const [sortedLeaderboard, setSortedLeaderboard] = useState([]);
  const { scrollRef: rankListScrollRef, scrollParent: rankListScrollParent } = useScrollParent();
  const [clearCount, setClearCount] = useState(0);
  const [hasRepeatedClears, setHasRepeatedClears] = useState(false);
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);

  const videoLinks = useMemo(
    () => splitVideoLinks(res?.level?.videoLink),
    [res?.level?.videoLink],
  );
  const videoDetailsByUrl = useMemo(() => {
    const entries = videoLinks.map((url) => [url, getLocalVideoPreview(url)]);
    return Object.fromEntries(entries);
  }, [videoLinks]);
  const primaryVideoDetail = videoDetailsByUrl[videoLinks[0]] ?? null;
  const activeVideoDetail = videoDetailsByUrl[videoLinks[activeVideoIndex]] ?? null;
  const activeVideoLink = videoLinks[activeVideoIndex] ?? '';
  const primaryThumb = primaryVideoDetail?.image || getBilibiliCoverUrl(videoLinks[0]) || getDouyinCoverUrl(videoLinks[0]);
  const activeThumb = activeVideoDetail?.image || getBilibiliCoverUrl(activeVideoLink) || getDouyinCoverUrl(activeVideoLink);

  // Custom styling state for curations
  const [curationStyles, setCurationStyles] = useState(null);
  
  // Expandable description state
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [isDescriptionCollapsed, setIsDescriptionCollapsed] = useState(false);
  const [descriptionMode, setDescriptionMode] = useState('curation');
  const [notFound, setNotFound] = useState(false);
  const [chartClearMute, setChartClearMute] = useState({ credited: false, muted: false });
  const [isTogglingChartClearMute, setIsTogglingChartClearMute] = useState(false);

  // Add support for external CSS overrides (for preview system)
  const [externalCssOverride, setExternalCssOverride] = useState(null);
  const externalStyleElementRef = useRef(null);
  
  // Flag to disable default styling (for preview mode)
  const [disableDefaultStyling, setDisableDefaultStyling] = useState(false);

  const { user } = useAuth();

  const [openDialog, setOpenDialog] = useState(false);
  const [openEditDialog, setOpenEditDialog] = useState(false);
  const [showAddToPackPopup, setShowAddToPackPopup] = useState(false);
  const [showSongPopup, setShowSongPopup] = useState(false);
  const [showArtistPopup, setShowArtistPopup] = useState(false);

  const { difficultyDict, curationTypesDict, difficulties, tags: catalogTags, tagsDict } = useDifficultyContext();
  const hasCommunityCatalog = useMemo(
    () => (catalogTags || []).some((tag) => Boolean(tag.isCommunity)),
    [catalogTags],
  );

  const location = useLocation();
  const levelMeta = useMemo(() => {
    if (!res?.level) return null;
    return buildLevelMeta(res.level, t, { pathname: location.pathname });
  }, [res?.level, t, location.pathname]);

  const [isLongDescription, setIsLongDescription] = useState(false);

  const [hasSongPopup, setHasSongPopup] = useState(false);
  const [hasArtistPopup, setHasArtistPopup] = useState(false);


  const [clickedArtist, setClickedArtist] = useState(null);

  const [activeAliasDropdown, setActiveAliasDropdown] = useState(null);
  const [showTagsDropdown, setShowTagsDropdown] = useState(false);
  const [showCommunityTagVotePopup, setShowCommunityTagVotePopup] = useState(false);
  const [showRatingPopup, setShowRatingPopup] = useState(false);
  const [settledRatingKind, setSettledRatingKind] = useState('difficulty');
  const [levelTimeout, setLevelTimeout] = useState(null);
  const [showWheel, setShowWheel] = useState(false);
  const [showSlotMachine, setShowSlotMachine] = useState(false);
  const [selectedDifficulty, setSelectedDifficulty] = useState(null);
  const [slots, setSlots] = useState(3);
  const [showMinus2Reason, setShowMinus2Reason] = useState(false);
  const [showGimmickReason, setShowGimmickReason] = useState(false);
  const [showDownloadPopup, setShowDownloadPopup] = useState(false);
  const [showRerateDropdown, setShowRerateDropdown] = useState(false);
  const [showCurationHistoryDropdown, setShowCurationHistoryDropdown] = useState(false);
  const [rerateArrowEnabled, setRerateArrowEnabled] = useState(true);
  const [showScoreGraphDropdown, setShowScoreGraphDropdown] = useState(false);
  const [scoreGraphIconEnabled, setScoreGraphIconEnabled] = useState(true);
  const [isRefreshingLeaderboard, setIsRefreshingLeaderboard] = useState(false);
  const [showWeeklyAppearanceDropdown, setShowWeeklyAppearanceDropdown] = useState(false);
  const [showPackAppearanceDropdown, setShowPackAppearanceDropdown] = useState(false);
  const [showTournamentAppearanceDropdown, setShowTournamentAppearanceDropdown] = useState(false);
  const [showToCurationPendingDropdown, setShowToCurationPendingDropdown] = useState(false);
  const [showToRatePendingDropdown, setShowToRatePendingDropdown] = useState(false);
  const [publicPackAppearances, setPublicPackAppearances] = useState([]);
  const [publicTournamentAppearances, setPublicTournamentAppearances] = useState([]);
  const [linkedLevels, setLinkedLevels] = useState([]);
  const [referenceDiffNames, setReferenceDiffNames] = useState([]);
  const [linkedShare, setLinkedShare] = useState({
    groupId: null,
  });
  const [showLinkedLevelsPopup, setShowLinkedLevelsPopup] = useState(false);
  const weeklyHeaderCornerSlotRef = useRef(null);
  const packHeaderCornerSlotRef = useRef(null);
  const tournamentHeaderCornerSlotRef = useRef(null);
  const toCurationHeaderCornerSlotRef = useRef(null);
  const toRateHeaderCornerSlotRef = useRef(null);
  const rerateHistoryAnchorRef = useRef(null);
  const curationHistoryAnchorRef = useRef(null);
  const wrapperLevelRef = useRef(null);
  const levelHeaderRef = useRef(null);
  const scoreGraphAnchorRef = useRef(null);
  const tagsAnchorRef = useRef(null);
  /** Tracks last seen CDN zip identity so we can refetch `/cdnData` after upload/import (`dlLink` / `fileId` change). */
  const cdnZipIdentityRef = useRef(null);
  const fetchGenerationRef = useRef(0);
  const inclusiveFetchGenerationRef = useRef(0);

  const tufHelperLiteHealth = useTufHelperLiteHealth();
  const tufHelperLiteJobs = useTufHelperLiteJobs();
  const tufHelperLiteDownloadedIds = useTufHelperLiteDownloadedIds(res?.level?.id);
  const tufHelperLiteDownload = getTufHelperLiteDownloadState(
    tufHelperLiteHealth,
    tufHelperLiteJobs.jobs,
    tufHelperLiteDownloadedIds.levelIdSet,
    res?.level,
    res?.level?.dlLink,
  );

  const closeWeeklyAppearanceDropdown = useCallback(() => setShowWeeklyAppearanceDropdown(false), []);
  const closePackAppearanceDropdown = useCallback(() => setShowPackAppearanceDropdown(false), []);
  const closeTournamentAppearanceDropdown = useCallback(
    () => setShowTournamentAppearanceDropdown(false),
    [],
  );
  const closeToCurationPendingDropdown = useCallback(() => setShowToCurationPendingDropdown(false), []);
  const closeToRatePendingDropdown = useCallback(() => setShowToRatePendingDropdown(false), []);
  const isSuperAdmin = hasFlag(user, permissionFlags.SUPER_ADMIN);
  const inclusiveSource = inclusivePasses && String(inclusivePasses.levelId) === String(effectiveId)
    ? inclusivePasses.passes
    : null;
  const showLevelLinksIcon = isSuperAdmin || linkedLevels.length > 0;
  const showReferenceIcon = referenceDiffNames.length > 0;
  const showHeaderCornerCluster = showLevelLinksIcon || showReferenceIcon;
  const referenceLevelLabel = showReferenceIcon
    ? t('levelDetail.tooltips.referenceLevel', { diffName: referenceDiffNames.join(', ') })
    : '';

  const applyLinkedLevelsResponse = useCallback((data) => {
    const levels = Array.isArray(data?.levels) ? data.levels : [];
    setLinkedLevels(levels);
    setLinkedShare({
      groupId: data?.groupId ?? null,
    });
  }, []);

  const sortArrowDirection = useMemo(() => {
    return sortDirection === "desc" ? "up" : "down";
  }, [sortDirection]);

  const sortIndicatorIcon = (direction) => {
    return <ArrowIcon className="sort-direction-indicator" direction={direction} headWidth={35} stemWidth={8} />;
  };

  const handleArtistClick = (artist) => {
    setClickedArtist(artist);
    setShowArtistPopup(true);
  };

  const renderCreatorHeaderDisplay = (level) => {
    if (!level) return null;
    const teamName = creatorTeamLabel(level);
    if (teamName) return <span className="level-creator-text">{teamName}</span>;

    const credits = sortLevelCredits(level.levelCredits);
    if (credits.length === 0) {
      return (
        <span className="level-creator-text">
          {t('levelDetail.info.noCredits', { defaultValue: 'No credits' })}
        </span>
      );
    }

    const byRole = credits.reduce((acc, credit) => {
      const role = String(credit?.role ?? '').toLowerCase();
      const creator = credit?.creator;
      if (!creator?.id || !creator?.name) return acc;
      if (!acc[role]) acc[role] = [];
      acc[role].push({ id: creator.id, name: creator.name });
      return acc;
    }, {});

    const charters = byRole.charter || [];
    const vfxers = byRole.vfxer || [];
    const primaryCount = charters.length + vfxers.length;

    const renderRole = (list) => {
      if (!Array.isArray(list) || list.length === 0) return null;
      if (list.length === 2) {
        return (
          <span className="level-creator-role">
            <Link className="level-creator-link" to={`/creator/${list[0].id}`}>
              {list[0].name}
            </Link>
            <span className="level-creator-sep"> & </span>
            <Link className="level-creator-link" to={`/creator/${list[1].id}`}>
              {list[1].name}
            </Link>
          </span>
        );
      }
      const first = list[0];
      const moreCount = list.length - 1;
      return (
        <span className="level-creator-role">
          <Link className="level-creator-link" to={`/creator/${first.id}`}>
            {first.name}
          </Link>
          {moreCount > 0 && (
            <span
              className="level-creator-more"
              role="button"
              tabIndex={0}
              onClick={() => setOpenDialog(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setOpenDialog(true);
                }
              }}
            >
              {` & ${moreCount} more`}
            </span>
          )}
        </span>
      );
    };

    if (primaryCount >= 3) {
      const parts = [renderRole(charters), renderRole(vfxers)].filter(Boolean);
      return (
        <span className="level-creator-multi">
          {parts.map((p, i) => (
            <span key={i} className="level-creator-part">
              {p}
              {i < parts.length - 1 ? <span className="level-creator-sep"> | </span> : null}
            </span>
          ))}
        </span>
      );
    }

    if (primaryCount === 2) {
      if (charters.length === 2) {
        return (
          <span className="level-creator-multi">
            <Link className="level-creator-link" to={`/creator/${charters[0].id}`}>
              {charters[0].name}
            </Link>
            <span className="level-creator-sep"> & </span>
            <Link className="level-creator-link" to={`/creator/${charters[1].id}`}>
              {charters[1].name}
            </Link>
          </span>
        );
      }
      if (vfxers.length === 2) {
        return (
          <span className="level-creator-multi">
            <Link className="level-creator-link" to={`/creator/${vfxers[0].id}`}>
              {vfxers[0].name}
            </Link>
            <span className="level-creator-sep"> & </span>
            <Link className="level-creator-link" to={`/creator/${vfxers[1].id}`}>
              {vfxers[1].name}
            </Link>
          </span>
        );
      }
      if (charters.length === 1 && vfxers.length === 1) {
        return (
          <span className="level-creator-multi">
            <Link className="level-creator-link" to={`/creator/${charters[0].id}`}>
              {charters[0].name}
            </Link>
            <span className="level-creator-sep"> | </span>
            <Link className="level-creator-link" to={`/creator/${vfxers[0].id}`}>
              {vfxers[0].name}
            </Link>
          </span>
        );
      }
    }

    const first = charters[0] || vfxers[0];
    if (first?.id && first?.name) {
      return (
        <Link className="level-creator-link" to={`/creator/${first.id}`}>
          {first.name}
        </Link>
      );
    }
    return (
      <span className="level-creator-text">
        {t('levelDetail.info.noCredits', { defaultValue: 'No credits' })}
      </span>
    );
  };

  useEffect(() => {
    setHasSongPopup(res?.level?.songObject !== undefined);
    setHasArtistPopup(res?.level?.songObject?.artists && res?.level?.songObject?.artists.length > 0);
  }, [res?.level]);

  const curationsSorted = useMemo(() => {
    if (!res?.level) return [];
    const raw = res.level.curations?.length
      ? res.level.curations
      : res.level.curation
        ? [res.level.curation]
        : [];
    return sortCurationsForDisplay(raw, curationTypesDict).map((c) =>
      hydrateCurationWithCatalog(c, curationTypesDict)
    );
  }, [res?.level?.curations, res?.level?.curation, res?.level, curationTypesDict]);

  const themeCurationHydrated = useMemo(() => {
    if (!res?.level?.curation) return null;
    return hydrateCurationWithCatalog(res.level.curation, curationTypesDict);
  }, [res?.level?.curation, curationTypesDict]);

  const curationDescription = (themeCurationHydrated?.description || '').trim();
  const levelDescription = (res?.level?.description || '').trim();
  const hasCurationDescription = curationDescription.length > 0;
  const hasLevelDescription = levelDescription.length > 0;
  const hasDescriptionSwitch = hasCurationDescription && hasLevelDescription;
  const showDescriptionBox = hasCurationDescription || hasLevelDescription;
  const activeDescription = descriptionMode === 'level' && hasLevelDescription
    ? levelDescription
    : hasCurationDescription
      ? curationDescription
      : levelDescription;
  const isCreatorDescriptionMode = hasLevelDescription && (
    !hasCurationDescription || descriptionMode === 'level'
  );

  useEffect(() => {
    setDescriptionMode(hasCurationDescription ? 'curation' : 'level');
    setIsDescriptionExpanded(false);
    setIsDescriptionCollapsed(false);
  }, [effectiveId, hasCurationDescription, hasLevelDescription]);

  useEffect(() => {
    setIsLongDescription(activeDescription.length > 250);
  }, [activeDescription]);

  const selectDescriptionMode = useCallback((mode) => {
    setDescriptionMode(mode);
    setIsDescriptionExpanded(false);
  }, []);

  const toggleDescriptionCollapsed = useCallback((event) => {
    event.stopPropagation();
    setIsDescriptionCollapsed((prev) => {
      if (!prev) {
        setIsDescriptionExpanded(false);
      }
      return !prev;
    });
  }, []);

  const [activeCurationTooltipId, setActiveCurationTooltipId] = useState(null);
  const [curationTooltipCoords, setCurationTooltipCoords] = useState({ top: 0, left: 0 });
  const curationTooltipAnchorRefs = useRef({});
  const curationTooltipPanelRef = useRef(null);

  const closeCurationTooltip = useCallback(() => {
    setActiveCurationTooltipId(null);
  }, []);

  const handleCurationTooltipToggle = useCallback((curationId) => {
    setActiveCurationTooltipId((prev) => (prev === curationId ? null : curationId));
  }, []);

  const updateCurationTooltipPosition = useCallback((curationId) => {
    const el = curationTooltipAnchorRefs.current[curationId];
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setCurationTooltipCoords({ top: rect.bottom + 8, left: rect.left + rect.width / 2 });
  }, []);

  useLayoutEffect(() => {
    if (activeCurationTooltipId == null) return;
    updateCurationTooltipPosition(activeCurationTooltipId);
  }, [activeCurationTooltipId, updateCurationTooltipPosition]);

  // The rail is a sibling of the card, so a percentage height is cyclic and
  // stretches the card. Cap it to the card's used height when that extra
  // column does not make the card itself taller. If it would, leave the
  // buttons in one column — flipping the cap back and forth oscillates.
  useLayoutEffect(() => {
    const header = levelHeaderRef.current;
    if (!header) return undefined;
    const left = header.querySelector(':scope > .left');
    const right = header.querySelector(':scope > .right');
    if (!left || !right) return undefined;

    let frame = 0;
    let signature = '';
    const fitRail = () => {
      const mark = () => {
        signature = `${header.clientWidth}|${right.childElementCount}|${Math.round(left.getBoundingClientRect().height)}|${right.style.maxHeight}`;
      };
      const key = `${header.clientWidth}|${right.childElementCount}|${Math.round(left.getBoundingClientRect().height)}|${right.style.maxHeight}`;
      if (key === signature) return;

      if (getComputedStyle(header).flexDirection === 'column') {
        right.style.maxHeight = '';
        mark();
        return;
      }

      const cap = Number.parseFloat(right.style.maxHeight);
      const cardNow = left.getBoundingClientRect().height;
      if (Number.isFinite(cap) && Math.abs(cardNow - cap) <= 1) {
        mark();
        return;
      }

      right.style.maxHeight = 'none';
      const card = left.getBoundingClientRect().height;
      const rail = right.getBoundingClientRect().height;
      if (rail <= card + 1) {
        right.style.maxHeight = '';
        mark();
        return;
      }

      right.style.maxHeight = `${card}px`;
      const nextCard = left.getBoundingClientRect().height;
      if (Math.abs(nextCard - card) > 1) right.style.maxHeight = '';
      mark();
    };

    fitRail();
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fitRail);
    });
    observer.observe(header);
    observer.observe(left);
    observer.observe(right);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      right.style.maxHeight = '';
    };
  }, [res?.level?.id, user?.id, user?.creatorId, tufHelperLiteHealth.isAvailable]);

  useEffect(() => {
    if (activeCurationTooltipId == null) return;
    const onScrollOrResize = () => updateCurationTooltipPosition(activeCurationTooltipId);
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [activeCurationTooltipId, updateCurationTooltipPosition]);

  useEffect(() => {
    if (activeCurationTooltipId == null) return;

    const handlePointerDown = (event) => {
      const target = event.target;
      if (curationTooltipPanelRef.current?.contains(target)) return;

      const anchors = curationTooltipAnchorRefs.current;
      for (const anchorEl of Object.values(anchors)) {
        if (anchorEl?.contains(target)) return;
      }

      closeCurationTooltip();
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") closeCurationTooltip();
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown, { passive: true });
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [activeCurationTooltipId, closeCurationTooltip]);

  const activeCurationForTooltip = useMemo(() => {
    if (activeCurationTooltipId == null) return null;
    return curationsSorted.find((c) => c.id === activeCurationTooltipId) ?? null;
  }, [activeCurationTooltipId, curationsSorted]);

  useEffect(() => {
    const passes = res?.level?.passes ?? [];
    const uniqueClears = new Set(passes.map((pass) => pass.playerId));
    if (uniqueClears.size !== passes.length) {
      setClearCount(uniqueClears.size.toString());
      setHasRepeatedClears(true);
    } else {
      setClearCount(passes.length.toString());
      setHasRepeatedClears(false);
    }
  }, [res?.level?.passes]);


  // Simple CSS sanitizer - remove dangerous content
  const sanitizeCSS = useCallback((css) => {
    if (!css) return '';
    // Remove potentially dangerous CSS
    /*
    return css
      .replace(/@import/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/expression\(/gi, '') 
      .replace(/behavior:/gi, '')
      .replace(/-moz-binding/gi, '');
      */
     return css; // trust admins 
  }, []);

  // Generate custom color CSS based on curation's custom color
  const createCustomColorCSS = useCallback((curation) => {
    if (!curation?.customColor) {
      return null;
    }

    const types = getCurationTypesResolved(curation, curationTypesDict);
    if (!types.some((t) => hasBit(t.abilities, ABILITIES.CUSTOM_COLOR_THEME))) {
      return null;
    }

    const customColor = curation.customColor;
    // Convert hex to RGB for CSS variables
    const hexToRgb = (hex) => {
      const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
      return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
      } : null;
    };

    // Convert RGB to HSL for hue shifting
    const rgbToHsl = (r, g, b) => {
      r /= 255;
      g /= 255;
      b /= 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      let h, s, l = (max + min) / 2;

      if (max === min) {
        h = s = 0; // achromatic
      } else {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
          case r: h = (g - b) / d + (g < b ? 6 : 0); break;
          case g: h = (b - r) / d + 2; break;
          case b: h = (r - g) / d + 4; break;
        }
        h /= 6;
      }
      return [h * 360, s * 100, l * 100];
    };

    // Convert HSL to hex
    function hslToHex(h, s, l) {
      l /= 100;
      const a = s * Math.min(l, 1 - l) / 100;
      const f = n => {
        const k = (n + h / 30) % 12;
        const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
        return Math.round(255 * color).toString(16).padStart(2, '0');   // convert to Hex and prefix "0" if needed
      };
      return `#${f(0)}${f(8)}${f(4)}`;
    }

    const rgb = hexToRgb(customColor);
    if (!rgb) return null;

    const [h, s, l] = rgbToHsl(rgb.r, rgb.g, rgb.b);
    const hueShiftedColor = hslToHex((h + 60) % 360, s, l);

    return `
      .level-detail.curated[data-custom-color="true"] {
        --curation-primary: ${customColor};
        --curation-primary-rgb: ${rgb.r}, ${rgb.g}, ${rgb.b};
        --curation-primary-alpha: ${customColor}30;
        --curation-glow: ${customColor}80;
        --curation-type-color: ${customColor};
        --curation-type-rgb: ${rgb.r}, ${rgb.g}, ${rgb.b};
        --curation-type-alpha: ${customColor}30;
        --curation-hue-shift: ${hueShiftedColor};
        --glass-bg: rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.12);
        --glass-border: rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.3);
        --accent-color: ${customColor};
      }
    `;
  }, [curationTypesDict]);

  // Custom CSS injection system for curations
  const createCurationStyleSheet = useCallback((curation) => {
    return null; // DISABLED

    if (!curation || !curation.customCSS) {
      return null;
    }

    const types = getCurationTypesResolved(curation, curationTypesDict);
    if (types.length > 0 && !types.some((t) => hasBit(t.abilities, ABILITIES.CUSTOM_CSS))) {
      return null;
    }

    return sanitizeCSS(curation.customCSS);
  }, [sanitizeCSS, curationTypesDict]);

  // Simple setter for external CSS overrides (for preview system)
  const setExternalCssOverrideValue = useCallback((css) => {
    if (externalStyleElementRef.current) {
      externalStyleElementRef.current.remove();
      externalStyleElementRef.current = null;
    }

    if (!css || !css.trim()) {
      setExternalCssOverride(null);
      return;
    }

    // Check if the curation type has the CUSTOM_CSS ability (for preview system)
    // Note: In preview mode, we allow CSS overrides regardless of ability for testing purposes
    // This allows admins to preview CSS even if the curation type doesn't have the ability

    const style = document.createElement('style');
    style.type = 'text/css';
    style.innerHTML = sanitizeCSS(css);
    style.setAttribute('data-external-override', 'true');
    style.setAttribute('data-level-id', String(effectiveId));
    document.head.appendChild(style);
    externalStyleElementRef.current = style;
    setExternalCssOverride(css);
  }, [effectiveId, sanitizeCSS]);

  // Expose the setter function globally for the preview system
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.setCurationCssOverride = setExternalCssOverrideValue;
      window.setDisableDefaultStyling = setDisableDefaultStyling;
      
      // Cleanup function
      return () => {
        delete window.setCurationCssOverride;
        delete window.setDisableDefaultStyling;
      };
    }
  }, [setExternalCssOverrideValue]);

  useLayoutEffect(() => {
    return () => {
      fetchGenerationRef.current += 1;
      if (externalStyleElementRef.current) {
        externalStyleElementRef.current.remove();
        externalStyleElementRef.current = null;
      }
      removeInjectedCurationStyles(effectiveId);
      removeInjectedExternalStyles(effectiveId);
    };
  }, [effectiveId]);

  const handleRerateDropdownClose = () => {
    setShowRerateDropdown(false);
    // Wait for mouseup before re-enabling the arrow
    const enableArrow = () => {
      setRerateArrowEnabled(true);
      window.removeEventListener('mouseup', enableArrow);
    };
    window.addEventListener('mouseup', enableArrow);
  };

  const handleRerateDropdownToggle = () => {
    if (!rerateArrowEnabled) return;
    if (showRerateDropdown) {
      handleRerateDropdownClose();
      return;
    }
    setShowRerateDropdown(true);
    setRerateArrowEnabled(false);
  };

  const handleScoreGraphDropdownClose = () => {
    setShowScoreGraphDropdown(false);
    const enableIcon = () => {
      setScoreGraphIconEnabled(true);
      window.removeEventListener('mouseup', enableIcon);
    };
    window.addEventListener('mouseup', enableIcon);
  };

  const handleScoreGraphDropdownToggle = (e) => {
    e.stopPropagation();
    if (!scoreGraphIconEnabled) return;
    if (showScoreGraphDropdown) {
      handleScoreGraphDropdownClose();
      return;
    }
    setShowScoreGraphDropdown(true);
    setScoreGraphIconEnabled(false);
  };

  useEffect(() => {
    const modifiedSlots = createEventSystem({
      "3": 20,
      "4": 30,
      "5": 20,
      "6": 20,
      "7": 10
    });
    setSlots(parseInt(modifiedSlots() || 3));
  }, []);

  const handleAliasButtonClick = (field) => {
    setActiveAliasDropdown(current => current === field ? null : field);
  };

  const handleDropdownClose = () => {
    setActiveAliasDropdown(null);
    setShowTagsDropdown(false);
  };

  const handleTagsButtonClick = () => {
    setShowTagsDropdown(prev => !prev);
  };

  const handleCommunityTagVoteOpen = () => {
    setShowTagsDropdown(false);
    void fetchPassesForLevel();
    setShowCommunityTagVotePopup(true);
  };

  const handleAssignedTagsChange = useCallback((nextTags) => {
    setRes((prev) => {
      if (!prev?.level) return prev;
      return {
        ...prev,
        level: {
          ...prev.level,
          tags: nextTags,
        },
      };
    });
  }, []);

  useEffect(() => {
    let interval;
    if (levelTimeout > 0) {
      interval = setInterval(() => {
        setLevelTimeout(prev => {
          if (prev <= 1) {
            clearInterval(interval);
            return null;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [levelTimeout]);

  const fetchIsLiked = useCallback(async () => {
    // Skip if no user or mock data
    if (!user?.id || mockData || !effectiveId) {
      return;
    }
    
    try {
      const response = await api.get(`${routes.database.levels.root()}/${effectiveId}/isLiked`);
      setRes(prevRes => {
        if (!prevRes) return prevRes;
        return {
          ...prevRes,
          isLiked: response.data.isLiked || false,
          level: {
            ...prevRes.level,
            likes: response.data.likes !== undefined ? response.data.likes : prevRes.level?.likes
          }
        };
      });
    } catch (error) {
      console.error("Error fetching like status:", error);
      // Set to false on error
      setRes(prevRes => {
        if (!prevRes) return prevRes;
        return {
          ...prevRes,
          isLiked: false
        };
      });
    }
  }, [effectiveId, user?.id, mockData]);

  const fetchChartClearMute = useCallback(async () => {
    if (!user?.id || mockData || !effectiveId) {
      setChartClearMute({ credited: false, muted: false });
      return;
    }
    try {
      const response = await api.get(routes.notifications.chartClears(effectiveId));
      setChartClearMute({
        credited: Boolean(response.data?.credited),
        muted: Boolean(response.data?.muted),
      });
    } catch (error) {
      console.error("Error fetching chart-clear mute state:", error);
      setChartClearMute({ credited: false, muted: false });
    }
  }, [effectiveId, user?.id, mockData]);

  useEffect(() => {
    fetchChartClearMute();
  }, [fetchChartClearMute]);

  /** CDN zip metadata for download popup (downloadCount comes from level row in GET /levels/:id). */
  const fetchCdnDownloadExtras = useCallback(
    async (opts = {}) => {
      const { retryIfBothNull = false } = opts;
      if (!effectiveId || mockData) {
        return;
      }

      const maxAttempts = retryIfBothNull ? 8 : 1;
      const delayForAttempt = (i) => Math.min(2500, 350 * (i + 1));

      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        try {
          const response = await api.get(`${routes.database.levels.root()}/${effectiveId}/cdnData`);
          const rawMeta = response.data.metadata;
          const rawOpts = response.data.transformOptions;
          const metadata = rawMeta ?? null;
          const transformOptions = rawOpts ?? null;
          const bothNull = metadata === null && transformOptions === null;

          if (bothNull && retryIfBothNull && attempt < maxAttempts - 1) {
            await new Promise((r) => setTimeout(r, delayForAttempt(attempt)));
            continue;
          }

          setRes((prevRes) => {
            if (!prevRes) return prevRes;
            return {
              ...prevRes,
              metadata: rawMeta ?? prevRes.metadata ?? null,
              transformOptions: rawOpts ?? prevRes.transformOptions ?? null
            };
          });
          return;
        } catch (error) {
          console.error('Error fetching CDN download extras:', error);
          if (retryIfBothNull && attempt < maxAttempts - 1) {
            await new Promise((r) => setTimeout(r, delayForAttempt(attempt)));
            continue;
          }
          setRes((prevRes) => {
            if (!prevRes) return prevRes;
            return {
              ...prevRes,
              metadata: prevRes.metadata ?? null,
              transformOptions: prevRes.transformOptions ?? null
            };
          });
          return;
        }
      }
    },
    [effectiveId, mockData]
  );

  const fetchPassesForLevel = useCallback(async () => {
    if (!effectiveId || mockData) {
      return;
    }

    try {
      const response = await api.get(`${routes.database.passes.root()}/level/${effectiveId}`);
      const passes = Array.isArray(response.data) ? response.data : [];
      setRes(prevRes => {
        if (!prevRes?.level) return prevRes;
        return {
          ...prevRes,
          level: {
            ...prevRes.level,
            passes
          }
        };
      });
    } catch (error) {
      console.error("Error fetching passes for level:", error);
      setRes(prevRes => {
        if (!prevRes?.level) return prevRes;
        return {
          ...prevRes,
          level: {
            ...prevRes.level,
            passes: []
          }
        };
      });
    }
  }, [effectiveId, mockData]);

  const fetchInclusivePassesForLevel = useCallback(async () => {
    if (!effectiveId || mockData) {
      return;
    }

    const generation = ++inclusiveFetchGenerationRef.current;
    try {
      const response = await api.get(`${routes.database.passes.root()}/level/${effectiveId}`, {
        params: { includeHidden: 1 },
      });
      if (generation !== inclusiveFetchGenerationRef.current) {
        return;
      }
      setInclusivePasses({
        levelId: effectiveId,
        passes: Array.isArray(response.data) ? response.data : [],
      });
    } catch (error) {
      console.error("Error fetching hidden passes for level:", error);
    }
  }, [effectiveId, mockData]);

  const fetchRatingData = useCallback(async () => {
    if (!effectiveId || mockData) {
      return;
    }

    const [difficultyResult, curationResult] = await Promise.allSettled([
      api.get(routes.database.levels.ratings(effectiveId)),
      api.get(routes.database.levels.curationRatings(effectiveId)),
    ]);

    setRes(prevRes => {
      if (!prevRes || String(prevRes.level?.id) !== String(effectiveId)) return prevRes;
      return {
        ...prevRes,
        ratings: difficultyResult.status === 'fulfilled'
          ? (difficultyResult.value.data ?? null)
          : prevRes.ratings,
        curationRatings: curationResult.status === 'fulfilled'
          ? (curationResult.value.data ?? null)
          : prevRes.curationRatings,
      };
    });

    if (difficultyResult.status === 'rejected') {
      console.error("Error fetching rating data:", difficultyResult.reason);
    }
    if (curationResult.status === 'rejected') {
      console.error("Error fetching curation rating data:", curationResult.reason);
    }
  }, [effectiveId, mockData]);

  const fetchLevelData = useCallback(async (isRefresh = false) => {
    const generation = ++fetchGenerationRef.current;
    const isStale = () => generation !== fetchGenerationRef.current;

    // Use mock data if provided - completely override everything
    if (mockData) {
      setRes(mockData);
      setNotFound(false);
      setInfoLoading(false);
      return;
    }
    
    if (isRefresh) {
      setIsRefreshingLeaderboard(true);
    }
    
    try {
      const levelData = await api.get(`${routes.database.levels.root()}/${effectiveId}`);
      if (isStale()) return;

      if (levelData.data.timeout) {
        setLevelTimeout(levelData.data.timeout);
      }

      const nextLevel = levelData.data?.level;
      setRes(prevRes => ({
        ...prevRes,
        ...levelData.data,
        level: {
          ...nextLevel,
          // Keep previous passes until fetchPassesForLevel overwrites (avoids empty leaderboard flash).
          // Never reuse another level's passes if this instance was not remounted.
          passes: String(prevRes?.level?.id) === String(nextLevel?.id)
            ? prevRes?.level?.passes
            : nextLevel?.passes,
        },
        isLiked: String(prevRes?.level?.id) === String(nextLevel?.id)
          ? (prevRes?.isLiked ?? false)
          : false,
      }));
      setNotFound(false);
      
      if (isRefresh) {
        toast.success(t('levelDetail.leaderboard.refreshed'));
      }
      
      // Assemble extra bits from separate endpoints: passes, CDN download extras, like status
      const levelFromApi = levelData.data?.level;
      const retryCdnExtras = !!(levelFromApi?.dlLink && isCdnUrl(levelFromApi.dlLink));
      if (isStale()) return;
      await Promise.all([
        fetchPassesForLevel(),
        leaderboardShowHidden === "on" && isSuperAdmin
          ? fetchInclusivePassesForLevel()
          : Promise.resolve(),
        fetchCdnDownloadExtras({ retryIfBothNull: retryCdnExtras }),
        fetchIsLiked(),
        fetchRatingData()
      ]);
    } catch (error) {
      if (isStale()) return;
      console.error("Error fetching level data:", error);
      if (error.response?.status === 404 || error.response?.status === 403) {
        setNotFound(true);
      }
      if (isRefresh) {
        toast.error(t('levelDetail.errors.refreshFailed'));
      }
    } finally {
      if (isStale()) return;
      setInfoLoading(false);
      setIsRefreshingLeaderboard(false);
    }
  }, [effectiveId, mockData, t, fetchIsLiked, fetchCdnDownloadExtras, fetchPassesForLevel, fetchInclusivePassesForLevel, fetchRatingData, leaderboardShowHidden, isSuperAdmin]);

  useEffect(() => {
    cdnZipIdentityRef.current = null;
  }, [effectiveId]);

  useEffect(() => {
    if (!effectiveId || mockData || !res?.level) {
      return;
    }
    if (String(res.level.id) !== String(effectiveId)) {
      return;
    }
    const dl = res.level.dlLink;
    if (!dl || dl === 'removed' || !isCdnUrl(dl)) {
      return;
    }
    const key = `${res.level.fileId ?? ''}|${dl}`;
    const prev = cdnZipIdentityRef.current;
    if (prev === key) {
      return;
    }
    cdnZipIdentityRef.current = key;
    if (prev !== null) {
      setRes((p) => (p ? { ...p, metadata: undefined, transformOptions: undefined } : p));
      void fetchCdnDownloadExtras({ retryIfBothNull: true });
    }
  }, [effectiveId, mockData, res?.level?.id, res?.level?.dlLink, res?.level?.fileId, fetchCdnDownloadExtras]);

  useEffect(() => {
    inclusiveFetchGenerationRef.current += 1;
    setInclusivePasses(null);
    setLeaderboardSearch("");
    setLeaderboardShowHidden("off");
    fetchLevelData();
  }, [effectiveId, mockData]); // Don't include fetchLevelData to avoid infinite loop

  useEffect(() => {
    if (mockData || !isSuperAdmin || leaderboardShowHidden !== "on" || !effectiveId) {
      return;
    }
    if (inclusiveSource != null) {
      return;
    }
    void fetchInclusivePassesForLevel();
  }, [mockData, isSuperAdmin, leaderboardShowHidden, effectiveId, inclusiveSource, fetchInclusivePassesForLevel]);

  useEffect(() => {
    if (!effectiveId || mockData) {
      setPublicPackAppearances([]);
      return undefined;
    }

    let cancelled = false;

    api
      .get(routes.database.levels.packs.root(), {
        params: {
          limit: 100,
          offset: 0,
          query: `levelId:${effectiveId},viewMode:${LevelPackViewModes.PUBLIC}`,
          sort: 'RECENT',
          order: 'DESC',
        },
      })
      .then((response) => {
        if (cancelled) return;
        const packs = (response.data.packs || []).filter(
          (pack) => !pack.viewMode || pack.viewMode === LevelPackViewModes.PUBLIC,
        );
        setPublicPackAppearances(packs);
      })
      .catch(() => {
        if (!cancelled) setPublicPackAppearances([]);
      });

    return () => {
      cancelled = true;
    };
  }, [effectiveId, mockData]);

  useEffect(() => {
    if (!effectiveId || mockData) {
      setPublicTournamentAppearances([]);
      return undefined;
    }

    let cancelled = false;

    api
      .get(routes.database.levels.tournamentAppearances(effectiveId))
      .then((response) => {
        if (cancelled) return;
        const appearances = Array.isArray(response.data?.appearances)
          ? response.data.appearances
          : [];
        setPublicTournamentAppearances(appearances);
      })
      .catch(() => {
        if (!cancelled) setPublicTournamentAppearances([]);
      });

    return () => {
      cancelled = true;
    };
  }, [effectiveId, mockData]);

  useEffect(() => {
    if (!effectiveId || mockData) {
      applyLinkedLevelsResponse(null);
      return undefined;
    }

    let cancelled = false;

    api
      .get(routes.database.levels.links(effectiveId))
      .then((response) => {
        if (cancelled) return;
        applyLinkedLevelsResponse(response.data);
      })
      .catch(() => {
        if (!cancelled) applyLinkedLevelsResponse(null);
      });

    return () => {
      cancelled = true;
    };
  }, [effectiveId, mockData, applyLinkedLevelsResponse]);

  useEffect(() => {
    if (!effectiveId || mockData) {
      setReferenceDiffNames([]);
      return undefined;
    }

    let cancelled = false;

    api
      .get(routes.database.referencesByLevel(effectiveId))
      .then((response) => {
        if (cancelled) return;
        const rows = Array.isArray(response.data) ? response.data : [];
        const names = rows
          .filter((row) => row?.difficultyReference?.type === 'PGU')
          .map((row) => ({
            name: typeof row?.difficultyReference?.name === 'string'
              ? row.difficultyReference.name.trim()
              : '',
            sortOrder: Number.isFinite(row?.difficultyReference?.sortOrder)
              ? row.difficultyReference.sortOrder
              : Number.MAX_SAFE_INTEGER,
          }))
          .filter((row) => row.name)
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
          .map((row) => row.name);
        setReferenceDiffNames(names);
      })
      .catch(() => {
        if (!cancelled) setReferenceDiffNames([]);
      });

    return () => {
      cancelled = true;
    };
  }, [effectiveId, mockData]);

  useEffect(() => {
    setActiveVideoIndex(0);
  }, [effectiveId, res?.level?.videoLink]);

  // Apply curation styles when level data changes.
  // useLayoutEffect so injected CSS is removed before the next paint (same-route
  // /levels/:id navigations used to keep the previous stylesheet visible).
  useLayoutEffect(() => {
    const injected = [];

    const inject = (cssText, attr, value) => {
      const style = document.createElement('style');
      style.type = 'text/css';
      style.innerHTML = cssText;
      style.setAttribute(attr, value);
      document.head.appendChild(style);
      injected.push(style);
    };

    if (disableDefaultStyling || externalCssOverride || !themeCurationHydrated) {
      removeInjectedCurationStyles(effectiveId);
      setCurationStyles(null);
    } else {
      const curation = themeCurationHydrated;
      const customColorCSS = createCustomColorCSS(curation);
      if (customColorCSS) {
        inject(customColorCSS, 'data-custom-color-styles', `level-${effectiveId}`);
      }

      const styleSheet = createCurationStyleSheet(curation);
      if (styleSheet) {
        inject(styleSheet, 'data-curation-styles', `level-${effectiveId}`);
      }

      setCurationStyles(curation);
    }

    return () => {
      injected.forEach((el) => el.remove());
      removeInjectedCurationStyles(effectiveId);
    };
  }, [
    themeCurationHydrated,
    createCurationStyleSheet,
    createCustomColorCSS,
    effectiveId,
    externalCssOverride,
    disableDefaultStyling,
  ]);

  function handleSort(sort) {
    if (leaderboardSort === sort) {
      // Same sort clicked, toggle direction
      setSortDirection(prev => prev === "desc" ? "asc" : "desc");
    } else {
      // Different sort clicked, use default descending for new sort
      setLeaderboardSort(sort);
      setSortDirection("desc");
    }
  }

  const sortLeaderboard = useCallback(() => {
    const sourcePasses = isSuperAdmin && leaderboardShowHidden === "on" && inclusiveSource != null
      ? inclusiveSource
      : res?.level?.passes;
    if (!sourcePasses) return [];
    const allPasses = [...sourcePasses];
    const passes = leaderboardDedupe === "on"
      ? dedupePassesByPlayer(allPasses, leaderboardSort, sortDirection)
      : allPasses;
    const isDescending = sortDirection === "desc";
    
    let sortedPasses = [];
    
    switch (leaderboardSort) {
      case 'TIME':
        sortedPasses = passes.sort((a, b) => {
          const dateA = a.vidUploadTime ? new Date(a.vidUploadTime) : new Date(0);
          const dateB = b.vidUploadTime ? new Date(b.vidUploadTime) : new Date(0);
          const result = dateA - dateB;
          return isDescending ? result : -result;
        });
        break;
      case 'ACC':
        sortedPasses = passes.sort((a, b) => {
          const result = (b.judgements?.accuracy || 0) - (a.judgements?.accuracy || 0);
          return isDescending ? result : -result;
        });
        break;
      case 'SPEED':
        sortedPasses = passes.sort((a, b) => {
          const result = (b.speed || 0) - (a.speed || 0);
          return isDescending ? result : -result;
        });
        break;
      case 'SCR':
      default:
        sortedPasses = passes.sort((a, b) => {
          const result = (b.scoreV2 || 0) - (a.scoreV2 || 0);
          return isDescending ? result : -result;
        });
        break;
    }
    return sortedPasses;
  }, [res?.level?.passes, inclusiveSource, isSuperAdmin, leaderboardShowHidden, leaderboardSort, sortDirection, leaderboardDedupe]);

  useEffect(() => {
    const sourcePasses = isSuperAdmin && leaderboardShowHidden === "on" && inclusiveSource != null
      ? inclusiveSource
      : res?.level?.passes;
    if (!sourcePasses) {
      setSortedLeaderboard([]);
      return;
    }

    const sorted = sortLeaderboard();
    setSortedLeaderboard(sorted.map((pass, index) => ({
      ...pass,
      _sortOrder: index + 1,
    })));
  }, [res?.level?.passes, inclusiveSource, isSuperAdmin, leaderboardShowHidden, leaderboardSort, sortDirection, leaderboardDedupe, sortLeaderboard]);

  const displayedLeaderboard = useMemo(() => {
    const sorted = [...sortedLeaderboard].sort((a, b) => (a._sortOrder || 999) - (b._sortOrder || 999));
    if (!leaderboardSearch.trim()) {
      return sorted;
    }
    return sorted.filter((pass) => passMatchesPlayerSearch(pass, leaderboardSearch));
  }, [sortedLeaderboard, leaderboardSearch]);

  const highScores = useMemo(
    () => getHighScores(res?.level?.passes),
    [res?.level?.passes],
  );

  const totalPassCount = res?.level?.passes?.length ?? 0;

  function changeDialogState(){
    setOpenDialog(!openDialog)
  }

  const renderTitleWithAliases = (field) => {
    const level = res?.level;
    const aliases = level?.aliases?.filter(a => a.field === field) || [];
    const isOpen = activeAliasDropdown === field;
    
    // Check for normalized data
    const isSong = field === 'song';
    const isArtist = field === 'artist';
    const hasPopup = isSong ? hasSongPopup : hasArtistPopup;
      
    // Song title: always use level-title-text for consistent external styling
    if (isSong) {
      const songName = getSongDisplayName(level);
      const isClickable = hasSongPopup;
      return (
        <>
          <span
            className={`level-title-text${isClickable ? ' level-title-clickable' : ''}`}
            onClick={isClickable ? () => setShowSongPopup(true) : undefined}
            title={isClickable ? t('levelDetail.song.clickToViewDetails') : undefined}
          >
            {songName}
          </span>
          {aliases.length > 0 && (
            <>
              <span 
                className={`tag-list-arrow ${isOpen ? 'open' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onClick={() => handleAliasButtonClick(field)}
              >
                ▼
              </span>
              <AliasesDropdown 
                aliases={aliases}
                show={isOpen}
                onClose={handleDropdownClose}
              />
            </>
          )}
        </>
      );
    }
      
    // Artist: use normalized list or plain text
    const displayName = hasPopup ? (
      <div className="level-artist-list-wrapper">
        {level.songObject?.artists.slice(0, 4).map((artist, index) => (
          <div className="level-artist-name-wrapper" key={artist.id}>
            <span 
              className="level-artist-name"
              onClick={() => handleArtistClick(artist)}
            >
              {artist.name}
            </span>
            <ArtistGenAiChip artist={artist} />
            {index < level.songObject?.artists.length - 1 && 
              <span className="level-artist-separator"> & </span>}
          </div>
        ))}
        {level.songObject?.artists.length > 4 && (
          <span
            className="level-artist-more"
            role="button"
            tabIndex={0}
            onClick={() => setOpenDialog(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setOpenDialog(true);
              }
            }}
          >
            {t('levelDetail.artists.more', { count: level.songObject?.artists.length - 4 })}
          </span>
        )}
      </div>
    ) : (
      <span className="level-artist-text">{getArtistDisplayName(level)}</span>
    );
    
    const handleClick = (e) => {
      if (hasPopup) {
        e.stopPropagation();
        setShowArtistPopup(true);
      }
    };

    return (
      <>
        {hasPopup ? (
          <span 
            className="level-title-clickable-wrapper"
            onClick={handleClick}
            title="Click to view artist details"
          >
            {displayName}
          </span>
        ) : (
          displayName
        )}
        {aliases.length > 0 && !level.songObject?.artists && (
          <>
            <span 
              className={`tag-list-arrow ${isOpen ? 'open' : ''}`}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={() => handleAliasButtonClick(field)}
            >
              ▼
            </span>
            <AliasesDropdown 
              aliases={aliases}
              show={isOpen}
              onClose={handleDropdownClose}
            />
          </>
        )}
      </>
    );
  };

  const handleDifficultySelect = async (difficulty) => {
    setSelectedDifficulty(difficulty);
    setShowWheel(false);

    // Check if difficulty name is "-2"
    if (difficulty.name === "-2") {
      setShowMinus2Reason(true);
      return;
    }

    // Check if difficulty name is "Gimmick"
    if (difficulty.name === "Gimmick") {
      setShowGimmickReason(true);
      return;
    }

    // If difficulty has base score of 0 or any other case, show the slot machine
    if (difficulty.baseScore === 0) {
      setShowSlotMachine(true);
    }
    else {
      handleSubmitConfig(null, null, difficulty);
    }
  };

  const handleMinus2ReasonSelect = (reason) => {
    setShowMinus2Reason(false);
    handleSubmitConfig(0, reason);
  };

  const handleGimmickReasonSelect = (reason) => {
    setShowGimmickReason(false);
    setShowSlotMachine(true);
  };

  const handleBaseScoreComplete = (score) => {
    setShowSlotMachine(false);
    handleSubmitConfig(score);
  };

  const handleSubmitConfig = async (baseScore, publicComments = null, difficulty = null) => {
    if (!difficulty) difficulty = selectedDifficulty;
    
    try {
      const requestData = {
        diffId: difficulty.id,
        baseScore: baseScore
      };

      // Add publicComment if minus2 reason or gimmick reason is selected
      if (publicComments) {
        requestData.publicComments = publicComments;
      }

      const response = await api.put(`${routes.database.levels.root()}/${effectiveId}/timeout`, requestData);
      
      if (response.data.timeout) {
        setLevelTimeout(response.data.timeout);
      }

      if (response.data.level) {
        const levelPatch = { ...response.data.level };
        delete levelPatch.difficulty;
        setRes(prevRes => ({
          ...prevRes,
          level: {
            ...prevRes.level,
            ...levelPatch,
            baseScore: response.data.level.baseScore,
            publicComments: response.data.level.publicComments,
            passes: prevRes?.level?.passes
          }
        }));
      }

      toast.success('Level updated successfully!');
    } catch (error) {
      console.error('Failed to update level:', error);
      toast.error('Failed to update level');
    }
  };

  const handleChartClearMuteToggle = async () => {
    if (!user || !chartClearMute.credited || isTogglingChartClearMute || !effectiveId) {
      return;
    }
    const nextMuted = !chartClearMute.muted;
    setIsTogglingChartClearMute(true);
    setChartClearMute((prev) => ({ ...prev, muted: nextMuted }));
    try {
      const response = await api.put(routes.notifications.chartClears(effectiveId), {
        muted: nextMuted,
      });
      setChartClearMute({
        credited: Boolean(response.data?.credited),
        muted: Boolean(response.data?.muted),
      });
    } catch (error) {
      console.error("Error updating chart-clear mute:", error);
      setChartClearMute((prev) => ({ ...prev, muted: !nextMuted }));
    } finally {
      setIsTogglingChartClearMute(false);
    }
  };

  const handleLikeRequest = async (action) => {
    const { data } = await api.put(routes.database.levels.like(effectiveId), { action });
    if (!data?.success) throw new Error('like failed');
    return { likes: data.likes };
  };

  const handleLikeChange = ({ liked: nextLiked, count: nextCount }) => {
    setRes((prevRes) => {
      if (!prevRes) return prevRes;
      return {
        ...prevRes,
        isLiked: nextLiked,
        level: {
          ...prevRes.level,
          likes: nextCount,
        },
      };
    });
  };

  // Find the download button click handler and replace it with:
  const handleDownloadClick = (e) => {
    e.preventDefault();
    if (isCdnUrl(res.level.dlLink)) {
        setShowDownloadPopup(true);
    } else {
        void navigateExternal(res.level.dlLink);
    }
  };

  const handleTufHelperLiteClick = async (e) => {
    e.stopPropagation();

    const level = res?.level;
    const dlLink = level?.dlLink;

    if (!tufHelperLiteHealth.isAvailable || !dlLink?.match(/http[s]?:\/\//) || tufHelperLiteDownload.state === 'downloading') {
      return;
    }

    try {
      if (level?.id != null) {
        await openTufHelperLiteLevelById(level.id);
      } else {
        await openTufHelperLiteLevelByUrl(dlLink);
      }
    } catch (error) {
      toast.error(error?.message || "Open ADOFAI and reconnect to try again.");
    }
  };

  if (notFound) {
    return (
      <div className="level-detail">
        
        <div className="wrapper-level">
          <StatusBanner dismissible tone="dangerGradient" placement="content" icon={<LevelBannerWarningIcon />}>
            {t('levelDetail.banners.notFound')}
          </StatusBanner>
        </div>
      </div>
    );
  }

  if (res == null)
    return (
      <div className="level-detail-loading-container">
        <div className="loader loader-relative" />
      </div>
    );

  if (difficulties.length === 0) {
    return (
      <div className="level-detail-loading-container">
        <div className="loader loader-relative" />
        <p
          style={{
            fontSize: '1.5rem',
            fontWeight: 'bold',
            justifyContent: 'center',
            textAlign: 'center',
            marginTop: '1rem',
          }}
        >
          {t('level.loading.difficulties')}
        </p>
      </div>
    );
  }

  const difficulty = difficultyDict[res.level.diffId];
  const settledViewKind = settledRatingKind === 'curation' && res.curationRatings
    ? 'curation'
    : res.ratings
      ? 'difficulty'
      : 'curation';
  const settledRatingRecord = settledViewKind === 'curation' ? res.curationRatings : res.ratings;
  const openSettledRating = () => {
    setSettledRatingKind(res.ratings ? 'difficulty' : 'curation');
    setShowRatingPopup(true);
  };
  
  const tags = sortTagsByGroupThenSortOrder(
    (res.level.tags || []).map((tag) => {
      const catalog = tagsDict?.[tag.id];
      if (!catalog) {
        return {
          ...tag,
          icon: selectIconSize(tag.icon, ICON_SIZE.SMALL),
        };
      }
      return {
        ...catalog,
        ...tag,
        icon: catalog.icon || selectIconSize(tag.icon, ICON_SIZE.SMALL),
        description: tag.description || catalog.description || '',
        sortOrder: catalog.sortOrder ?? tag.sortOrder,
        groupSortOrder: catalog.groupSortOrder ?? tag.groupSortOrder,
        group: catalog.group ?? tag.group,
      };
    }),
  );

  const rerateHistoryAnchorNode = res?.rerateHistory?.length > 0 ? (
    <div ref={rerateHistoryAnchorRef} className="rerate-history-dropdown-anchor">
      <span
        className={`rerate-arrow ${showRerateDropdown ? 'open' : ''}`}
        onClick={handleRerateDropdownToggle}
        title={t('levelDetail.rerateHistory.header', { defaultValue: 'Show rerate history' })}
        data-disabled={!rerateArrowEnabled}
      >
        <HistoryListIcon className="rerate-history-icon" size={"24px"} />
        <span className="rerate-arrow-icon">&#9660;</span>
      </span>
      <RerateHistoryDropdown
        rerateHistory={res?.rerateHistory}
        show={showRerateDropdown}
        onClose={handleRerateDropdownClose}
        difficultyDict={difficultyDict}
        containerRef={rerateHistoryAnchorRef}
        boundaryRef={wrapperLevelRef}
      />
    </div>
  ) : null;

  return (
    <div>
      {levelMeta ? <MetaTags {...levelMeta} /> : null}
      {res.level.fileId && !res.level.isDeleted && !res.level.isHidden && !showRatingPopup && (
        <WebAdofaiViewerButton levelId={effectiveId} />
      )}
      <div 
        className={`level-detail ${(res?.level?.curation && !externalCssOverride) || externalCssOverride ? 'curated' : ''}`}
        data-custom-styles={(externalCssOverride || curationStyles) ? "true" : undefined}
        data-custom-color={
          (() => {
            const cur = themeCurationHydrated;
            if (!cur?.customColor) return undefined;
            const types = getCurationTypesResolved(cur, curationTypesDict);
            return types.some((t) => hasBit(t.abilities, ABILITIES.CUSTOM_COLOR_THEME))
              ? "true"
              : undefined;
          })()
        }
        style={{
          '--header-bg-image': primaryThumb ? `url("${primaryThumb}")` : 'none'
        }}
      >
        

        <div className="wrapper-level" ref={wrapperLevelRef}>
        {res?.level?.isDeleted ? (
          <StatusBanner dismissible tone="dangerGradient" placement="content" icon={<LevelBannerWarningIcon />}>
            {t('levelDetail.banners.deleted')}
          </StatusBanner>
        ) : res?.level?.isHidden ? (
          <StatusBanner dismissible tone="neutral" placement="content" icon={<LevelBannerWarningIcon />}>
            {t('levelDetail.banners.hidden')}
          </StatusBanner>
        ) : null}
        <LevelCensorReasons
          levelId={res.level.id}
          censored={/^censored$/i.test(difficulty?.name || '')}
        />
      
          <div className="header" ref={levelHeaderRef}>
            <div className={`left${showHeaderCornerCluster ? ' has-level-links' : ''}`}>
              <div className="header-body">

              <div className="level-detail-header-mobile-bar">
                <div className="level-id mobile">ID #{effectiveId}</div>
                {(res?.level?.curationSchedules?.length > 0 || res?.level?.toCuration || res?.level?.toRate || publicPackAppearances.length > 0 || publicTournamentAppearances.length > 0) && (
                  <div className="level-detail-header-corner-icons">
                    {res?.level?.curationSchedules?.length > 0 && (
                      <div ref={weeklyHeaderCornerSlotRef} className="header-corner-icon-slot">
                        <div
                          className="header-corner-icon"
                          role="button"
                          tabIndex={0}
                          aria-expanded={showWeeklyAppearanceDropdown}
                          aria-haspopup="dialog"
                          aria-label={t('levelDetail.weeklyAppearance.header')}
                          title={t('levelDetail.weeklyAppearance.header')}
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowWeeklyAppearanceDropdown((open) => !open);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setShowWeeklyAppearanceDropdown((open) => !open);
                            }
                          }}
                        >
                          <CalendarIcon
                            size={"20px"}
                            color="#fff"
                            className="weekly-appearance-icon-icon"
                          />
                        </div>
                        <WeeklyAppearanceDropdown
                          schedules={res?.level?.curationSchedules}
                          show={showWeeklyAppearanceDropdown}
                          onClose={closeWeeklyAppearanceDropdown}
                          containerRef={weeklyHeaderCornerSlotRef}
                        />
                      </div>
                    )}
                    {publicPackAppearances.length > 0 && (
                      <div ref={packHeaderCornerSlotRef} className="header-corner-icon-slot">
                        <div
                          className="header-corner-icon"
                          role="button"
                          tabIndex={0}
                          aria-expanded={showPackAppearanceDropdown}
                          aria-haspopup="dialog"
                          aria-label={t('levelDetail.packAppearance.header')}
                          title={t('levelDetail.packAppearance.header')}
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowPackAppearanceDropdown((open) => !open);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setShowPackAppearanceDropdown((open) => !open);
                            }
                          }}
                        >
                          <PackIcon color="#fff" size="20px" className="pack-appearance-icon-icon" />
                        </div>
                        <PackAppearanceDropdown
                          packs={publicPackAppearances}
                          show={showPackAppearanceDropdown}
                          onClose={closePackAppearanceDropdown}
                          containerRef={packHeaderCornerSlotRef}
                        />
                      </div>
                    )}
                    {publicTournamentAppearances.length > 0 && (
                      <div ref={tournamentHeaderCornerSlotRef} className="header-corner-icon-slot">
                        <div
                          className="header-corner-icon"
                          role="button"
                          tabIndex={0}
                          aria-expanded={showTournamentAppearanceDropdown}
                          aria-haspopup="dialog"
                          aria-label={t('levelDetail.tournamentAppearance.header')}
                          title={t('levelDetail.tournamentAppearance.header')}
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowTournamentAppearanceDropdown((open) => !open);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setShowTournamentAppearanceDropdown((open) => !open);
                            }
                          }}
                        >
                          <TournamentAppearanceIcon
                            color="#fff"
                            size="20px"
                            className="tournament-appearance-icon-icon"
                          />
                        </div>
                        <TournamentAppearanceDropdown
                          appearances={publicTournamentAppearances}
                          show={showTournamentAppearanceDropdown}
                          onClose={closeTournamentAppearanceDropdown}
                          containerRef={tournamentHeaderCornerSlotRef}
                        />
                      </div>
                    )}
                    {res?.level?.toCuration && (
                      <div ref={toCurationHeaderCornerSlotRef} className="header-corner-icon-slot">
                        <div
                          className="header-corner-icon"
                          role="button"
                          tabIndex={0}
                          aria-expanded={showToCurationPendingDropdown}
                          aria-haspopup="dialog"
                          aria-label={t('levelDetail.toCurationPending.header')}
                          title={t('levelDetail.toCurationPending.header')}
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowToCurationPendingDropdown((open) => !open);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setShowToCurationPendingDropdown((open) => !open);
                            }
                          }}
                        >
                          <SparkleIcon color="#fff" size={"20px"} />
                        </div>
                        <PendingQueueDropdown
                          kind="curation"
                          level={res.level}
                          show={showToCurationPendingDropdown}
                          onClose={closeToCurationPendingDropdown}
                          containerRef={toCurationHeaderCornerSlotRef}
                        />
                      </div>
                    )}
                    {res?.level?.toRate && (
                      <div ref={toRateHeaderCornerSlotRef} className="header-corner-icon-slot">
                        <div
                          className="header-corner-icon"
                          role="button"
                          tabIndex={0}
                          aria-expanded={showToRatePendingDropdown}
                          aria-haspopup="dialog"
                          aria-label={t('levelDetail.toRatePending.header')}
                          title={t('levelDetail.toRatePending.header')}
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowToRatePendingDropdown((open) => !open);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setShowToRatePendingDropdown((open) => !open);
                            }
                          }}
                        >
                          <ShuffleIcon color="#fff" size={"20px"} />
                        </div>
                        <PendingQueueDropdown
                          kind="rerate"
                          level={res.level}
                          show={showToRatePendingDropdown}
                          onClose={closeToRatePendingDropdown}
                          containerRef={toRateHeaderCornerSlotRef}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="difficulty-curation-row">
              <div className="diff rerate-history-container">
                {difficulty?.icon && res.level?.tilecount ? (
                  <div ref={scoreGraphAnchorRef} className="scorev2-graph-dropdown-anchor">
                    {rerateHistoryAnchorNode}
                    <button
                      type="button"
                      className={`difficulty-icon-trigger ${showScoreGraphDropdown ? 'open' : ''}`}
                      aria-expanded={showScoreGraphDropdown}
                      aria-haspopup="dialog"
                      title={t('levelDetail.scoreGraph.open', { defaultValue: 'Show score vs accuracy chart' })}
                      onClick={handleScoreGraphDropdownToggle}
                    >
                      <img
                        src={selectIconSize(difficulty.icon, ICON_SIZE.MEDIUM)}
                        alt={difficulty.name || 'Difficulty icon'}
                        className="difficulty-icon"
                      />
                    </button>
                    <ScoreV2GraphDropdown
                      show={showScoreGraphDropdown}
                      onClose={handleScoreGraphDropdownClose}
                      containerRef={scoreGraphAnchorRef}
                      tilecount={res.level.tilecount}
                      levelData={{
                        id: res.level.id,
                        baseScore: res.level.baseScore,
                        ppBaseScore: res.level.ppBaseScore,
                        diffId: res.level.diffId,
                        difficulty,
                        xaccCurveMeta: res.level.xaccCurveMeta ?? null,
                      }}
                      difficultyDict={difficultyDict}
                    />
                  </div>
                ) : difficulty?.icon ? (
                  <div className="scorev2-graph-dropdown-anchor">
                    {rerateHistoryAnchorNode}
                    <img
                      src={selectIconSize(difficulty.icon, ICON_SIZE.MEDIUM)}
                      alt={difficulty.name || 'Difficulty icon'}
                      className="difficulty-icon"
                    />
                  </div>
                ) : null}
                {/* Removed by request
                res.ratings?.averageDifficultyId &&
                 difficultyDict[res.ratings?.averageDifficultyId]?.icon &&
                 difficultyDict[res.ratings?.averageDifficultyId]?.type == "PGU" &&
                 difficulty?.name?.includes("Q") ? (
                  <img
                    className="rating-icon"
                    src={difficultyDict[res.ratings?.averageDifficultyId]?.icon}
                    alt="Rating icon"
                  />
                ) : null*/}
                <div className="pp-display">
                  {formatBaseScore(res.level.baseScore || difficulty?.baseScore || 0)}PP
                </div>
                <div className="level-id">ID #{effectiveId}</div>
              </div>
              </div>
              <div className="title-container">
                <div className="level-title">
                  {renderTitleWithAliases('song')}
                </div>
                <div className="level-info">
                  <div className="level-creator">
                    {renderCreatorHeaderDisplay(res.level)}
                  </div>
                  <div className="level-separator">-</div>
                  <div className="level-artist">
                  {renderTitleWithAliases('artist')}
                  </div>
                </div>
                {(res.level?.tilecount || res.level?.bpm) && (
                  <div className="metadata-container">  
                  {!!res.level?.levelLengthInMs && (
                    <div className="metadata-item">
                      <TimeIcon size={22} />
                      <span className="metadata-value">{formatDuration(res.level.levelLengthInMs)}</span>
                    </div>
                  )}
                  {!!res.level?.tilecount && (() => {
                    const autoTilecountTooltip = formatAutoTilecountTooltip(
                      res.level.tilecount,
                      res.level.autoTileCount,
                      res.level.midspinCount,
                    );
                    const tilecountTooltipId = `tilecount-auto-tooltip-${res.level.id}`;
                    return (
                      <div
                        className="metadata-item"
                        {...(autoTilecountTooltip
                          ? {
                              'data-tooltip-id': tilecountTooltipId,
                              'data-tooltip-content': autoTilecountTooltip,
                            }
                          : {})}
                      >
                        <ChartIcon size={22} />
                        <span className="metadata-value">{res.level.tilecount}</span>
                        {autoTilecountTooltip && (
                          <LevelDetailTooltip style={{ fontSize: '0.85rem' }} id={tilecountTooltipId} place="bottom" />
                        )}
                      </div>
                    );
                  })()}
                  {!!res.level?.bpm && (() => {
                    const bpmLadder = getBpmDoubleMultiples(res.level.bpm);
                    const bpmTooltipId = `level-detail-bpm-${res.level.id}`;
                    const showBpmTooltip = bpmLadder.values.length > 1;
                    return (
                      <div
                        className="metadata-item"
                        {...(showBpmTooltip ? { 'data-tooltip-id': bpmTooltipId } : {})}
                      >
                        {/* <span className="metadata-icon">ICON</span> */}
                        {/* <span className="metadata-label">Start BPM</span> */}
                        <MetronomeIcon size={22} />
                        <span className="metadata-value">{res.level.bpm}</span>
                        {showBpmTooltip && (
                          <LevelDetailTooltip
                            id={bpmTooltipId}
                            place="bottom"
                            className="level-detail-bpm-tooltip"
                          >
                            <span className="level-detail-bpm-tooltip__list">
                              {bpmLadder.values.map((value, index) => {
                                const distance = Math.min(Math.abs(index - bpmLadder.sourceIndex), 3);
                                return (
                                  <span
                                    key={index}
                                    className="level-detail-bpm-tooltip__value"
                                    data-distance={distance}
                                  >
                                    {index === bpmLadder.sourceIndex ? res.level.bpm : formatBpmMultiple(value)}
                                  </span>
                                );
                              })}
                            </span>
                          </LevelDetailTooltip>
                        )}
                      </div>
                    );
                  })()}
                  </div>
                )}
                
                {/* Tags display */}
                {(tags.length > 0 || (hasCommunityCatalog && !mockData && !res?.level?.isDeleted)) && (
                  <div
                    ref={tagsAnchorRef}
                    className="level-tags-container"
                    data-open={showTagsDropdown}
                  >
                    <span 
                      className={`tag-list-arrow ${showTagsDropdown ? 'open' : ''}`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      onClick={handleTagsButtonClick}
                    >
                      ▼
                    </span>
                    {tags.length > 0 && (
                    <div className="tags-icons-row">
                      {tags.map((tag, index) => (
                        <PpBasescoreEditTooltip
                          key={tag.id}
                          tag={tag}
                          level={res.level}
                          difficultyDict={difficultyDict}
                        >
                          <div
                            className="tag-icon-preview"
                            style={{
                              '--tag-bg-color': `${tag.color}50`,
                              '--tag-border-color': tag.color,
                              '--tag-text-color': tag.color,
                              '--tag-index': index
                            }}
                            data-letter-only={!tag.icon}
                            title={communityTagHoverTitle(tag)}
                          >
                            <TagConfidenceBar score={tag.score} show={Boolean(tag.isCommunity)}>
                              {tag.icon ? (
                                <img 
                                  src={selectIconSize(tag.icon, ICON_SIZE.SMALL)} 
                                  alt={tag.name}
                                />
                              ) : (
                                <span className="tag-letter">{tag.name.charAt(0).toUpperCase()}</span>
                              )}
                            </TagConfidenceBar>
                          </div>
                        </PpBasescoreEditTooltip>
                      ))}
                    </div>
                    )}
                    <TagsDropdown 
                      tags={tags}
                      show={showTagsDropdown}
                      onClose={handleDropdownClose}
                      anchorRef={tagsAnchorRef}
                      level={res.level}
                      difficultyDict={difficultyDict}
                      onVoteClick={
                        hasCommunityCatalog && !mockData && !res?.level?.isDeleted
                          ? handleCommunityTagVoteOpen
                          : undefined
                      }
                    />
                  </div>
                )}
              </div>

              {curationsSorted.length > 0 && (
                <div className="level-detail__curation-panel">
                  <div className="level-detail__curation-icons-row">
                    {curationsSorted.map((curation) => {
                      const typesSorted = getCurationTypesResolved(curation, curationTypesDict);
                      const typeLabel =
                        typesSorted.map((t) => t.name).join(', ') || 'Curation';
                      const isTooltipOpen = activeCurationTooltipId === curation.id;
                      return (
                        <div
                          key={curation.id}
                          className="level-detail__curation-icon-with-tooltip"
                          data-open={isTooltipOpen}
                          ref={(el) => {
                            if (el) {
                              curationTooltipAnchorRefs.current[curation.id] = el;
                            } else {
                              delete curationTooltipAnchorRefs.current[curation.id];
                            }
                          }}
                        >
                          <div
                            className="level-detail__curation-icon-cell"
                            role="button"
                            tabIndex={0}
                            aria-expanded={isTooltipOpen}
                            aria-label={typeLabel}
                            onClick={() => handleCurationTooltipToggle(curation.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleCurationTooltipToggle(curation.id);
                              }
                            }}
                          >
                            {typesSorted.map((t) => (
                              <img
                                key={t.id ?? t.name ?? t.icon}
                                src={selectIconSize(t.icon, ICON_SIZE.MEDIUM)}
                                alt={t.name || ''}
                                className="level-detail__curation-type-icon-img"
                              />
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {curationsSorted.length === 0 && res?.curationHistory?.length > 0 && (
                <div className="level-detail__curation-panel">
                  <div ref={curationHistoryAnchorRef} className="curation-history-fallback">
                    <button
                      type="button"
                      className={`curation-history-fallback-trigger ${showCurationHistoryDropdown ? 'open' : ''}`}
                      onClick={() => setShowCurationHistoryDropdown((open) => !open)}
                      aria-expanded={showCurationHistoryDropdown}
                      aria-label={
                        showCurationHistoryDropdown
                          ? t('levelDetail.curationHistory.close', { defaultValue: 'Close curation history' })
                          : t('levelDetail.curationHistory.open', { defaultValue: 'Show curation history' })
                      }
                      title={t('levelDetail.curationHistory.header', { defaultValue: 'Curation History' })}
                    >
                      <HistoryListIcon className="curation-history-fallback-icon" size="16px" />
                      <span className="curation-history-fallback-chevron" aria-hidden>&#9660;</span>
                    </button>
                    <CurationHistoryDropdown
                      show={showCurationHistoryDropdown}
                      onClose={() => setShowCurationHistoryDropdown(false)}
                      curationHistory={res.curationHistory}
                      curationTypesDict={curationTypesDict}
                      containerRef={curationHistoryAnchorRef}
                      boundaryRef={wrapperLevelRef}
                    />
                  </div>
                </div>
              )}

              {/* Expandable Curation / Creator Description */}
              {showDescriptionBox && (
                <div className={`curation-description-container ${isDescriptionExpanded ? 'expanded' : ''} ${isLongDescription ? 'expandable' : ''} ${isDescriptionCollapsed ? 'description-collapsed' : ''}`}>
                  <div 
                    className={`curation-description ${isDescriptionExpanded ? 'expanded' : ''} ${isCreatorDescriptionMode ? 'curation-description--from-creator' : ''}`}
                    onClick={() => {
                      if (isDescriptionCollapsed) return;
                      setIsDescriptionExpanded(!isDescriptionExpanded && isLongDescription);
                    }}
                  >
                    <div
                      className="curation-description-chrome"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="curation-description-mode-btn curation-description-hide-btn"
                        aria-pressed={isDescriptionCollapsed}
                        aria-expanded={!isDescriptionCollapsed}
                        aria-label={
                          isDescriptionCollapsed
                            ? t('levelDetail.descriptionMode.show')
                            : t('levelDetail.descriptionMode.hide')
                        }
                        title={
                          isDescriptionCollapsed
                            ? t('levelDetail.descriptionMode.show')
                            : t('levelDetail.descriptionMode.hide')
                        }
                        onClick={toggleDescriptionCollapsed}
                      >
                        {isDescriptionCollapsed ? (
                          <EyeOffIcon size={16} color="currentColor" />
                        ) : (
                          <EyeIcon size={16} color="currentColor" />
                        )}
                      </button>
                      <div className="curation-description-toolbar">
                      <div className="curation-description-mode-selector">
                      {hasCurationDescription && (
                        hasDescriptionSwitch ? (
                          <button
                            type="button"
                            className="curation-description-mode-btn"
                            aria-pressed={descriptionMode === 'curation'}
                            aria-label={t('levelDetail.descriptionMode.curation')}
                            title={t('levelDetail.descriptionMode.curation')}
                            onClick={() => selectDescriptionMode('curation')}
                          >
                            <SparkleIcon size={16} color="currentColor" />
                          </button>
                        ) : (
                          <span className="curation-description-mode-badge">
                            <SparkleIcon size={16} color="currentColor" />
                          </span>
                        )
                      )}
                      {hasLevelDescription && (
                        hasDescriptionSwitch ? (
                          <button
                            type="button"
                            className="curation-description-mode-btn"
                            aria-pressed={descriptionMode === 'level'}
                            aria-label={t('levelDetail.descriptionMode.creator')}
                            title={t('levelDetail.descriptionMode.creator')}
                            onClick={() => selectDescriptionMode('level')}
                          >
                            <CreatorIcon size={16} color="currentColor" />
                          </button>
                        ) : (
                          <span className="curation-description-mode-badge">
                            <CreatorIcon size={16} color="currentColor" />
                          </span>
                        )
                      )}
                      </div>
                      {isCreatorDescriptionMode && (
                        <span className="curation-description-from-creator">
                          {t('levelDetail.descriptionMode.fromCreator')}
                        </span>
                      )}
                      </div>
                    </div>
                    <div className="curation-description-content">
                      {activeDescription}
                    </div>
                    {isLongDescription && (
                      <div className="curation-description-toggle">
                        {isDescriptionExpanded ? 'Show Less' : 'Read More'}
                      </div>
                    )}
                  </div>
                </div>
              )}
              
              {chartClearMute.credited && (
                  <div className="level-detail-header-notify-slot">
                    <div
                      className={`level-detail-header-notify-button${chartClearMute.muted ? ' muted' : ''}`}
                      data-tooltip-id="chart-clear-mute-tooltip"
                      data-tooltip-content={
                        chartClearMute.muted
                          ? t('levelDetail.tooltips.unmuteChartClears')
                          : t('levelDetail.tooltips.muteChartClears')
                      }
                      aria-label={
                        chartClearMute.muted
                          ? t('levelDetail.tooltips.unmuteChartClears')
                          : t('levelDetail.tooltips.muteChartClears')
                      }
                      aria-pressed={chartClearMute.muted}
                      onClick={handleChartClearMuteToggle}
                      disabled={isTogglingChartClearMute}
                    >
                      {chartClearMute.muted ? (
                        <BellOffIcon size={20} color="currentColor" />
                      ) : (
                        <BellIcon size={20} color="currentColor" />
                      )}
                    </div>
                    <LevelDetailTooltip id="chart-clear-mute-tooltip" place="bottom" noArrow />
                  </div>
                )}
              <div 
                className="like-container"
                data-margin-auto={true}
              >
                <LikeButton
                  liked={Boolean(res.isLiked)}
                  count={res.level.likes ?? 0}
                  onRequest={handleLikeRequest}
                  onChange={handleLikeChange}
                />
              </div>
              {showHeaderCornerCluster && (
                <div className="level-detail-header-link-slot">
                  <HeaderReportButton
                    levelId={res.level.id}
                    level={res.level}
                    type="level_report"
                  />
                  {showLevelLinksIcon && (
                    <div
                      className="header-corner-icon"
                      role="button"
                      tabIndex={0}
                      aria-haspopup="dialog"
                      aria-label={t('levelDetail.linkedLevels.header')}
                      title={t('levelDetail.linkedLevels.header')}
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowLinkedLevelsPopup(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setShowLinkedLevelsPopup(true);
                        }
                      }}
                    >
                      <LinkIcon size={20} color="#fff" />
                    </div>
                  )}
                  
                  {showReferenceIcon && (
                    <div
                      className="header-corner-icon level-detail-header-reference-icon"
                      data-tooltip-id="level-reference-tooltip"
                      data-tooltip-content={referenceLevelLabel}
                      aria-label={referenceLevelLabel}
                    >
                      <ReferenceIcon size={20} color="#fff" />
                    </div>
                  )}
                  {showReferenceIcon && (
                    <LevelDetailTooltip id="level-reference-tooltip" place="bottom" noArrow />
                  )}
                </div>
              )}
              </div>
            </div>
            <div className="right">
              {(() => {
                // Check if user is a creator and count CHARTERS
                const isSuperAdmin = hasFlag(user, permissionFlags.SUPER_ADMIN);
                let isCreator = false;
                const isOwner = res?.level?.levelCredits?.some(
                  credit => credit.creatorId === user?.creatorId && credit.isOwner
                );
                let charterCount = 0;
                let canEdit = false;

                if (user && res?.level?.levelCredits) {
                  // Count CHARTER roles
                  charterCount = res.level.levelCredits.filter(
                    credit => credit.role?.toLowerCase() === 'charter'
                  ).length;

                  // Check if user is one of the creators
                  isCreator = res.level.levelCredits.some(
                    credit => credit.creatorId === user?.creatorId && credit.role?.toLowerCase() === 'charter'
                  );

                  

                  // Determine if user can edit
                  if (isSuperAdmin || isOwner) {
                    canEdit = true;
                  } else if (isCreator && charterCount <= 2) {
                    canEdit = true;
                  } else if (isCreator && charterCount > 2) {
                    canEdit = false;
                  }
                } else if (isSuperAdmin) {
                  canEdit = true;
                }
                if (!isCreator && !isSuperAdmin && !isOwner) {
                  return null;
                }

                return (
                  <div>
                  <button 
                    className={`edit-button svg-stroke ${!canEdit ? 'disabled' : ''}`}
                    onClick={() => canEdit && setOpenEditDialog(true)}
                    disabled={!canEdit}
                    title={t('buttons.edit', { ns: 'common' })}
                    data-tooltip-id={!canEdit ? 'edit-disabled-tooltip' : undefined}
                    data-tooltip-content={!canEdit ? t('levelDetail.tooltips.editDisabled') : undefined}
                    style={
                      {...(
                        !canEdit ? { opacity: 0.5, cursor: 'not-allowed' }: {}),
                      }}
                  >
                    <EditIcon size={"34px"}/>
                  </button>
                  {!hasFlag(user, permissionFlags.SUPER_ADMIN) && (() => {
                const isCreator = user && res?.level?.levelCredits?.some(
                  credit => credit.creatorId === user?.creatorId && credit.isOwner
                );
                const charterCount = res?.level?.levelCredits?.filter(
                  credit => credit.role?.toLowerCase() === 'charter'
                ).length || 0;
                const showTooltip = !isCreator && charterCount > 2;
                
                return showTooltip ? <LevelDetailTooltip id="edit-disabled-tooltip" place="left" noArrow style={{ maxWidth: '400px' }}/> : null;
              })()}
                  </div>
                );
              })()}
              {res.level.dlLink && res.level.dlLink.match(/http[s]?:\/\//) && (
                <button className="svg-stroke" href={res.level.dlLink} target="_blank" title={t('levelDetail.links.download')} onClick={handleDownloadClick}>
                  <DownloadIcon size={"36px"}/>
                  {res.level.downloadCount !== undefined && <span className="access-count">{res.level.downloadCount || 0}</span>}
                </button>
              )}
              {tufHelperLiteHealth.isAvailable && res.level.dlLink?.match(/http[s]?:\/\//) && (
                <button
                  type="button"
                  className="svg-stroke tufhelperlite-button"
                  onClick={handleTufHelperLiteClick}
                  title={t('components:level.tufHelperLiteBanner.openWith')}
                  aria-label={t('components:level.tufHelperLiteBanner.openWith')}
                  disabled={tufHelperLiteDownload.state === 'downloading'}
                  data-available="true"
                  data-state={tufHelperLiteDownload.state}
                  style={{ '--tufhelperlite-progress': `${Math.round(tufHelperLiteDownload.progress * 100)}%` }}
                >
                  <span className="tufhelperlite-button__icon-stack" aria-hidden="true">
                    <TUFHelperLiteOpenIcon className="tufhelperlite-button__icon tufhelperlite-button__icon--base" size="100%" />
                    <TUFHelperLiteOpenIcon className="tufhelperlite-button__icon tufhelperlite-button__icon--color" size="100%" />
                  </span>
                </button>
              )}
              {res.level.workshopLink && (
                <button className="svg-stroke" onClick={() => void navigateExternal(res.level.workshopLink, { newTab: true })} target="_blank" title={t('levelDetail.links.workshop')}>
                  <SteamIcon color="#ffffff" size={"34px"} />
                </button>
              )}
              {user && (
                <button 
                  className="svg-stroke" 
                  onClick={() => setShowAddToPackPopup(true)}
                  title={t('levelDetail.buttons.addToPack')}
                >
                  <PackIcon color="#ffffff" size={"34px"} />
                </button>
              )}
              {user && (
                <LevelRequestMenu level={res.level} user={user} />
              )}
              {(res.ratings || res.curationRatings) && (
                <button 
                  className="rating-button svg-stroke"
                  onClick={openSettledRating}
                  title={t('levelDetail.buttons.viewRating')}
                >
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <rect x="3" y="3" width="18" height="18" rx="3" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M7 12L10 15L17 9" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </button>
              )}
            </div>
          </div>

          <div className="level-detail-body">

            <div className="info">
              {totalPassCount > 0 ? (<>
              <div className="info-item">
                <p>{t('levelDetail.stats.firstClear.label')}</p>
                {!infoLoading && totalPassCount > 0 && highScores ? (
                  <StatPlayerValue
                    pass={highScores.firstClear}
                    player={highScores.firstClear.player.name}
                    text={t('levelDetail.stats.firstClear.value', {
                      player: highScores.firstClear.player.name,
                      date: formatPassDate(highScores.firstClear.vidUploadTime, i18next?.language),
                    })}
                  />
                ) : (
                  <span className="info-desc">
                    {!infoLoading && totalPassCount > 0 ? '-' : t('levelDetail.stats.waiting')}
                  </span>
                )}
              </div>

              <div className="info-item">
                <p>{t('levelDetail.stats.highestScore.label')}</p>
                {!infoLoading && totalPassCount > 0 && highScores ? (
                  <StatPlayerValue
                    pass={highScores.highestScore}
                    player={highScores.highestScore.player.name}
                    text={t('levelDetail.stats.highestScore.value', {
                      player: highScores.highestScore.player.name,
                      score: highScores.highestScore.scoreV2.toFixed(2),
                    })}
                  />
                ) : (
                  <span className="info-desc">
                    {!infoLoading && totalPassCount > 0 ? '-' : t('levelDetail.stats.waiting')}
                  </span>
                )}
              </div>

              <div className="info-item">
                <p>{t('levelDetail.stats.highestSpeed.label')}</p>
                {!infoLoading && totalPassCount > 0 && highScores?.highestSpeed ? (
                  <StatPlayerValue
                    pass={highScores.highestSpeed}
                    player={highScores.highestSpeed.player.name}
                    text={t('levelDetail.stats.highestSpeed.value', {
                      player: highScores.highestSpeed.player.name,
                      speed: highScores.highestSpeed.speed || 1,
                    })}
                  />
                ) : (
                  <span className="info-desc">
                    {!infoLoading && totalPassCount > 0 ? '-' : t('levelDetail.stats.waiting')}
                  </span>
                )}
              </div>

              <div className="info-item">
                <p>{t('levelDetail.stats.highestAccuracy.label')}</p>
                {!infoLoading && totalPassCount > 0 && highScores ? (
                  <StatPlayerValue
                    pass={highScores.highestAcc}
                    player={highScores.highestAcc.player.name}
                    text={t('levelDetail.stats.highestAccuracy.value', {
                      player: highScores.highestAcc.player.name,
                      accuracy: formatAccuracyRatio(highScores.highestAcc.accuracy, { withPercent: false }),
                    })}
                  />
                ) : (
                  <span className="info-desc">
                    {!infoLoading && totalPassCount > 0 ? '-' : t('levelDetail.stats.waiting')}
                  </span>
                )}
              </div>

              <div className="info-item">
                <p>{t('levelDetail.stats.totalClears.label')}</p>
                <span 
                  className="info-desc" 
                  data-tooltip-id="total-clears-tooltip" 
                  data-tooltip-content={
                    hasRepeatedClears 
                      ? t('levelDetail.stats.totalClears.tooltip', { unique: clearCount, total: totalPassCount }) 
                      : undefined
                  }
                  >
                    {!infoLoading ? 
                      `${totalPassCount} (${clearCount})` 
                      : t('levelDetail.stats.waiting')}
                </span>
                {hasRepeatedClears && <LevelDetailTooltip id="total-clears-tooltip" place="left" noArrow />}
              </div>

              {highScores?.lowestKeyCount && (
                <div className="info-item">
                  <p>{t('levelDetail.stats.lowestKeyCount.label')}</p>
                  <StatPlayerValue
                    pass={highScores.lowestKeyCount}
                    player={highScores.lowestKeyCount.player.name}
                    text={t('levelDetail.stats.lowestKeyCount.value', {
                      player: highScores.lowestKeyCount.player.name,
                      count: normalizeKeyCount(highScores.lowestKeyCount.keyCount),
                    })}
                  />
                </div>
              )}
              </>
              ) : (
                <div className="not-beaten-container">
                  <p className="not-beaten-text">{t('levelDetail.leaderboard.notBeaten')}</p>
                  <p className="challenge-text">{t('levelDetail.leaderboard.challenge')}</p>
                </div>
              )}


              <button className="info-button" onClick={changeDialogState}>
                {t('levelDetail.dialog.fullInfo')}
              </button>
            </div>

            <div className="video-embed-section">
              <div className={`youtube ${getVideoEmbedModifierClass(activeVideoLink)}`.trim()}>
                {activeVideoDetail ? 
                  <iframe
                    key={activeVideoLink}
                    src={activeVideoDetail.embed}
                    title="Video player"
                    frameBorder="0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy={getVideoIframeReferrerPolicy(activeVideoLink)}
                    scrolling={getVideoIframeScrolling(activeVideoLink)}
                    allowFullScreen
                  ></iframe>
                :
                  <div
                    className="thumbnail-container"
                    style={{
                      '--thumbnail-bg-image': `url("${activeThumb || placeholder}")`,
                    }}
                  >
                    <div className="thumbnail-text">
                      <p>{t('levelDetail.links.thumbnailNotFound.text')}</p>
                      {activeVideoLink && 
                        <a href={activeVideoLink}>{t('levelDetail.links.thumbnailNotFound.goToVideo')}</a>
                      }
                    </div>
                  </div>
                }
              </div>

              {videoLinks.length > 1 && (
                <div className="video-link-tabs" role="tablist">
                  {videoLinks.map((url, index) => {
                    const provider = getVideoProvider(url);
                    const providerLabel = provider === 'youtube'
                      ? 'YouTube'
                      : provider === 'bilibili'
                        ? 'Bilibili'
                        : provider === 'douyin'
                          ? 'Douyin'
                          : 'Video';

                    return (
                      <button
                        key={`${url}-${index}`}
                        type="button"
                        role="tab"
                        aria-selected={index === activeVideoIndex}
                        aria-label={providerLabel}
                        className={`video-link-tab${index === activeVideoIndex ? ' video-link-tab--active' : ''}`}
                        onClick={() => setActiveVideoIndex(index)}
                      >
                        <VideoLinkIcon url={url} size="20px" className="video-link-tab__icon" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="rank">
            <div className="rank-header">
              <h1>{t('levelDetail.leaderboard.header')}</h1>

              <button 
                className={`refresh-leaderboard-button ${isRefreshingLeaderboard ? 'refreshing' : ''}`}
                onClick={() => fetchLevelData(true)}
                disabled={isRefreshingLeaderboard}
                title={t('levelDetail.leaderboard.refresh')}
              >
                <RefreshIcon size="20px" />
              </button>

            </div>
            {!infoLoading && (
              <div className="leaderboard-filters">
                <div className="leaderboard-search">
                  <SearchField
                    type="text"
                    className="leaderboard-search-input"
                    placeholder={t('levelDetail.leaderboard.search.placeholder')}
                    name="leaderboard-search"
                    autoComplete="off"
                    value={leaderboardSearch}
                    onChange={(e) => setLeaderboardSearch(e.target.value)}
                  />
                </div>
                {isSuperAdmin && (
                  <div className="leaderboard-show-hidden">
                    <StateDisplay
                      label={t('levelDetail.leaderboard.showHidden.label')}
                      currentState={leaderboardShowHidden}
                      onChange={setLeaderboardShowHidden}
                      states={['off', 'on']}
                      activeStates={['on']}
                      showValue={false}
                      width={56}
                      height={24}
                      padding={3}
                    />
                  </div>
                )}
              </div>
            )}
            {sortedLeaderboard.length > 0 && (
              <div className="leaderboard-sort">
                <LevelDetailTooltip id="tm" place="top" noArrow>
                  {t('levelDetail.leaderboard.tooltips.time')}
                </LevelDetailTooltip>
                <LevelDetailTooltip id="ac" place="top" noArrow>
                  {t('levelDetail.leaderboard.tooltips.accuracy')}
                </LevelDetailTooltip>
                <LevelDetailTooltip id="sc" place="top" noArrow>
                  {t('levelDetail.leaderboard.tooltips.score')}
                </LevelDetailTooltip>
                <LevelDetailTooltip id="sp" place="top" noArrow>
                  {t('levelDetail.leaderboard.tooltips.speed')}
                </LevelDetailTooltip>

                <div className="sort-button-container" onClick={() => handleSort("TIME")}>
                  <CalendarIcon 
                  className={`svg-stroke ${leaderboardSort === "TIME" ? "active" : ""}`} 
                  data-tooltip-id = "tm" 
                  value="TIME" 
                  />
                  {leaderboardSort === "TIME" && (
                    sortIndicatorIcon(sortArrowDirection)
                  )}
                </div>

                <div className="sort-button-container" onClick={() => handleSort("ACC")}>
                  <PercentIcon 
                  className={`svg-fill ${leaderboardSort === "ACC" ? "active" : ""}`} 
                  data-tooltip-id = "ac"
                  value="ACC" 
                  />
                  {leaderboardSort === "ACC" && (
                    sortIndicatorIcon(sortArrowDirection)
                  )}
                </div>


                <div className="sort-button-container" onClick={() => handleSort("SPEED")}>
                  <SpeedIcon className={`svg-fill ${leaderboardSort === "SPEED" ? "active" : ""}`} data-tooltip-id = "sp" />
                  {leaderboardSort === "SPEED" && (
                    sortIndicatorIcon(sortArrowDirection)
                  )}
                </div>

                
                <div className="sort-button-container" onClick={() => handleSort("SCR")}>
                  <ScoreIcon className={`svg-fill ${leaderboardSort === "SCR" ? "active" : ""}`} data-tooltip-id = "sc" value="SCR" />
                  {leaderboardSort === "SCR" && (
                    sortIndicatorIcon(sortArrowDirection)
                  )}
                </div>

                <div className="leaderboard-sort-dedupe">
                  <StateDisplay
                    label={t('levelDetail.leaderboard.dedupe.label')}
                    currentState={leaderboardDedupe}
                    onChange={setLeaderboardDedupe}
                    states={['off', 'on']}
                    activeStates={['on']}
                    showValue={false}
                    width={56}
                    height={24}
                    padding={3}
                  />
                </div>
              </div>
            )}
            <div className="rank-list" ref={rankListScrollRef}>
              {!infoLoading ? 
                displayedLeaderboard.length > 0 ? (
                  <VirtualList
                    customScrollParent={rankListScrollParent}
                    items={displayedLeaderboard}
                    renderItem={(each, index) => (
                      <ClearCard
                        scoreData={each}
                        index={index}
                      />
                    )}
                    computeItemKey={(index, each) => each?.id ?? index}
                  />
                ) : sortedLeaderboard.length > 0 ? (
                  <h3>{t('levelDetail.leaderboard.search.noMatches')}</h3>
                ) : (
                  <h3>{t('levelDetail.leaderboard.noClearsYet')}</h3>
                )
                :
                <div className="loader-shell loader-shell--rank">
                  <div className="loader loader-relative loader-compact" />
                </div>
              }
            </div>
          </div>
          {showCommunityTagVotePopup && !mockData && !res?.level?.isDeleted && (
            <CommunityTagVotePopup
              levelId={effectiveId}
              user={user}
              disabled={Boolean(res?.level?.isDeleted)}
              onClose={() => setShowCommunityTagVotePopup(false)}
              onAssignedTagsChange={handleAssignedTagsChange}
            />
          )}
          {openEditDialog && (
        <EditLevelPopup
          level={res.level}
          onClose={() => setOpenEditDialog(false)}
          onUpdate={(updatedLevel) => {
            if (updatedLevel?.permanentDelete) {
              navigate('/levels');
              return;
            }
            const newLevel = updatedLevel.level || updatedLevel;
            setRes(prevRes => ({
              ...prevRes,
              level: {
                ...prevRes.level,
                ...newLevel,
                aliases: newLevel.aliases ?? prevRes.level?.aliases,
                passes: prevRes?.level?.passes,
              },
              rerateHistory: updatedLevel.rerateHistory ?? prevRes.rerateHistory
            }));
            if (updatedLevel.refetchPasses) {
              void fetchPassesForLevel();
              if (leaderboardShowHidden === "on" && isSuperAdmin) {
                void fetchInclusivePassesForLevel();
              }
            }
          }}
        />
      )}

      {showRatingPopup && settledRatingRecord && (
        <Portal>
          <RatingDetailPopup
            mode={settledViewKind}
            ratingKinds={
              res.ratings && res.curationRatings ? ['difficulty', 'curation'] : undefined
            }
            onRatingKindChange={setSettledRatingKind}
            selectedRating={{
              ...settledRatingRecord,
              level: res.level
            }}
            showingConfirmed={true}
            setSelectedRating={() => setShowRatingPopup(false)}
            enableReferences={false}
            onEditLevel={
              userCanEditLevel(user, res.level)
                ? () => setOpenEditDialog(true)
                : undefined
            }
          />
        </Portal>
      )}

      {showAddToPackPopup && res.level && (
        <AddToPackPopup
          level={res.level}
          onClose={() => setShowAddToPackPopup(false)}
          onSuccess={() => {
            fetchLevelData(false);
          }}
        />
      )}

      {openDialog && (
        <FullInfoPopup
          level={res.level}
          onClose={changeDialogState}
          videoDetail={primaryVideoDetail}
          difficulty={difficulty}
          onArtistClick={handleArtistClick}
        />
      )}


        </div>
        {showWheel && ENABLE_ROULETTE && (
        <RouletteWheel
          items={Object.values(difficultyDict)}
          onSelect={handleDifficultySelect}
          onClose={() => !isSpinning && setShowWheel(false)}
          enableGimmicks={true}
        />
      )}

      {showMinus2Reason && ENABLE_ROULETTE && (
        <RouletteWheel
          items={minus2Reasons}
          onSelect={handleMinus2ReasonSelect}
          onClose={() => !isSpinning && setShowMinus2Reason(false)}
          mode="text"
          colors={['#e74c3c', '#c0392b']}
        />
      )}

      {showGimmickReason && ENABLE_ROULETTE && (
        <RouletteWheel
          items={gimmickReasons}
          onSelect={handleGimmickReasonSelect}
          onClose={() => !isSpinning && setShowGimmickReason(false)}
          mode="text"
          colors={['#f39c12', '#d35400']}
        />
      )}

      {showSlotMachine && ENABLE_ROULETTE && (
        <SlotMachine
          onComplete={handleBaseScoreComplete}
          onClose={() => setShowSlotMachine(false)}
          slots={slots}
        />
      )}

      {showSongPopup && res.level && hasSongPopup && (
        <SongPopup
          song={res.level.songObject}
          onClose={() => setShowSongPopup(false)}
        />
      )}
      {showArtistPopup && res.level && hasArtistPopup && (
        <ArtistPopup
          artist={clickedArtist}
          onClose={() => {
            setShowArtistPopup(false);
            setClickedArtist(null);
          }}
        />
      )}
      {showLinkedLevelsPopup && (
        <LinkedLevelsPopup
          currentLevelId={Number(effectiveId)}
          currentLevel={res.level}
          groupId={linkedShare.groupId}
          levels={linkedLevels}
          canEdit={isSuperAdmin}
          onClose={() => setShowLinkedLevelsPopup(false)}
          onChange={applyLinkedLevelsResponse}
        />
      )}
      {showDownloadPopup && (
        <LevelDownloadPopup
          isOpen={showDownloadPopup}
          onClose={() => setShowDownloadPopup(false)}
          levelId={id}
          fileId={res.level.fileId}
          dlLink={res.level.dlLink}
          legacyDllink={res.level.legacyDllink}
          metadata={res.metadata}
          transformOptions={res.transformOptions}
          incrementAccessCount={() => setRes(prevRes => ({
            ...prevRes,
            level: {
              ...prevRes.level,
              downloadCount: (prevRes.level?.downloadCount || 0) + 1
            }
          }))}
        />
      )}

      {activeCurationForTooltip && (() => {
        const typesSortedPortal = getCurationTypesResolved(
          activeCurationForTooltip,
          curationTypesDict,
        );
        const typeLabelPortal = typesSortedPortal.map((t) => t.name).join(", ") || "Curation";
        const assignerPortal = activeCurationForTooltip.assignedByUser;
        return (
          <Portal when={!!activeCurationForTooltip}>
            <div
              ref={curationTooltipPanelRef}
              className="curation-tooltip-dropdown level-detail__curation-inline-assignee curation-tooltip-dropdown--portal"
              role="tooltip"
              style={{
                position: "fixed",
                top: curationTooltipCoords.top,
                left: curationTooltipCoords.left,
                transform: "translateX(-50%)",
                zIndex: 121,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="curation-tooltip-type">{typeLabelPortal}</div>
              {typesSortedPortal.every((t) => hasAbility(t, ABILITIES.SHOW_ASSIGNER)) && (
                <>
                  <div className="curation-tooltip-assigned">assigned by</div>
                  <div className="curation-tooltip-user">
                    {assignerPortal?.avatarUrl && (
                      <img
                        className="curation-tooltip-avatar"
                        src={selectIconSize(assignerPortal.avatarUrl, ICON_SIZE.SMALL)}
                        alt={assignerPortal.nickname || "User"}
                      />
                    )}
                    <span className="curation-tooltip-name">
                      {assignerPortal?.nickname || "Unknown"}
                    </span>
                    <span className="curation-tooltip-username">
                      @{assignerPortal?.username || "unknown"}
                    </span>
                  </div>
                </>
              )}
              <div className="curation-tooltip-time">
                Updated on {formatDate(activeCurationForTooltip.updatedAt, i18next?.language)}
              </div>
              <CurationHistoryList
                curationHistory={res?.curationHistory}
                curationTypesDict={curationTypesDict}
              />
            </div>
          </Portal>
        );
      })()}

      </div>
    </div>
  );
};

const LevelDetailPage = ({ mockData = null }) => {
  const { id } = useParams();
  // Remount when the route id changes so /levels/A → /levels/B does not reuse
  // injected CSS, popups, or in-flight fetches. Preview has no :id param; keep
  // that instance stable so mockData updates do not wipe CSS overrides.
  return <LevelDetailPageContent key={id ?? 'level-detail'} mockData={mockData} />;
};

export default LevelDetailPage;
