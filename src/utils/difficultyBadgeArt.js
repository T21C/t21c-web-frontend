function numberedTiers(family, first, last) {
  return Array.from({ length: last - first + 1 }, (_, i) => family + (first + i));
}

export const difficultyBadgeRows = [
  ['P', numberedTiers('P', 1, 20)],
  ['G', numberedTiers('G', 1, 20)],
  ['U', numberedTiers('U', 1, 20)],
  ['GQ', numberedTiers('GQ', 0, 4)],
  ['UQ', numberedTiers('UQ', 0, 4)],
  ['special', ['P0', 'Censored', 'Qq', 'Impossible']],
];

const keys = new Map(difficultyBadgeRows.flatMap(([, tiers]) =>
  tiers.map(key => [key.toLowerCase(), key])));
const artStates = new Set(['regular', 'wf', 'pp', 'wfpp']);

export function difficultyBadgeKey(name) {
  if (typeof name !== 'string') return null;
  const label = name.trim().toLowerCase();
  // The site also shows range descriptions, e.g. "GQ1 (G5~G8)".
  const quantum = /^([gu]q[0-4]|qq)\s*\([^)]*\)$/.exec(label);
  return keys.get(quantum ? quantum[1] : label) ?? null;
}

// Measured on the original frames fitted into a unit square: disc diameter and
// vertical centre (defaults to 0.5). The wings are part of the frame bounds.
const discGeometry = {
  planetary: { wf: [.9091], pp: [.9091], wfpp: [.8946, .4995] },
  galactic: { wf: [.7583, .4648], pp: [.8], wfpp: [.6217, .4783] },
  universal: { wf: [.639, .4238], pp: [.5], wfpp: [.454, .4687] },
};

export function difficultyBadgeDisc(key, state) {
  if (state === 'locked' || state === 'clear') {
    // The plain quantum and P0 discs retain a small transparent margin.
    if (key === 'P0' || key === 'Qq' || /^[GU]Q/.test(key)) return [.965];
    return [1];
  }
  if (key.startsWith('G')) return discGeometry.galactic[state];
  if (key.startsWith('U') || key === 'Impossible') return discGeometry.universal[state];
  return discGeometry.planetary[state];
}

/** Public files are fetched only for the states shown on the player's grid. */
export function getDifficultyBadgeArt(key, state) {
  const difficulty = difficultyBadgeKey(key);
  if (!difficulty || typeof state !== 'string') return null;
  const style = state.toLowerCase();
  const variant = style === 'clear' || style === 'locked' ? 'regular' : style;
  if (!artStates.has(variant)) return null;
  const base = import.meta.env?.BASE_URL ?? '/';
  return `${base}badge-art/${variant}/${difficulty.toLowerCase()}.webp`;
}
