// tuf-search: #ProfileHeaderIconPanelPortal #profileHeaderIconPanelPortal #account #profileHeader
import { ICON_SIZE, selectIconSize } from "@/utils/Utility";
import { Portal } from "@/components/common/Portal";
import { useTranslation } from "react-i18next";
import ProfileDifficultyPanel from './ProfileDifficultyPanel';
import "./profileHeaderIconPanelPortal.css";

const PROFILE_HEADER_DIFFICULTY_GRID_TOOLTIP_ID = "profile-header-difficulty-grid-tooltip";
const PROFILE_HEADER_SPECIAL_DIFFICULTY_GRID_TOOLTIP_ID = "profile-header-special-difficulty-grid-tooltip";

const filterDiffs = (d) => {
  const nameCheck = d.name !== "Unranked";
  const typeCheck = d.type !== "LEGACY" && d.type !== "SPECIAL";
  return nameCheck && typeCheck;
};

const filterSpecialDiffs = (d) => {
  const nameCheck = !["Unranked", "Impossible", "Qq"].includes(d.name);
  const typeCheck = d.type === "SPECIAL";
  return nameCheck && typeCheck;
};

function difficultyNameToken(name) {
  const raw = String(name || "").trim();
  const cut = raw.search(/[\s(]/);
  return (cut === -1 ? raw : raw.slice(0, cut)).toUpperCase();
}

/** PGU first, then GQ, then UQ, then every other cleared difficulty. */
function clearedDifficultyBand(d) {
  const token = difficultyNameToken(d?.name);
  if (d?.type === "PGU") return 0;
  if (token.startsWith("GQ")) return 1;
  if (token.startsWith("UQ")) return 2;
  return 3;
}

function sortClearedDifficulties(a, b) {
  const band = clearedDifficultyBand(a) - clearedDifficultyBand(b);
  if (band !== 0) return band;
  return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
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
}) {
  const { t } = useTranslation("pages");

  if (!open || !pos) return null;

  const difficultyCells = filter => (playerDifficultyPanelDifficulties || [])
    .filter(filter).sort(sortClearedDifficulties).map(difficulty => {
      const { id, icon } = difficulty;
      const name = difficulty.name ?? `#${id}`;
      const count = Number(playerDifficultyPanelClearsByDifficulty?.[id]) || 0;
      return {
        key: id ?? name, name,
        icon: icon && selectIconSize(icon, ICON_SIZE.MEDIUM),
        lit: count > 0,
        tooltip: t("profile.funFacts.difficultyHeaderGridCellTooltip", { name, count }),
      };
    });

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
        <ProfileDifficultyPanel role="dialog" label={playerDialogLabel} groups={[
          { key: 'standard', cells: difficultyCells(filterDiffs), tooltipId: PROFILE_HEADER_DIFFICULTY_GRID_TOOLTIP_ID },
          { key: 'special', cells: difficultyCells(filterSpecialDiffs), tooltipId: PROFILE_HEADER_SPECIAL_DIFFICULTY_GRID_TOOLTIP_ID },
        ]} />
      )}
    </div>
    </Portal>
  );
}

