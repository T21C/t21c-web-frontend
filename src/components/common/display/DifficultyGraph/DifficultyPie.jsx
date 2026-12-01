// tuf-search: #DifficultyPie #difficultyGraph #display
import { useRef, useState } from "react";
import PropTypes from "prop-types";
import { ICON_SIZE, selectIconSize } from "@/utils/Utility";

const CX = 100;
const CY = 100;
const INNER_INNER = 28;
const INNER_OUTER = 52;
const OUTER_INNER = 56;
const OUTER_OUTER = 86;
const LABEL_RADIUS = 40;
const FAMILY_GAP = 3;

const FAMILIES = [
  { id: "P", label: "P" },
  { id: "G", label: "G" },
  { id: "U", label: "U" },
  { id: "SPECIAL", label: "Spec." },
];

function familyIdOf(row) {
  if (String(row?.type || "").toUpperCase() === "SPECIAL") return "SPECIAL";
  const name = String(row?.name || "");
  if (name.startsWith("P")) return "P";
  if (name.startsWith("G")) return "G";
  if (name.startsWith("U")) return "U";
  return "SPECIAL";
}

function formatShare(part, total) {
  if (!total) return "0%";
  const rounded = Math.round((part / total) * 1000) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${text}%`;
}

function parseColor(color) {
  const hex = String(color || "").trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    let value = hex[1];
    if (value.length === 3) value = value.split("").map((ch) => ch + ch).join("");
    const n = parseInt(value, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgb = String(color || "").match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (!rgb) return null;
  return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
}

function darkenColor(color, factor) {
  const channels = parseColor(color);
  if (!channels) return color || "#ff2ad1";
  const next = channels.map((channel) => Math.max(0, Math.min(255, Math.round(channel * factor))));
  return `rgb(${next[0]}, ${next[1]}, ${next[2]})`;
}

function polar(radius, degFromTop) {
  const rad = (degFromTop * Math.PI) / 180;
  return [CX + radius * Math.sin(rad), CY - radius * Math.cos(rad)];
}

function annulusPath(rInner, rOuter, start, end) {
  const span = end - start;
  if (span >= 359.99) {
    return [
      `M ${CX} ${CY - rOuter}`,
      `A ${rOuter} ${rOuter} 0 1 1 ${CX} ${CY + rOuter}`,
      `A ${rOuter} ${rOuter} 0 1 1 ${CX} ${CY - rOuter}`,
      `M ${CX} ${CY - rInner}`,
      `A ${rInner} ${rInner} 0 1 0 ${CX} ${CY + rInner}`,
      `A ${rInner} ${rInner} 0 1 0 ${CX} ${CY - rInner}`,
    ].join(" ");
  }
  const large = span > 180 ? 1 : 0;
  const [x0, y0] = polar(rOuter, start);
  const [x1, y1] = polar(rOuter, end);
  const [x2, y2] = polar(rInner, end);
  const [x3, y3] = polar(rInner, start);
  return [
    `M ${x0} ${y0}`,
    `A ${rOuter} ${rOuter} 0 ${large} 1 ${x1} ${y1}`,
    `L ${x2} ${y2}`,
    `A ${rInner} ${rInner} 0 ${large} 0 ${x3} ${y3}`,
    "Z",
  ].join(" ");
}

function labelFits(text, span) {
  const arcLen = (span / 360) * 2 * Math.PI * LABEL_RADIUS;
  return arcLen >= text.length * 3.8 + 1;
}

function labelPlacement(start, end) {
  const mid = (start + end) / 2;
  const [x, y] = polar(LABEL_RADIUS, mid);
  const rot = mid > 90 && mid < 270 ? mid + 180 : mid;
  return { x, y, rot };
}

function layoutFamilies(rows) {
  const grouped = FAMILIES.map((family) => {
    const slices = rows
      .filter((row) => familyIdOf(row) === family.id && row.value > 0)
      .slice()
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || String(a.name).localeCompare(String(b.name)));
    const value = slices.reduce((sum, slice) => sum + slice.value, 0);
    const passCount = slices.reduce((sum, slice) => sum + (Number(slice.passCount) || 0), 0);
    const levelCount = slices.reduce((sum, slice) => sum + (Number(slice.levelCount) || 0), 0);
    const largest = slices.reduce((best, slice) => (slice.value > best.value ? slice : best), slices[0]);
    return {
      ...family,
      slices,
      value,
      passCount,
      levelCount,
      color: darkenColor(largest?.fill, 0.72),
      originalColor: largest?.originalColor || largest?.fill || "#ff2ad1",
    };
  }).filter((family) => family.value > 0);

  const total = grouped.reduce((sum, family) => sum + family.value, 0);
  if (!total) return [];

  const gap = grouped.length > 1 ? FAMILY_GAP : 0;
  const usable = 360 - gap * grouped.length;
  let cursor = 0;
  return grouped.map((family) => {
    const span = usable * (family.value / total);
    const start = cursor;
    const end = cursor + span;
    cursor = end + gap;
    let sliceCursor = start;
    const slices = family.slices.map((slice) => {
      const sliceSpan = span * (slice.value / family.value);
      const laid = {
        ...slice,
        start: sliceCursor,
        end: sliceCursor + sliceSpan,
        percentText: formatShare(slice.value, total),
      };
      sliceCursor += sliceSpan;
      return laid;
    });
    const percentText = formatShare(family.value, total);
    const label = `${family.label} ${percentText}`;
    return {
      ...family,
      slices,
      start,
      end,
      span,
      percentText,
      labelText: label,
      showLabel: labelFits(label, span),
    };
  });
}

function PieTooltip({ tip }) {
  if (!tip) return null;
  const showPasses = tip.labelMode === "all" || tip.labelMode === "passes";
  const showLevels = tip.labelMode === "all" || tip.labelMode === "levels";
  return (
    <div
      className="difficulty-graph__pie-tooltip"
      style={{ left: tip.x, top: tip.y }}
    >
      <div className="difficulty-graph__custom-tooltip">
        <div className="difficulty-graph__tooltip-content">
          <div className="difficulty-graph__tooltip-left">
            {tip.icon && (
              <img
                src={selectIconSize(tip.icon, ICON_SIZE.MEDIUM)}
                alt=""
                className="difficulty-graph__difficulty-icon"
              />
            )}
            <span
              className="difficulty-graph__tooltip-label"
              style={{ color: tip.color }}
            >
              {tip.name}
            </span>
          </div>
          <div className="difficulty-graph__tooltip-right">
            <div className="difficulty-graph__tooltip-stats">
              {showPasses && (
                <span className="difficulty-graph__tooltip-value">
                  {(Number(tip.passCount) || 0).toLocaleString()} Passes
                </span>
              )}
              {showLevels && (
                <span className="difficulty-graph__tooltip-value">
                  {(Number(tip.levelCount) || 0).toLocaleString()} Levels
                </span>
              )}
              <span className="difficulty-graph__tooltip-value">{tip.percentText}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

PieTooltip.propTypes = {
  tip: PropTypes.shape({
    labelMode: PropTypes.string,
    icon: PropTypes.string,
    color: PropTypes.string,
    name: PropTypes.string,
    passCount: PropTypes.number,
    levelCount: PropTypes.number,
    percentText: PropTypes.string,
    x: PropTypes.number,
    y: PropTypes.number,
  }),
};

export function DifficultyPie({ rows, labelMode }) {
  const wrapRef = useRef(null);
  const [hover, setHover] = useState(null);
  const families = layoutFamilies(rows || []);
  const summary = families.map((family) => family.labelText).join(", ");
  const hoveredFamily = hover?.familyId;

  const track = (event, next) => {
    const bounds = wrapRef.current?.getBoundingClientRect();
    if (!bounds) return;
    let x = event.clientX - bounds.left + 12;
    let y = event.clientY - bounds.top + 12;
    if (x > bounds.width - 168) x = event.clientX - bounds.left - 176;
    if (y > bounds.height - 88) y = event.clientY - bounds.top - 96;
    setHover({
      ...next,
      labelMode,
      x: Math.max(4, x),
      y: Math.max(4, y),
    });
  };

  return (
    <div
      className="difficulty-graph__pie-wrap"
      ref={wrapRef}
      onMouseLeave={() => setHover(null)}
    >
      <svg
        className="difficulty-graph__pie"
        viewBox="0 0 200 200"
        role="img"
        aria-label={summary || "No difficulty data"}
      >
        {families.length === 0 && (
          <>
            <path
              className="difficulty-graph__pie-empty"
              d={annulusPath(INNER_INNER, INNER_OUTER, 0, 360)}
              fillRule="evenodd"
            />
            <path
              className="difficulty-graph__pie-empty"
              d={annulusPath(OUTER_INNER, OUTER_OUTER, 0, 360)}
              fillRule="evenodd"
            />
          </>
        )}
        {families.map((family) => {
          const dim = hoveredFamily && hoveredFamily !== family.id;
          return (
            <path
              key={family.id}
              className="difficulty-graph__pie-slice"
              d={annulusPath(INNER_INNER, INNER_OUTER, family.start, family.end)}
              fill={family.color}
              fillRule="evenodd"
              opacity={dim ? 0.4 : 1}
              stroke={hover?.kind === "family" && hover.familyId === family.id ? "rgba(255,255,255,0.9)" : "rgba(0,0,0,0.35)"}
              strokeWidth={hover?.kind === "family" && hover.familyId === family.id ? 1.2 : 0.4}
              onMouseMove={(event) => track(event, {
                kind: "family",
                familyId: family.id,
                name: family.label,
                color: family.originalColor,
                passCount: family.passCount,
                levelCount: family.levelCount,
                percentText: family.percentText,
              })}
            />
          );
        })}
        {families.map((family) => (
          <g key={`${family.id}-slices`}>
            {family.slices.map((slice) => {
              const dim = hoveredFamily && hoveredFamily !== family.id;
              const active = hover?.kind === "slice" && hover.id === slice.id;
              return (
                <path
                  key={slice.id}
                  className="difficulty-graph__pie-slice"
                  d={annulusPath(OUTER_INNER, OUTER_OUTER, slice.start, slice.end)}
                  fill={slice.fill}
                  fillRule="evenodd"
                  opacity={dim ? 0.4 : 1}
                  stroke={active ? "rgba(255,255,255,0.9)" : "rgba(0,0,0,0.45)"}
                  strokeWidth={active ? 1.2 : 0.45}
                  onMouseMove={(event) => track(event, {
                    kind: "slice",
                    id: slice.id,
                    familyId: family.id,
                    name: slice.name,
                    color: slice.originalColor,
                    icon: typeof slice.icon === "string" ? slice.icon : undefined,
                    passCount: slice.passCount,
                    levelCount: slice.levelCount,
                    percentText: slice.percentText,
                  })}
                />
              );
            })}
          </g>
        ))}
        {families.map((family) => {
          if (!family.showLabel) return null;
          const place = labelPlacement(family.start, family.end);
          return (
            <text
              key={`${family.id}-label`}
              className="difficulty-graph__pie-label"
              x={place.x}
              y={place.y}
              fontSize="7"
              textAnchor="middle"
              dominantBaseline="middle"
              transform={`rotate(${place.rot} ${place.x} ${place.y})`}
            >
              {family.labelText}
            </text>
          );
        })}
      </svg>
      <PieTooltip tip={hover} />
    </div>
  );
}

DifficultyPie.propTypes = {
  rows: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.number,
    name: PropTypes.string,
    type: PropTypes.string,
    value: PropTypes.number,
    passCount: PropTypes.number,
    levelCount: PropTypes.number,
    fill: PropTypes.string,
    originalColor: PropTypes.string,
    icon: PropTypes.string,
    sortOrder: PropTypes.number,
  })),
  labelMode: PropTypes.oneOf(["passes", "levels", "all"]),
};
