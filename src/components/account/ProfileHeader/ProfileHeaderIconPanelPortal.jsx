// tuf-search: #ProfileHeaderIconPanelPortal #profileHeaderIconPanelPortal #account #profileHeader
import { Fragment, useEffect, useState } from "react";
import { ICON_SIZE, selectIconSize } from "@/utils/Utility";
import { Portal } from "@/components/common/Portal";
import { useTranslation } from "react-i18next";
import { Tooltip } from '@/components/common/display/Tooltip';
import { difficultyFrameBand } from "@/utils/profileIconSlots";
import framePWf from "@/assets/icons/diff-frames/p-wf.png";
import framePPp from "@/assets/icons/diff-frames/p-pp.png";
import framePWfpp from "@/assets/icons/diff-frames/p-wfpp.png";
import frameGWf from "@/assets/icons/diff-frames/g-wf.png";
import frameGPp from "@/assets/icons/diff-frames/g-pp.png";
import frameGWfpp from "@/assets/icons/diff-frames/g-wfpp.png";
import frameUWf from "@/assets/icons/diff-frames/u-wf.png";
import frameUPp from "@/assets/icons/diff-frames/u-pp.png";
import frameUWfpp from "@/assets/icons/diff-frames/u-wfpp.png";
import "./profileHeaderIconPanelPortal.css";

/** Per-asset fit. `scale` is relative to the difficulty icon; `x`/`y` are design-px on a 2rem icon. */
const DIFFICULTY_FRAME_SRC = {
  "p-wf": { source: framePWf, options: { scale: 2 } },
  "p-pp": { source: framePPp, options: { scale: 1.18 } },
  "p-wfpp": { source: framePWfpp, options: { scale: 1.18 } },
  "g-wf": { source: frameGWf, options: { scale: 2.3, y: 3.6 } },
  "g-pp": { source: frameGPp, options: { scale: 1.32 } },
  "g-wfpp": { source: frameGWfpp, options: { scale: 2.4, y: 1.25 } },
  "u-wf": { source: frameUWf, options: { scale: 2.1, y: 3 } },
  "u-pp": { source: frameUPp, options: { scale: 1.6 } },
  "u-wfpp": { source: frameUWfpp, options: { scale: 2.2, y: 3 } },
};

/** Grid spacing. `gap` is rem between cells (columns and rows). */
const DIFFICULTY_GRID = {
  gap: 0.5,
};

/** Matches the CSS icon box (`2rem` at a 16px root) so existing x/y nudges stay in that space. */
const DESIGN_ICON_PX = 32;
/** iconSrc|frameSrc|scale|x|y → Promise<{ url, scale }> */
const FRAME_COMPOSITE_CACHE = new Map();

function imageExtent(image) {
  return {
    width: image.width || image.naturalWidth || 0,
    height: image.height || image.naturalHeight || 0,
  };
}

async function decodeImage(src) {
  const response = await fetch(src, { mode: "cors", credentials: "omit" });
  const blob = await response.blob();
  if (typeof createImageBitmap === "function") {
    return createImageBitmap(blob);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(blob);
  });
}

function canvasToObjectUrl(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(URL.createObjectURL(blob));
      else reject(new Error("Failed to encode difficulty frame"));
    }, "image/png");
  });
}

function closeImage(image) {
  if (typeof image.close === "function") image.close();
}

/**
 * Draw the difficulty icon at 1:1 onto a canvas, with the frame behind it.
 * `scale`/`x`/`y` are applied in icon-pixel space, then the grid shows this one bitmap.
 */
function composeDifficultyWithFrame(iconSrc, frameSrc, options) {
  const scaleRaw = Number(options?.scale);
  const scale = Number.isFinite(scaleRaw) && scaleRaw > 0 ? scaleRaw : 1;
  const x = Number(options?.x);
  const y = Number(options?.y);
  const nudgeX = Number.isFinite(x) ? x : 0;
  const nudgeY = Number.isFinite(y) ? y : 0;
  const key = `${iconSrc}|${frameSrc}|${scale}|${nudgeX}|${nudgeY}`;
  const hit = FRAME_COMPOSITE_CACHE.get(key);
  if (hit) return hit;
  const pending = (async () => {
    const [icon, frame] = await Promise.all([decodeImage(iconSrc), decodeImage(frameSrc)]);
    try {
      const { width: iconW, height: iconH } = imageExtent(icon);
      if (!(iconW > 0) || !(iconH > 0)) throw new Error("Empty difficulty icon");
      const iconMax = Math.max(iconW, iconH);
      const frameDraw = iconMax * scale;
      const canvasSize = Math.max(1, Math.round(Math.max(iconMax, frameDraw)));
      const canvas = document.createElement("canvas");
      canvas.width = canvasSize;
      canvas.height = canvasSize;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const frameOffsetX = (canvasSize - frameDraw) / 2 + (nudgeX / DESIGN_ICON_PX) * iconMax;
      const frameOffsetY = (canvasSize - frameDraw) / 2 + (nudgeY / DESIGN_ICON_PX) * iconMax;
      ctx.drawImage(frame, frameOffsetX, frameOffsetY, frameDraw, frameDraw);
      ctx.drawImage(icon, (canvasSize - iconW) / 2, (canvasSize - iconH) / 2, iconW, iconH);
      return { url: await canvasToObjectUrl(canvas), scale: canvasSize / iconMax };
    } finally {
      closeImage(icon);
      closeImage(frame);
    }
  })();
  FRAME_COMPOSITE_CACHE.set(key, pending);
  pending.catch(() => {
    FRAME_COMPOSITE_CACHE.delete(key);
  });
  return pending;
}

