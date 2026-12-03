// eslint-disable-next-line import/extensions -- Node also loads this module directly in the matrix tests.
import { difficultyBadgeKey, difficultyBadgeRows } from '../../../utils/difficultyBadgeArt.js';

/** Group only the WF, PP and WFPP badge series returned for this player. */
export function buildDifficultyBadgeMatrix({ badges = [], difficulties = [], clearCounts = {} }) {
  const difficultyByKey = new Map();
  for (const difficulty of difficulties) {
    const key = difficultyBadgeKey(difficulty.name);
    if (key && (!difficultyByKey.has(key) || difficulty.type !== 'LEGACY')) {
      difficultyByKey.set(key, difficulty);
    }
  }

  const badgesByTier = new Map();
  const otherBadges = [];
  let historicalImpossible = false;
  for (const badge of badges) {
    if (badge.slug === 'im-possible' && badge.earned) historicalImpossible = true;
    const match = /^(wf|pp|wfpp)-([a-z0-9]+)$/.exec(badge.slug);
    const key = match && difficultyBadgeKey(match[2]);
    if (!key) {
      otherBadges.push(badge);
      continue;
    }
    const entry = badgesByTier.get(key) ?? { badges: [], wf: false, pp: false };
    entry.badges.push(badge);
    if (badge.earned && match[1] === 'wf') entry.wf = true;
    if (badge.earned && match[1] === 'pp') entry.pp = true;
    badgesByTier.set(key, entry);
  }

  return {
    rows: difficultyBadgeRows.map(([key, tiers]) => ({
      key,
      cells: tiers.flatMap(key => {
        const difficulty = difficultyByKey.get(key) ?? null;
        const clearCount = difficulty ? Number(clearCounts?.[difficulty.id]) || 0 : 0;
        const entry = badgesByTier.get(key);
        const earnedImpossible = key === 'Impossible' && (historicalImpossible || entry?.badges.some(badge => badge.earned));
        if (key === 'Impossible' && !earnedImpossible && clearCount <= 0) return [];
        // Earned badges can reflect a chart's previous difficulty, even when its current clear count is zero.
        let state = clearCount > 0 || earnedImpossible || entry?.wf ? 'clear' : 'locked';
        // Quantum tiers use the regular icon for a WF and upgrade only to PP.
        if (entry?.wf && !/^[GU]Q[0-4]$/.test(key)) state = entry.pp ? 'wfpp' : 'wf';
        else if (entry?.pp) state = 'pp';
        return { key, difficulty, clearCount, state, badges: entry?.badges ?? [] };
      }),
    })),
    otherBadges,
  };
}
