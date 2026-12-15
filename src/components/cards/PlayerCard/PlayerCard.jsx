// tuf-search: #PlayerCard #playerCard #cards
import { Link } from "react-router-dom";
import "./playercard.css";
import { useTranslation } from "react-i18next";
import { useCallback, useContext, useLayoutEffect, useRef, useState } from "react";
import { Tooltip } from '@/components/common/display/Tooltip';
import { PlayerContext } from "@/contexts/PlayerContext";
import { formatNumber } from "@/utils";
import { formatAccuracyRatio } from "@/utils/statFormatters";
import { UserAvatar } from "@/components/layout";
import { userAvatarUrls } from "@/utils/playerAvatarDisplay";
import { useAuth } from "@/contexts/AuthContext";
import { ICON_SIZE, selectIconSize } from "@/utils/Utility";
import { permissionFlags, hasFlag } from "@/utils/UserPermissions";
import { isTufStellarAccessActive, normalizeTufStellarIconVariant } from "@/utils/profileBanners";
import { CreatorIcon } from "@/components/common/icons/CreatorIcon";
import { TUFStellarIcon } from "@/components/common/icons";
import ProfileFollowButton from "@/components/account/ProfileFollowButton/ProfileFollowButton";
import { routes } from "@/api/routes";

const diffFields = ["topDiff", "top12kDiff"];
const passes = ["totalPasses", "universalPassCount", "worldsFirstCount", "worldsFirstPPCount"];