function DifficultyCellArt({ iconSrc, frame, fallback }) {
  const frameSrc = frame?.source;
  const frameOptions = frame?.options;
  const [displaySrc, setDisplaySrc] = useState(iconSrc);
  const [frameScale, setFrameScale] = useState(null);

  useEffect(() => {
    setDisplaySrc(iconSrc);
    setFrameScale(null);
    if (!iconSrc || !frameSrc) return undefined;
    let cancelled = false;
    composeDifficultyWithFrame(iconSrc, frameSrc, frameOptions)
      .then((baked) => {
        if (cancelled) return;
        setDisplaySrc(baked.url);
        setFrameScale(baked.scale);
      })
      .catch(() => {
        if (cancelled) return;
        setDisplaySrc(iconSrc);
        setFrameScale(null);
      });
    return () => {
      cancelled = true;
    };
  }, [iconSrc, frameSrc, frameOptions]);

  if (!iconSrc) {
    return <span className="profile-header__difficulty-cell-fallback">{fallback}</span>;
  }

  const framed = frameScale != null;
  return (
    <img
      className={
        framed
          ? "profile-header__difficulty-cell-img profile-header__difficulty-cell-img--framed"
          : "profile-header__difficulty-cell-img"
      }
      src={displaySrc}
      alt=""
      decoding="async"
      style={framed ? { "--difficulty-frame-scale": String(frameScale) } : undefined}
    />
  );
}

const PROFILE_HEADER_DIFFICULTY_GRID_TOOLTIP_ID = "profile-header-difficulty-grid-tooltip";
const PROFILE_HEADER_SPECIAL_DIFFICULTY_GRID_TOOLTIP_ID = "profile-header-special-difficulty-grid-tooltip";
const DIFFICULTY_GRID_SECTIONS = ["P", "G", "U", "Q", "Spec"];

