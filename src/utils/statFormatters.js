// tuf-search: #statFormatters
/**
 * Shared formatters for profile / creator fun-fact stats.
 */

export function formatCount(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return "0";
  return Math.trunc(x).toLocaleString("en-US");
}

export function formatFloat(n, digits = 2) {
  const x = Number(n);
  if (!Number.isFinite(x)) return "0";
  return x.toFixed(digits);
}

/** ratio in 0..1 ➔ percent string */
export function formatPercentRatio(r) {
  const x = Number(r);
  if (!Number.isFinite(x)) return "0%";
  return `${(x * 100).toFixed(2)}%`;
}

/**
 * Accuracy ratio (0..1) ➔ percent string that surfaces closeness to 100%.
 *
 * Normally rounds to the nearest `minDecimals` places (e.g. 0.985196 ➔ "98.52%").
 * Plain rounding hides near-perfect runs (e.g. 0.999962 ➔ "100.00%"), so for
 * those the integer part stays 99 and the fractional part shows every leading
 * 9 up to and including the first non-nine digit (truncated), e.g. "99.9996".
 *
 * @param {number} ratio accuracy fraction in [0, 1]
 * @param {{ minDecimals?: number, withPercent?: boolean }} [opts]
 *   minDecimals: minimum fractional digits always shown (default 2)
 *   withPercent: append a trailing "%" (default true)
 */
export function formatAccuracyRatio(ratio, { minDecimals = 2, withPercent = true } = {}) {
  const suffix = withPercent ? "%" : "";
  const x = Number(ratio);
  if (!Number.isFinite(x)) return `0${suffix}`;
  if (x >= 1) return `100${suffix}`;
  if (x <= 0) return `${(0).toFixed(minDecimals)}${suffix}`;

  // Inspect at high precision so float noise (e.g. 99.99 stored as 99.9899…)
  // is rounded away before we decide how to display.
  const INSPECT_DECIMALS = 12;
  const fixed = (x * 100).toFixed(INSPECT_DECIMALS);
  const [intPart, decRaw = ""] = fixed.split(".");

  // Rounding at INSPECT_DECIMALS may carry into 100 (e.g. 0.9999999999999).
  if (Number(intPart) >= 100) return `100${suffix}`;

  let leadingNines = 0;
  if (intPart === "99") {
    while (leadingNines < decRaw.length && decRaw[leadingNines] === "9") {
      leadingNines += 1;
    }
  }

  const rounded = Number(fixed).toFixed(minDecimals);
  // Keep consecutive-9s detail when normal rounding would show 100%, or when
  // the first minDecimals fractional digits are already all 9s (near-perfect).
  const needsNearPerfectDisplay =
    Number(rounded) >= 100 ||
    (intPart === "99" && leadingNines >= minDecimals);

  if (needsNearPerfectDisplay) {
    const keep = Math.min(INSPECT_DECIMALS, Math.max(minDecimals, leadingNines + 1));
    const decPart = decRaw.slice(0, keep).padEnd(keep, "0");
    return `${intPart}.${decPart}${suffix}`;
  }

  return `${rounded}${suffix}`;
}

export function formatDateIso(iso) {
  if (iso == null || iso === "") return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

/** milliseconds ➔ short human duration */
export function formatDurationMs(ms) {
  const s = Number(ms);
  if (!Number.isFinite(s) || s <= 0) return "0";
  const sec = s / 1000;
  if (sec < 60) return `${sec.toFixed(1)} s`;
  const min = Math.floor(sec / 60);
  const rem = sec - min * 60;
  if (min < 60) return `${min}m ${rem < 10 ? rem.toFixed(0) : Math.round(rem)}s`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}h ${m}m`;
}

/**
 * @param {Record<string, number>} map diffId string -> count
 * @param {Record<string, { name?: string; sortOrder?: number }>} difficultyDict
 * @returns {{ key: string, label: string, count: number }[]}
 */
export function difficultyBreakdownEntries(map, difficultyDict) {
  const entries = Object.entries(map || {}).map(([id, count]) => ({
    key: id,
    label: difficultyDict?.[id]?.name ?? `#${id}`,
    sortOrder: difficultyDict?.[id]?.sortOrder ?? 0,
    count: Number(count) || 0,
  }));
  entries.sort((a, b) => b.sortOrder - a.sortOrder || a.label.localeCompare(b.label));
  return entries;
}

/**
 * Special tiers drawn on the profile pie (Q, P0, Impossible, Unranked).
 * The bar chart drops these; the pie groups them as Spec.
 *
 * @param {{ type?: string; name?: string } | null | undefined} info
 */
function isProfileGraphSpecial(info) {
  if (info?.type !== "SPECIAL") return false;
  const name = info.name || "";
  return (
    name.includes("Q")
    || name.includes("P0")
    || name.includes("Impossible")
    || name.includes("Unranked")
  );
}

/**
 * Convert a fun-facts difficulty breakdown map into `DifficultyGraph` input data.
 *
 * Iterates over every PGU difficulty in `difficultyDict` (not just keys present
 * in `breakdownMap`) so the resulting series includes 0-count buckets and the
 * bar chart shows the complete PGU ladder without gaps. The same special tiers
 * are included for passes and levels so the pie can show a Spec. wedge.
 *
 * @param {Record<string, number>} breakdownMap diffId string -> count
 * @param {Record<string, { id?: number | string; name?: string; sortOrder?: number; type?: string }>} difficultyDict
 * @param {'passes' | 'levels'} mode
 */
export function toDifficultyGraphData(breakdownMap, difficultyDict, mode) {
  const isPasses = mode === "passes";
  const map = breakdownMap || {};
  return Object.entries(difficultyDict || {})
    .filter(([, info]) => info?.type === "PGU" || isProfileGraphSpecial(info))
    .map(([id, info]) => {
      const value = Number(map[id]) || 0;
      const rawName = info?.name || "";
      let name = rawName.includes("Q") ? rawName.split(" ")[0] : (info?.name ?? `#${id}`);
      if (rawName.includes("Impossible")) {
        name = "∞";
      }
      let sortOrder = rawName.includes("P0") ? -1 : info?.sortOrder;
      if (rawName.includes("Unranked")) {
        sortOrder = -2;
        name = "0";
      }
      return {
        id: Number(info?.id ?? id),
        name,
        type: info?.type,
        passCount: isPasses ? value : 0,
        levelCount: isPasses ? 0 : value,
        sortOrder,
      };
    })
    .sort((a, b) => a.sortOrder - b.sortOrder);
}
