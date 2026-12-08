// tuf-search: #ClearCard #clearCard #cards
import { Link } from "react-router-dom";
import { isoToEmoji } from "@/utils";
import "./clearcard.css"
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { ChevronIcon, PassIcon, VideoLinkIcon } from "@/components/common/icons";
import { UserAvatar } from "@/components/layout";
import { userAvatarUrls } from "@/utils/playerAvatarDisplay";
import { formatAccuracyRatio } from "@/utils/statFormatters";
import { getPrimaryVideoLink } from "@/utils/videoLink";
import { clampFloat, formatPassDate } from "@/utils/Utility";
import WorldsFirstFlag from "../WorldsFirstFlag/WorldsFirstFlag";
import PassFlags from "../PassFlags/PassFlags";
import i18next from "i18next";

import { shouldShowXPerfectJudgements } from "@/utils/adofaiVersion";
import { combinedPerfectCount, isCombinedXPerfect } from "@/utils/xPerfectCombined";
import { isPureXPerfect } from "@/utils/CalcAcc";

const XPERFECT_BURST = [
  { angle: 18, distance: 11, delay: 0, size: 5, duration: 1.6 },
  { angle: 70, distance: 9, delay: 0.2, size: 6, duration: 1.8 },
  { angle: 120, distance: 12, delay: 0.45, size: 5, duration: 1.5 },
  { angle: 170, distance: 8, delay: 0.1, size: 6, duration: 1.7 },
  { angle: 220, distance: 11, delay: 0.35, size: 5, duration: 1.9 },
  { angle: 270, distance: 10, delay: 0.55, size: 7, duration: 1.6 },
  { angle: 320, distance: 9, delay: 0.25, size: 5, duration: 1.75 },
  { angle: 350, distance: 12, delay: 0.6, size: 6, duration: 1.55 },
];

const BASE_JUDGEMENT_KEYS = [
  ["earlyDouble", "early-double"],
  ["earlySingle", "early-single"],
  ["ePerfect", "e-perfect"],
  ["perfect", "perfect"],
  ["lPerfect", "l-perfect"],
  ["lateSingle", "late-single"],
  ["lateDouble", "late-double"],
];

const XPERFECT_JUDGEMENT_KEYS = [
  ["earlyDouble", "early-double"],
  ["earlySingle", "early-single"],
  ["ePerfect", "e-perfect"],
  ["perfectMinus", "perfect-minus"],
  ["perfect", "perfect"],
  ["perfectPlus", "perfect-plus"],
  ["lPerfect", "l-perfect"],
  ["lateSingle", "late-single"],
  ["lateDouble", "late-double"],
];