function difficultyNameToken(name) {
  const raw = String(name || "").trim();
  const cut = raw.search(/[\s(]/);
  return (cut === -1 ? raw : raw.slice(0, cut)).toUpperCase();
}

function quantumSortRank(token) {
  if (token.startsWith("GQ")) return 0;
  if (token.startsWith("UQ")) return 1;
  return 2;
}

/** P, G, U, Q (GQ then UQ), Spec. Hidden: Unranked, LEGACY. */
function difficultyGridSection(d) {
  if (!d || d.type === "LEGACY") return null;
  const token = difficultyNameToken(d.name);
  if (token === "UNRANKED") return null;
  if (token === "P0" || token === "CENSORED" || token === "IMPOSSIBLE" || token === "QQ") return "Spec";
  if (token.startsWith("GQ") || token.startsWith("UQ")) return "Q";
  if (d.type === "PGU" && token.startsWith("G")) return "G";
  if (d.type === "PGU" && token.startsWith("U")) return "U";
  if (d.type === "PGU" && token.startsWith("P")) return "P";
  if (d.type === "SPECIAL") return "Spec";
  return null;
}

function difficultiesByGridSection(list) {
  /** @type {Record<string, object[]>} */
  const buckets = { P: [], G: [], U: [], Q: [], Spec: [] };
  for (const d of list || []) {
    const section = difficultyGridSection(d);
    if (!section) continue;
    buckets[section].push(d);
  }
  for (const key of DIFFICULTY_GRID_SECTIONS) {
    buckets[key].sort((a, b) => {
      if (key === "Q") {
        const rank = quantumSortRank(difficultyNameToken(a.name))
          - quantumSortRank(difficultyNameToken(b.name));
        if (rank !== 0) return rank;
      }
      return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    });
  }
  return buckets;
}

/**
 * Portal dropdown for ProfileHeader icon row.
 * Handles creator curation panel and player difficulty grid.
 */
export default function ProfileHeaderIconPanelPortal({
  open,
  pos,
  mode,
  portalRef,
  /** `player-page` | `settings-player`: CSS sets anchor width; omit measured `--profile-header-icon-panel-min-width`. */
  anchorVariant = null,
  creatorDialogLabel,
  curationPanelGroups,
  playerDialogLabel = "Difficulties cleared",
  playerDifficultyPanelDifficulties,
  playerDifficultyPanelClearsByDifficulty,
  playerDifficultyPanelAchievementById,
}) {
  const { t } = useTranslation("pages");

  if (!open || !pos) return null;

  const sectionBuckets = difficultiesByGridSection(playerDifficultyPanelDifficulties);
  const visibleSections = DIFFICULTY_GRID_SECTIONS.filter((key) => sectionBuckets[key].length > 0);

  const renderDifficultyGrid = ({ diffs, tooltipId }) => (
    <div className="profile-header__difficulty-grid">
      {diffs.map((d) => {
        const id = d?.id;
        const icon = d?.icon;
        const name = d?.name ?? `#${id}`;
        const clears =
          Number(
            playerDifficultyPanelClearsByDifficulty?.[String(id)] ??
              playerDifficultyPanelClearsByDifficulty?.[id] ??
              0,
          ) || 0;
        const lit = clears > 0;
        const achievement =
          playerDifficultyPanelAchievementById?.[String(id)] ??
          playerDifficultyPanelAchievementById?.[id] ??
          null;
        const kind = achievement?.kind ?? null;
        const band = kind ? difficultyFrameBand(name) : null;
        const frameKey = band && kind ? `${band.toLowerCase()}-${kind}` : null;
        const frame = frameKey ? DIFFICULTY_FRAME_SRC[frameKey] : null;
        const clearLine = t("profile.funFacts.difficultyHeaderGridCellTooltip", {
          name,
          count: clears,
        });
        const frameParts = [];
        if (frame && achievement?.pp > 0) {
          frameParts.push(t("profile.funFacts.difficultyFrameCreditPp", { count: achievement.pp }));
        }
        if (frame && achievement?.wf > 0) {
          frameParts.push(t("profile.funFacts.difficultyFrameCreditWf", { count: achievement.wf }));
        }
        const tooltipContent = frameParts.length
          ? `${clearLine}\n${frameParts.join(" | ")}`
          : clearLine;
        return (
          <div
            key={id ?? name}
            className="profile-header__difficulty-cell"
            data-lit={lit ? "true" : "false"}
            data-tooltip-id={tooltipId}
            data-tooltip-content={tooltipContent}
            aria-label={tooltipContent}
          >
            <DifficultyCellArt
              iconSrc={icon ? selectIconSize(icon, ICON_SIZE.MEDIUM) : null}
              frame={frame}
              fallback={String(name).slice(0, 2)}
            />
          </div>
        );
      })}
    </div>
  );

  const anchorClassName = [
    "profile-header__icon-panel-portal-anchor",
    anchorVariant ? `profile-header__icon-panel-portal-anchor--${anchorVariant}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const omitMeasuredMinWidth = mode === "player" && anchorVariant != null;

  return (
    <Portal>
    <div
      ref={portalRef}
      className={anchorClassName}
      style={{
        "--profile-header-icon-panel-top": `${pos.top}px`,
        "--profile-header-icon-panel-row-center": `${pos.rowCenter}px`,
        "--difficulty-grid-gap": `${Number.isFinite(DIFFICULTY_GRID.gap) ? DIFFICULTY_GRID.gap : 0}rem`,
        ...(omitMeasuredMinWidth
          ? {}
          : { "--profile-header-icon-panel-min-width": `${pos.minWidth}px` }),
      }}
    >
      {mode === "creator" ? (
        <div className="profile-header__icon-panel" role="dialog" aria-label={creatorDialogLabel}>
          <div className="profile-header__icon-panel-inner">
            {curationPanelGroups.map(([group, data]) => (
              <div key={group} className="profile-header__curation-group">
                <h4 className="profile-header__curation-group-title">{group}</h4>
                <div className="profile-header__curation-chips">
                  {data.items.map((ct) => {
                    const id = ct.id;
                    const cnt = Number(ct.count) || 0;
                    const nm = ct.name ?? `#${id}`;
                    return (
                      <div key={id} className="profile-header__curation-chip" title={nm}>
                        {ct.icon ? (
                          <img className="profile-header__curation-chip-icon" src={selectIconSize(ct.icon, ICON_SIZE.SMALL)} alt="" decoding="async" />
                        ) : (
                          <span className="profile-header__curation-chip-fallback">{nm.slice(0, 2)}</span>
                        )}
                        <span className="profile-header__curation-chip-count">{cnt}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="profile-header__icon-panel" role="dialog" aria-label={playerDialogLabel}>
            <div className="profile-header__icon-panel-inner">
              {visibleSections.map((section, index) => (
                <Fragment key={section}>
                  {index > 0 && <hr className="profile-header__difficulty-grid-separator" />}
                  {renderDifficultyGrid({
                    diffs: sectionBuckets[section],
                    tooltipId:
                      section === "Spec"
                        ? PROFILE_HEADER_SPECIAL_DIFFICULTY_GRID_TOOLTIP_ID
                        : PROFILE_HEADER_DIFFICULTY_GRID_TOOLTIP_ID,
                  })}
                </Fragment>
              ))}
            </div>
          </div>
          <Tooltip
            id={PROFILE_HEADER_DIFFICULTY_GRID_TOOLTIP_ID}
            className="profile-header__difficulty-grid-tooltip"
            place="top"
          />
          <Tooltip
            id={PROFILE_HEADER_SPECIAL_DIFFICULTY_GRID_TOOLTIP_ID}
            className="profile-header__difficulty-grid-tooltip"
            place="top"
          />
        </>
      )}
    </div>
    </Portal>
  );
}