const PlayerCard = ({ player, listIndex, onCreatorAssignmentClick, historical = false, displayMode = "normal", highlighted = false }) => {
  const playerCtx = useContext(PlayerContext);
  const sortBy = displayMode === "showcase" ? "rankedScore" : playerCtx?.sortBy || "rankedScore";
  const { t } = useTranslation("components");
  const { user } = useAuth();

  const playerNameRef = useRef(null);
  const playerNameTextRef = useRef(null);
  const [nameNeedsTooltip, setNameNeedsTooltip] = useState(false);
  const nameTooltipId = `player-card-name-tooltip-${player.id}`;

  const updateNameTooltip = useCallback(() => {
    const textEl = playerNameTextRef.current;
    if (!textEl) {
      setNameNeedsTooltip(false);
      return;
    }
    const displayName = typeof player.name === "string" ? player.name.trim() : String(player.name ?? "").trim();
    if (!displayName) {
      setNameNeedsTooltip(false);
      return;
    }
    setNameNeedsTooltip(textEl.scrollWidth > textEl.clientWidth + 1);
  }, [player.name]);

  useLayoutEffect(() => {
    updateNameTooltip();
    const nameRow = playerNameRef.current;
    const textEl = playerNameTextRef.current;
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            requestAnimationFrame(updateNameTooltip);
          })
        : null;
    if (ro && nameRow) ro.observe(nameRow);
    if (ro && textEl) ro.observe(textEl);
    window.addEventListener("resize", updateNameTooltip);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", updateNameTooltip);
    };
  }, [
    updateNameTooltip,
    player.name,
    player.user,
    player.tufStellarIconVariant,
    user,
  ]);

  const sortLabels = {
    rankedScore: t('cards.player.stats.rankedScore'),
    totalScoreV2: t('cards.player.stats.totalScoreV2'),
    generalScore: t('cards.player.stats.generalScore'),
    ppScore: t('cards.player.stats.ppScore'),
    wfScore: t('cards.player.stats.wfScore'),
    wfPPScore: t('cards.player.stats.wfPPScore'),
    score12K: t('cards.player.stats.score12K'),
    averageXacc: t('cards.player.stats.averageXacc'),
    totalPasses: t('cards.player.stats.totalPasses'),
    universalPassCount: t('cards.player.stats.universalPassCount'),
    worldsFirstCount: t('cards.player.stats.worldsFirstCount'),
    worldsFirstPPCount: t('cards.player.stats.worldsFirstPPCount'),
    topDiff: t('cards.player.stats.topDiff'),
    top12kDiff: t('cards.player.stats.top12kDiff')
  };

  const handleCreatorAssignmentClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (onCreatorAssignmentClick && player.user) {
      onCreatorAssignmentClick(player.user);
    }
  };

  const isOwnPlayer = user?.playerId != null && Number(player.id) === Number(user.playerId);
  const showFollow = Boolean(player?.id) && !isOwnPlayer;
  const showCreatorAssign = !historical && displayMode !== "showcase" && user && player.user && hasFlag(user, permissionFlags.SUPER_ADMIN);
    
  const rankValue = player.rank ?? player.rankedScoreRank ?? 0;
  const rankStr = String(rankValue);
  const listPosition = typeof listIndex === 'number' && listIndex >= 0 ? listIndex + 1 : null;
  const profileTo = `/profile/${player.id}`;

  let primaryField = null;
  let secondaryFields = [];
  let difficultyIcon = null;

  if (!historical) {
    const prioritizedField = sortBy || 'rankedScore';

    const scoreFields = {
      rankedScore: {
        label: sortLabels.rankedScore,
        value: formatNumber(player.rankedScore),
      },
      totalScoreV2: {
        label: sortLabels.totalScoreV2,
        value: formatNumber(player.totalScoreV2),
      },
      averageXacc: {
        label: sortLabels.averageXacc,
        value: formatAccuracyRatio(player.averageXacc),
      },
    };

    const primaryValue = player[sortBy];
    primaryField = {
      label: sortLabels[sortBy],
      value: diffFields.includes(sortBy)
        ? (primaryValue?.name ?? '-')
        : (primaryValue ?? player.totalScoreV2 ?? player.generalScore ?? 0),
    };

    const excludeKeys = Object.keys(scoreFields).filter(key => key === prioritizedField);

    secondaryFields = Object.keys(scoreFields)
      .filter(key => !excludeKeys.includes(key))
      .map(key => scoreFields[key]);

    if (secondaryFields.length > 2) {
      secondaryFields = secondaryFields.filter(
        field => field.label !== sortLabels.totalScoreV2,
      );
    }

    if (!diffFields.includes(sortBy)) {
      if (!passes.includes(sortBy)) {
        if (sortBy === "averageXacc") {
          primaryField.value = formatAccuracyRatio(parseFloat(primaryField.value));
        } else {
          primaryField.value = formatNumber(parseFloat(primaryField.value));
        }
      } else {
        primaryField.value = Math.round(parseFloat(primaryField.value));
      }
    }

    difficultyIcon = diffFields.includes(sortBy) ? player[sortBy]?.icon ?? null : null;
  }

  return (
    <div
      className={`player-card${historical ? ' player-card--historical' : ''}${displayMode === 'showcase' ? ' player-card--showcase' : ''}${highlighted ? ' player-card--self' : ''}`}
      style={{ backgroundColor: player.rankedScoreRank === -1 ? "#ff000099" : "" }}
    >
      <Link className="player-card__link-wrap" to={profileTo} aria-label={player.name}>
        <div className="img-wrapper">
          <div className="image-container">
            <UserAvatar  
              {...userAvatarUrls(player)}
            />
          </div>
          
          <div style={{fontSize: `${Math.max(0.8, 1.3 - (rankStr.length * 0.15))}rem`}} className={`rank-display ${rankValue <= 3 ? `rank-${rankValue}` : ''}`}>
            <span style={{fontSize: `${Math.max(0.8, 1.3 - (rankStr.length * 0.15))*0.7}rem`}}>
              #
            </span>
            {rankValue}
          </div>
        </div>

        <div className="name-wrapper">
          <div className="group">
            <p className="player-exp">{t('cards.player.title')} | ID: {player.id}</p>
          </div>
          <div className="name-container">
            <p
              ref={playerNameRef}
              className="player-name"
              {...(nameNeedsTooltip ? { "data-tooltip-id": nameTooltipId } : {})}
            >
              <span ref={playerNameTextRef} className="player-name-text">
                {player.name}
              </span>
              {player.user && isTufStellarAccessActive(player.user) && (
                <TUFStellarIcon
                  size={28}
                  className="tuf-stellar-icon"
                  color="#fff"
                  variant={normalizeTufStellarIconVariant(player.tufStellarIconVariant)}
                  style={{ marginLeft: "0rem" }}
                />
              )}
              {(showFollow || showCreatorAssign) && (
                <span className="player-card__name-actions">
                  {showFollow && (
                    <ProfileFollowButton
                      compact
                      following={Boolean(player.isFollowing)}
                      notifyLevel={player.notifyLevel}
                      followRoute={routes.playersV3.follow(player.id)}
                    />
                  )}
                  {showCreatorAssign && (
                    <button
                      className="creator-assignment-btn"
                      onClick={handleCreatorAssignmentClick}
                      title="Assign Creator"
                    >
                      <CreatorIcon className="creator-assignment-icon" color={player.user.creator ? "#5f5" : "#fff"} />
                    </button>
                  )}
                </span>
              )}
            </p>
            {player.user?.username && (
              <span className="player-discord-handle">@{player.user?.username}</span>
            )}
          </div>
        </div>

        {listPosition != null && (
          <span
            className="player-card__list-index"
            aria-label={t('cards.player.listPosition', { position: listPosition })}
          >
            #{listPosition}
          </span>
        )}

        {!historical && displayMode !== "showcase" && primaryField && (
        <div className="info-wrapper">
          <div className="score-wrapper">
            <p className="player-exp">{primaryField.label}</p>
            <div className="player-desc">
              {difficultyIcon ? (
                <div className="difficulty-display">
                  <img src={selectIconSize(difficultyIcon, ICON_SIZE.MEDIUM)} alt={primaryField.value} className="difficulty-icon" />
                  <span>{primaryField.value}</span>
                </div>
              ) : (
                primaryField.value
              )}
            </div>
          </div>
          
          {secondaryFields.map((field) => (
            <div className="score-wrapper secondary" key={field.label}>
              <p className="player-exp">{field.label}</p>
              <div className="player-desc">{field.value}</div>
            </div>
          ))}
        </div>
        )}
      </Link>
      {nameNeedsTooltip ? (
        <Tooltip
          id={nameTooltipId}
          className="player-card__name-tooltip"
          place="top"
          style={{ maxWidth: "min(22rem, 90vw)", zIndex: 10 }}
        >
          {player.name}
        </Tooltip>
      ) : null}
    </div>
  );
};

export default PlayerCard;