function ClearRating({ label, value, expanded, onToggle }) {
  const needsExpansion = Boolean(value && value.length > 20);

  return (
    <div className="feeling-rating">
      <span className="feeling-label">{label}</span>
      <div className={`feeling-container ${expanded ? "expanded" : ""}`}>
        <div
          className={`feeling-content${needsExpansion ? " feeling-content--expandable" : ""}`}
          onClick={needsExpansion ? onToggle : undefined}
        >
          <span className="feeling-text">
            {value || "(None)"}
          </span>
          {needsExpansion && (
            <span className={`expand-arrow ${expanded ? "collapse" : ""}`}>
              <ChevronIcon size={16} direction="right"/>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

const ClearCard = ({scoreData, index}) => {
  const { t } = useTranslation(["pages", "components"]);
  const [feelingExpanded, setFeelingExpanded] = useState(false);
  const [expectedExpanded, setExpectedExpanded] = useState(false);
  const countryCode = scoreData.player?.country;
  const judgements = scoreData.judgements;
  const showXPerfect = shouldShowXPerfectJudgements(scoreData, judgements);
  const combinePerfects = showXPerfect && isCombinedXPerfect(scoreData);
  const judgementKeys = (showXPerfect ? XPERFECT_JUDGEMENT_KEYS : BASE_JUDGEMENT_KEYS)
    .filter(([key]) => !(combinePerfects && key === "perfectPlus"));
  const feelingRating = scoreData.feelingRating;
  const expectedRating = scoreData.expectedRating;
  const ratingsExpanded = feelingExpanded || expectedExpanded;
  const xPerfectMode = !!(scoreData.isXPerfectMode || scoreData.flags?.isXPerfectMode);
  const pureXPerfect = isPureXPerfect(judgements, xPerfectMode);
  const accuracyClass = pureXPerfect
    ? "pure-xperfect"
    : scoreData.accuracy == 1
      ? "pure-perfect"
      : "";

  const toggleExpand = (setExpanded) => (e) => {
    e.stopPropagation();
    setExpanded((open) => !open);
  };

  const isDeletedPass = Boolean(scoreData.isDeleted);
  const isHiddenPass = Boolean(scoreData.isHidden) && !isDeletedPass;
  const rank = scoreData._sortOrder ?? index + 1;
  const rankColor = rank === 1 ? "gold" : rank === 2 ? "silver" : rank === 3 ? "#f66" : "inherit";
  const cardClassName = [
    "clear-card",
    ratingsExpanded ? "expanded" : "",
    isDeletedPass ? "deleted-pass" : "",
    isHiddenPass ? "hidden-pass" : "",
  ].filter(Boolean).join(" ");

  return (
    <div className={cardClassName}>
      <span className="rank-display" style={{ color: rankColor }}>
        <b>#{rank}</b>
      </span>

      <div className="clear-card__header">
        <Link className="player-info" to={`/profile/${scoreData.playerId}`}>
          <UserAvatar
            {...userAvatarUrls(scoreData.player)}
            className="pfp"
          />
          <div className="name-container">
            <span className="player-name">{scoreData.player?.name}</span>
            {countryCode ? (
              <img src={isoToEmoji(countryCode)} className="country" alt="" />
            ) : null}
          </div>
        </Link>

        <div className="link-container">
          <Link className="video-link" to={`/passes/${scoreData.id}`}>
            <PassIcon size={28} />
          </Link>
          {scoreData.videoLink && (
            <a
              className="video-link"
              href={getPrimaryVideoLink(scoreData.videoLink)}
              target="_blank"
              rel="noopener noreferrer"
              title={t("score.card.tooltips.watchVideo", { ns: "components" })}
            >
              <VideoLinkIcon url={scoreData.videoLink} size="28px" />
            </a>
          )}
        </div>
      </div>

      <div className="clear-card__body">
        <div className="score-stats">
          <div className="score-value">{scoreData.scoreV2.toFixed(2)}</div>
          <div className={`score-accuracy${accuracyClass ? ` ${accuracyClass}` : ""}`}>{formatAccuracyRatio(scoreData.accuracy)}</div>
          <div className="score-speed">{clampFloat(scoreData.speed, 2)}×</div>
        </div>

        {judgements ? (
          <div className={`judgements${showXPerfect ? ' judgements--xperfect' : ''}`}>
            {judgementKeys.map(([key, className]) => (
              <span
                key={key}
                className={`${className}${pureXPerfect && className === "perfect" ? " perfect--burst" : ""}`}
              >
                {pureXPerfect && className === "perfect" && (
                  <span className="perfect-burst" aria-hidden="true">
                    {XPERFECT_BURST.map((particle) => (
                      <span
                        key={particle.angle}
                        className="perfect-burst__particle"
                        style={{
                          "--angle": `${particle.angle}deg`,
                          "--distance": `${particle.distance}px`,
                          "--delay": `${particle.delay}s`,
                          "--size": `${particle.size}px`,
                          "--duration": `${particle.duration}s`,
                        }}
                      />
                    ))}
                  </span>
                )}
                {combinePerfects && key === "perfectMinus" ? combinedPerfectCount(judgements) : (judgements[key] ?? 0)}
              </span>
            ))}
          </div>
        ) : null}

        {scoreData.isWorldsFirst && (
          <WorldsFirstFlag variant="clear" tooltipIndex={`${scoreData.id}-clear`} className="wf-badge" />
        )}
        {scoreData.isWorldsFirstPP && (
          <WorldsFirstFlag variant="pp" tooltipIndex={`${scoreData.id}-pp`} className="wf-badge" />
        )}
        <PassFlags pass={scoreData} />
      </div>

      <div className="clear-card__meta">
        <div className={`rating-stack${ratingsExpanded ? " rating-stack--expanded" : ""}`}>
          <ClearRating
            label={t("levelDetail.components.clearCard.feeling")}
            value={feelingRating}
            expanded={feelingExpanded}
            onToggle={toggleExpand(setFeelingExpanded)}
          />
          <ClearRating
            label={t("levelDetail.components.clearCard.expected")}
            value={expectedRating}
            expanded={expectedExpanded}
            onToggle={toggleExpand(setExpectedExpanded)}
          />
        </div>
        <div className="time-info">{formatPassDate(scoreData.vidUploadTime, i18next?.language)}</div>
      </div>
    </div>
  );
};

export default ClearCard;
