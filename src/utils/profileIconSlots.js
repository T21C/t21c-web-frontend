// tuf-search: #profileIconSlots
/**
 * Build ProfileHeader `iconSlots` for players (P/G/U + WF-based GQ/UQ) and creators (curation types).
 */

import { parseCurationFamilyTier } from "./curationTypeFamilies";

const PGU_REGEX = /^([PGUpgu])(\d{1,2})$/;
/** Live labels are `GQ1` or `GQ1 (G5~G8)` / `UQ2 (U9~U12)`. Bare Q is not GQ/UQ. */
const Q_DIFFICULTY_REGEX = /^(GQ|UQ)([0-4])(?:\s|\(|$)/i;

/** 1-based n in 1..20 ➔ Q tier 0..4 (four difficulties per bucket). */
export function pguNumberToQTier(n) {
  const num = Number(n);
  if (!Number.isFinite(num) || num < 1 || num > 20) return null;
  return Math.min(Math.floor((num - 1) / 4), 4);
}

function parsePguDifficultyName(name) {
  if (name == null || typeof name !== "string") return null;
  const m = String(name).trim().match(PGU_REGEX);
  if (!m) return null;
  const letter = m[1].toUpperCase();
  if (letter !== "P" && letter !== "G" && letter !== "U") return null;
  const n = parseInt(m[2], 10);
  if (!Number.isFinite(n) || n < 1 || n > 20) return null;
  return { letter, n };
}

/** @returns {{ letter: "G" | "U"; tier: number } | null} */
function parseQDifficultyName(name) {
  if (name == null || typeof name !== "string") return null;
  const m = String(name).trim().match(Q_DIFFICULTY_REGEX);
  if (!m) return null;
  const letter = m[1][0].toUpperCase();
  const tier = parseInt(m[2], 10);
  if ((letter !== "G" && letter !== "U") || !Number.isFinite(tier)) return null;
  return { letter, tier };
}

const ACHIEVEMENT_SLUG_REGEX = /^(wf|pp|wfpp)-([a-z0-9]+)$/;

/** First word of a difficulty name, lowercased (`GQ1 (G5~G8)` → `gq1`). */
function difficultyNameTokenLower(name) {
  return String(name || "").trim().split(/[\s(]/, 1)[0].toLowerCase();
}

/**
 * P/G/U band for a difficulty-grid frame.
 * Censored and P0 use P. Impossible and Qq use U: both are rerated off the
 * chart on clear, and Qq's only achievement badge is a pure perfect.
 * GQ/UQ follow the rated letter. Unranked has no frame.
 *
 * @param {string | null | undefined} name
 * @returns {"P" | "G" | "U" | null}
 */
export function difficultyFrameBand(name) {
  const token = String(name || "").trim().split(/[\s(]/, 1)[0];
  const lower = token.toLowerCase();
  if (lower === "censored" || lower === "p0") return "P";
  if (lower === "impossible" || lower === "qq") return "U";
  const pgu = parsePguDifficultyName(token);
  if (pgu) return pgu.letter;
  const q = parseQDifficultyName(name);
  if (q) return q.letter;
  return null;
}

function mergeAchievementKind(current, next) {
  if (next !== "wf" && next !== "pp" && next !== "wfpp") return current || null;
  if (!current || current === next) return next;
  return "wfpp";
}

function badgeCredit(badge) {
  const credit = Number(badge?.credit);
  return Number.isFinite(credit) && credit > 0 ? credit : 1;
}

/** @param {"wf" | "pp" | "wfpp"} kind @param {{ wf: number; pp: number } | undefined} credit */
function frameCreditForKind(kind, credit) {
  const wf = credit?.wf || 0;
  const pp = credit?.pp || 0;
  if (kind === "wf") return { wf, pp: 0 };
  if (kind === "pp") return { wf: 0, pp };
  return { wf, pp };
}

/**
 * Map difficulty id → frame kind plus the WF and PP counts that earned it.
 * GQ/UQ only take the PP frame, and only for a pass that is both the world's
 * first and the world's first pure perfect. Separate WF and PP clears, even
 * on the same rated rank, do not qualify. That pass is counted on the Q tier
 * of its current G/U rating, or on the GQ/UQ cell while the chart is still unrated.
 * Impossible and Qq use `wf-impossible`, `pp-impossible`, and `pp-qq`.
 * Those badges already resolved the difficulty at clear time.
 *
 * @param {Array<{ slug?: string; earned?: boolean; credit?: number }> | null | undefined} badges
 * @param {Array<{ id?: number | string; name?: string }> | Record<string, { id?: number | string; name?: string }> | null | undefined} difficulties
 * @param {Record<string, number> | object | null | undefined} [worldsFirstAndPpByDifficulty]
 *        `funFacts.worldsFirstAndPpByDifficulty`: passes with both flags on one clear.
 * @returns {Record<string, { kind: "wf" | "pp" | "wfpp"; wf: number; pp: number }>}
 */
export function difficultyAchievementKindById(badges, difficulties, worldsFirstAndPpByDifficulty) {
  /** @type {Record<string, "wf" | "pp" | "wfpp">} */
  const kindByToken = {};
  /** @type {Record<string, { wf: number; pp: number }>} */
  const creditByToken = {};
  for (const badge of Array.isArray(badges) ? badges : []) {
    if (!badge?.earned) continue;
    const match = String(badge.slug || "").trim().toLowerCase().match(ACHIEVEMENT_SLUG_REGEX);
    if (!match) continue;
    const kind = match[1];
    const token = match[2];
    kindByToken[token] = mergeAchievementKind(kindByToken[token], kind);
    if (!creditByToken[token]) creditByToken[token] = { wf: 0, pp: 0 };
    const credit = badgeCredit(badge);
    if (kind === "wf" || kind === "wfpp") creditByToken[token].wf += credit;
    if (kind === "pp" || kind === "wfpp") creditByToken[token].pp += credit;
  }

  const list = Array.isArray(difficulties)
    ? difficulties
    : difficulties && typeof difficulties === "object"
      ? Object.values(difficulties)
      : [];

  /** @type {Record<"G" | "U", Record<number, number | string>>} */
  const qIdByTier = { G: {}, U: {} };
  /** @type {Record<string, { kind: "wf" | "pp" | "wfpp"; wf: number; pp: number }>} */
  const byId = {};
  for (const d of list) {
    if (!d || d.id == null) continue;
    const qParsed = parseQDifficultyName(d.name);
    if (qParsed && qIdByTier[qParsed.letter][qParsed.tier] == null) {
      qIdByTier[qParsed.letter][qParsed.tier] = d.id;
    }

    const token = difficultyNameTokenLower(d.name);
    const kind = kindByToken[token];
    if (!kind || qParsed) continue;
    const credit = frameCreditForKind(kind, creditByToken[token]);
    byId[String(d.id)] = { kind, ...credit };
  }

  applySameClearWfPpToQuantum(byId, list, qIdByTier, worldsFirstAndPpByDifficulty);
  return byId;
}

/**
 * One clear that is both world's first and world's first pure perfect.
 * Rated G/U counts land on that letter's Q tier. A chart still on GQ/UQ
 * counts on that cell.
 *
 * @param {Record<string, { kind: "wf" | "pp" | "wfpp"; wf: number; pp: number }>} byId
 * @param {Array<{ id?: number | string; name?: string }>} list
 * @param {Record<"G" | "U", Record<number, number | string>>} qIdByTier
 * @param {Record<string, number> | object | null | undefined} worldsFirstAndPpByDifficulty
 */
function applySameClearWfPpToQuantum(byId, list, qIdByTier, worldsFirstAndPpByDifficulty) {
  const counts =
    worldsFirstAndPpByDifficulty && typeof worldsFirstAndPpByDifficulty === "object"
      ? worldsFirstAndPpByDifficulty
      : {};
  /** @type {Map<string, { id?: number | string; name?: string }>} */
  const byDiffId = new Map();
  for (const d of list) {
    if (!d || d.id == null) continue;
    byDiffId.set(String(d.id), d);
  }

  const addPp = (diffId, count) => {
    const key = String(diffId);
    const current = byId[key] ?? { kind: "pp", wf: 0, pp: 0 };
    current.kind = "pp";
    current.wf = 0;
    current.pp += count;
    byId[key] = current;
  };

  for (const [diffIdKey, raw] of Object.entries(counts)) {
    const count = Number(raw) || 0;
    if (count <= 0) continue;
    const d = byDiffId.get(String(diffIdKey));
    if (!d) continue;
    const rated = parsePguDifficultyName(d.name);
    if (rated && (rated.letter === "G" || rated.letter === "U")) {
      const tier = pguNumberToQTier(rated.n);
      const qId = tier == null ? null : qIdByTier[rated.letter][tier];
      if (qId != null) addPp(qId, count);
      continue;
    }
    if (parseQDifficultyName(d.name)) addPp(d.id, count);
  }
}

function emptyQTierState() {
  return { tier: -1, wfCount: 0, maxNInTier: 0, diffId: null };
}

function applyRatedPguWf(state, tier, n, wfCount, diffIdKey) {
  if (tier > state.tier) {
    return { tier, wfCount, maxNInTier: n, diffId: diffIdKey };
  }
  if (tier === state.tier) {
    const next = { ...state, wfCount: state.wfCount + wfCount };
    if (n > state.maxNInTier) {
      next.maxNInTier = n;
      next.diffId = diffIdKey;
    }
    return next;
  }
  return state;
}

function applyUnratedQWf(state, tier, wfCount, diffIdKey) {
  if (tier > state.tier) {
    return { tier, wfCount, maxNInTier: 0, diffId: diffIdKey };
  }
  if (tier === state.tier) {
    const next = { ...state, wfCount: state.wfCount + wfCount };
    if (state.diffId == null) next.diffId = diffIdKey;
    return next;
  }
  return state;
}

/**
 * World's firsts rolled into GQ0–4 / UQ0–4.
 * Rated G/U levels use the same four-rank buckets as {@link pguNumberToQTier}.
 * A pass still on GQ/UQ counts toward that tier until the level is rated onto G/U,
 * so the tier total does not jump when rating finishes.
 *
 * @param {Record<string, number> | object | null | undefined} worldsFirstByDifficulty
 * @param {Record<string, { name?: string; id?: number | string }>} difficultyDict
 */
function rollupQTierWorldsFirsts(worldsFirstByDifficulty, difficultyDict) {
  const dict = difficultyDict && typeof difficultyDict === "object" ? difficultyDict : {};
  const wfs =
    worldsFirstByDifficulty && typeof worldsFirstByDifficulty === "object"
      ? worldsFirstByDifficulty
      : {};

  /** @type {Record<"G" | "U", Record<number, number | string>>} */
  const qIdByTier = { G: {}, U: {} };
  for (const d of Object.values(dict)) {
    if (!d || typeof d !== "object") continue;
    const parsed = parseQDifficultyName(d.name);
    if (!parsed || d.id == null) continue;
    if (qIdByTier[parsed.letter][parsed.tier] == null) {
      qIdByTier[parsed.letter][parsed.tier] = d.id;
    }
  }

  let gqState = emptyQTierState();
  let uqState = emptyQTierState();
  /** @type {Record<string, number>} */
  const countsByQDifficultyId = {};

  const addTierCount = (letter, tier, wfCount) => {
    const qId = qIdByTier[letter]?.[tier];
    if (qId == null) return;
    const key = String(qId);
    countsByQDifficultyId[key] = (countsByQDifficultyId[key] || 0) + wfCount;
  };

  for (const [diffIdKey, rawCount] of Object.entries(wfs)) {
    const wfCount = Number(rawCount) || 0;
    if (wfCount <= 0) continue;
    const name = getDifficultyEntry(dict, diffIdKey)?.name;

    const parsed = parsePguDifficultyName(name);
    if (parsed && (parsed.letter === "G" || parsed.letter === "U")) {
      const tier = pguNumberToQTier(parsed.n);
      if (tier == null) continue;
      addTierCount(parsed.letter, tier, wfCount);
      const apply = (state) => applyRatedPguWf(state, tier, parsed.n, wfCount, diffIdKey);
      if (parsed.letter === "G") gqState = apply(gqState);
      else uqState = apply(uqState);
      continue;
    }

    const qParsed = parseQDifficultyName(name);
    if (!qParsed) continue;
    addTierCount(qParsed.letter, qParsed.tier, wfCount);
    const apply = (state) => applyUnratedQWf(state, qParsed.tier, wfCount, diffIdKey);
    if (qParsed.letter === "G") gqState = apply(gqState);
    else uqState = apply(uqState);
  }

  return { gqState, uqState, countsByQDifficultyId };
}

/**
 * P/G/U cells keep unique-level clears. GQ/UQ cells show world's firsts on
 * already-rated G/U levels in that tier, plus world's firsts still on the
 * GQ/UQ difficulty while the level is being rated.
 *
 * @param {Record<string, number> | object | null | undefined} clearsByDifficulty
 * @param {Record<string, number> | object | null | undefined} worldsFirstByDifficulty
 * @param {Record<string, { name?: string; id?: number | string }>} difficultyDict
 * @param {Record<string, number> | object | null | undefined} [historicalClearsByDifficulty]
 *        Badge `difficultyProgress.clearsByDifficulty`. Impossible and Qq are
 *        rerated as soon as they are cleared, so funFacts only has the
 *        destination difficulty. This map already walked that rerate history.
 * @param {Array<{ slug?: string; earned?: boolean; credit?: number }> | null | undefined} [badges]
 *        Earned `wf`/`pp` credits are a floor. A stored proof can count a clear
 *        the rerate walk no longer sees.
 * @returns {Record<string, number>}
 */
export function profileDifficultyClearCounts(
  clearsByDifficulty,
  worldsFirstByDifficulty,
  difficultyDict,
  historicalClearsByDifficulty,
  badges,
) {
  const clears =
    clearsByDifficulty && typeof clearsByDifficulty === "object"
      ? { ...clearsByDifficulty }
      : {};
  const { countsByQDifficultyId } = rollupQTierWorldsFirsts(
    worldsFirstByDifficulty,
    difficultyDict,
  );
  for (const [diffId, count] of Object.entries(countsByQDifficultyId)) {
    if (count > 0) clears[diffId] = count;
  }
  applyReratedSpecialClears(clears, difficultyDict, historicalClearsByDifficulty, badges);
  return clears;
}

/** Impossible and Qq. Matched on the difficulty name, not the current chart. */
function isReratedSpecialToken(token) {
  return token === "impossible" || token === "qq";
}

function reratedSpecialBadgeCreditByToken(badges) {
  /** @type {Record<string, number>} */
  const byToken = {};
  for (const badge of Array.isArray(badges) ? badges : []) {
    if (!badge?.earned) continue;
    const match = String(badge.slug || "").trim().toLowerCase().match(ACHIEVEMENT_SLUG_REGEX);
    if (!match || !isReratedSpecialToken(match[2])) continue;
    const credit = Number(badge.credit);
    const count = Number.isFinite(credit) && credit > 0 ? credit : 1;
    byToken[match[2]] = Math.max(byToken[match[2]] || 0, count);
  }
  return byToken;
}

function applyReratedSpecialClears(clears, difficultyDict, historicalClears, badges) {
  const creditByToken = reratedSpecialBadgeCreditByToken(badges);
  const history = historicalClears && typeof historicalClears === "object" ? historicalClears : null;
  if (!history && Object.keys(creditByToken).length === 0) return;
  const dict = difficultyDict && typeof difficultyDict === "object" ? difficultyDict : {};
  for (const d of Object.values(dict)) {
    if (!d || d.id == null) continue;
    const token = difficultyNameTokenLower(d.name);
    if (!isReratedSpecialToken(token)) continue;
    const key = String(d.id);
    let count = 0;
    if (history) {
      const raw = history[key] ?? history[d.id];
      const historical = Number(raw);
      if (Number.isFinite(historical) && historical > 0) count = historical;
    }
    const credit = creditByToken[token] || 0;
    if (credit > count) count = credit;
    if (count > 0) clears[key] = count;
  }
}

function getDifficultyEntry(difficultyDict, diffId) {
  if (diffId == null) return null;
  const d = difficultyDict?.[diffId] ?? difficultyDict?.[String(diffId)];
  return d || null;
}

function difficultyIconUrl(difficultyDict, diffId) {
  const icon = getDifficultyEntry(difficultyDict, diffId)?.icon;
  return icon || undefined;
}

function emptyPguSlot(key, label) {
  return {
    key,
    letter: label,
    count: "—",
    badge: 0,
    title: `${label}: no clears`,
  };
}

function emptyQSlot(key, label) {
  return {
    key,
    letter: label,
    count: "—",
    badge: 0,
    title: `${label}: no WF clears in range`,
  };
}

/**
 * Build player PGU + GQ/UQ icon slots from pre-aggregated maps rather than
 * the raw passes array. Moving this off the client-side passes list means
 * the profile page can paginate passes server-side without losing the
 * summary icons. GQ/UQ badges count world's firsts on rated G/U levels in the
 * top tier and world's firsts still on that GQ/UQ difficulty.
 *
 * @param {{
 *   clearsByDifficulty?: Record<string, number> | null;
 *   worldsFirstByDifficulty?: Record<string, number> | null;
 * } | null | undefined} aggregates
 *        Pass `funFacts.clearsByDifficultyNoDupes` as `clearsByDifficulty` for unique-level clear counts.
 * @param {Record<string, { name?: string; icon?: string | null; id?: number | string }>} difficultyDict
 */
export function buildPlayerIconSlots(aggregates, difficultyDict) {
  const dict = difficultyDict && typeof difficultyDict === "object" ? difficultyDict : {};
  const clears = aggregates?.clearsByDifficulty && typeof aggregates.clearsByDifficulty === "object"
    ? aggregates.clearsByDifficulty
    : {};

  /** @type {Record<"P"|"G"|"U", { maxN: number; clearsAtMax: number; diffId: number | string | null }>} */
  const pguStats = {
    P: { maxN: 0, clearsAtMax: 0, diffId: null },
    G: { maxN: 0, clearsAtMax: 0, diffId: null },
    U: { maxN: 0, clearsAtMax: 0, diffId: null },
  };
  const { gqState, uqState } = rollupQTierWorldsFirsts(
    aggregates?.worldsFirstByDifficulty,
    dict,
  );

  for (const [diffIdKey, rawCount] of Object.entries(clears)) {
    const count = Number(rawCount) || 0;
    if (count <= 0) continue;
    const name = getDifficultyEntry(dict, diffIdKey)?.name;
    const parsed = parsePguDifficultyName(name);
    if (!parsed) continue;

    const { letter, n } = parsed;
    const st = pguStats[letter];
    if (n > st.maxN) {
      st.maxN = n;
      st.clearsAtMax = count;
      st.diffId = diffIdKey;
    } else if (n === st.maxN) {
      st.clearsAtMax += count;
    }
  }

  const pSlot =
    pguStats.P.maxN > 0
      ? {
          key: "p",
          letter: "P",
          diffId: pguStats.P.diffId,
          iconUrl: difficultyIconUrl(dict, pguStats.P.diffId),
          count: String(pguStats.P.maxN),
          badge: pguStats.P.clearsAtMax,
          title: `Top P clear: P${pguStats.P.maxN} (${pguStats.P.clearsAtMax} pass(es) at that difficulty)`,
        }
      : emptyPguSlot("p", "P");

  const gSlot =
    pguStats.G.maxN > 0
      ? {
          key: "g",
          letter: "G",
          diffId: pguStats.G.diffId,
          iconUrl: difficultyIconUrl(dict, pguStats.G.diffId),
          count: String(pguStats.G.maxN),
          badge: pguStats.G.clearsAtMax,
          title: `Top G clear: G${pguStats.G.maxN} (${pguStats.G.clearsAtMax} pass(es) at that difficulty)`,
        }
      : emptyPguSlot("g", "G");

  const uSlot =
    pguStats.U.maxN > 0
      ? {
          key: "u",
          letter: "U",
          diffId: pguStats.U.diffId,
          iconUrl: difficultyIconUrl(dict, pguStats.U.diffId),
          count: String(pguStats.U.maxN),
          badge: pguStats.U.clearsAtMax,
          title: `Top U clear: U${pguStats.U.maxN} (${pguStats.U.clearsAtMax} pass(es) at that difficulty)`,
        }
      : emptyPguSlot("u", "U");

  const gqSlot =
    gqState.tier >= 0
      ? {
          key: "gq",
          letter: "GQ",
          diffId: gqState.diffId,
          iconUrl: difficultyIconUrl(dict, Object.values(dict).find((d) => d?.name?.startsWith(`GQ${gqState.tier}`))?.id),
          count: String(gqState.tier),
          badge: gqState.wfCount,
          title: `Top GQ tier from WF clears: GQ${gqState.tier} (${gqState.wfCount} WF pass(es) in that tier)`,
        }
      : emptyQSlot("gq", "GQ");

  const uqSlot =
    uqState.tier >= 0
      ? {
          key: "uq",
          letter: "UQ",
          diffId: uqState.diffId,
          iconUrl: difficultyIconUrl(dict, Object.values(dict).find((d) => d?.name?.startsWith(`UQ${uqState.tier}`))?.id),
          count: String(uqState.tier),
          badge: uqState.wfCount,
          title: `Top UQ tier from WF clears: UQ${uqState.tier} (${uqState.wfCount} WF pass(es) in that tier)`,
        }
      : emptyQSlot("uq", "UQ");

  return [pSlot, gSlot, uSlot, gqSlot, uqSlot];
}

const CREATOR_SLOT_FAMILIES = ["C", "V", "O", "H"];

function tierDisplayCap(letter) {
  return letter === "H" ? 2 : 3;
}

function iconUrlForCurationType(type) {
  const rawIcon = type?.icon ?? null;
  return rawIcon || undefined;
}

/**
 * Normalize saved display ids: unique positive numeric ids, max 5, order preserved.
 * @param {unknown} displayIds
 * @returns {number[]}
 */
function normalizeDisplayCurationTypeIds(displayIds) {
  if (!Array.isArray(displayIds)) return [];
  const out = [];
  const seen = new Set();
  for (const x of displayIds) {
    const id = Number(x);
    if (!Number.isFinite(id) || id <= 0 || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= 5) break;
  }
  return out;
}

/** @param {{ id: number; cnt: number; type: object; name: string; tier?: number }[]} list */
function sortFamilyEntriesByTierDesc(list) {
  return [...list].sort((a, b) => b.tier - a.tier || b.cnt - a.cnt || a.id - b.id);
}

function slotFromFamilyEntry(entry, fam, idx) {
  const cap = tierDisplayCap(fam);
  const shownTier = Math.min(entry.tier, cap);
  const badge = entry.cnt;
  const letter = `${fam}${shownTier}`;
  const title = `${entry.name} · ${badge} level(s)`;
  return {
    key: `creator_slot_${fam}_${entry.id}_${idx}`,
    curationTypeId: entry.id,
    letter,
    iconUrl: iconUrlForCurationType(entry.type),
    count: "",
    badge,
    title,
    tooltip: title,
  };
}

function slotFromMiscEntry(m, idx) {
  const shortLetter = m.name.length <= 3 ? m.name : m.name.slice(0, 2);
  const title = `${m.name} · ${m.cnt} level(s)`;
  return {
    key: `creator_misc_${m.id}_${idx}`,
    curationTypeId: m.id,
    letter: shortLetter,
    iconUrl: iconUrlForCurationType(m.type),
    count: "",
    badge: m.cnt,
    title,
    tooltip: title,
  };
}

/**
 * @param {Record<string, number>} counts
 * @param {Record<number, object>} dict
 */
function buildCreatorCountEntries(counts, dict) {
  return Object.entries(counts)
    .map(([idStr, cnt]) => {
      const id = Number(idStr);
      const c = Number(cnt) || 0;
      const type = dict[id];
      return { id, cnt: c, type, name: type?.name ?? "" };
    })
    .filter((e) => e.cnt > 0 && e.type && e.name);
}

/**
 * Single C➔V➔O➔H lap: at most one remainder dequeue per family (next eligible in that family’s queue).
 * @param {object[]} slots
 * @param {Set<number>} used
 * @param {Record<string, { id: number; cnt: number; type: object; name: string; tier: number }[]>} remainderQueues
 * @param {number} max
 */
function padCreatorFamilyRoundRobinOneLap(slots, used, remainderQueues, max) {
  for (const fam of CREATOR_SLOT_FAMILIES) {
    if (slots.length >= max) return;
    const q = remainderQueues[fam];
    if (!q?.length) continue;
    while (q.length > 0 && slots.length < max) {
      const entry = q[0];
      if (used.has(entry.id)) {
        q.shift();
        continue;
      }
      q.shift();
      used.add(entry.id);
      slots.push(slotFromFamilyEntry(entry, fam, 900 + slots.length));
      break;
    }
  }
}

/**
 * Round-robin C/V/O/H remainders: repeat laps until a full lap adds nothing or `slots.length >= max`.
 * @param {object[]} slots
 * @param {Set<number>} used
 * @param {Record<string, { id: number; cnt: number; type: object; name: string; tier: number }[]>} remainderQueues
 * @param {number} max
 */
function padCreatorFamilyRoundRobin(slots, used, remainderQueues, max) {
  while (slots.length < max) {
    const n = slots.length;
    padCreatorFamilyRoundRobinOneLap(slots, used, remainderQueues, max);
    if (slots.length === n) break;
  }
}

/**
 * After primaries (one best per C/V/O/H): all non-family (misc) types that fit, then only if
 * slots remain, round-robin family remainders. Does not take a family remainder lap before misc
 * (avoids e.g. C1 in slot 5 when a misc type should appear next).
 * @param {object[]} slots
 * @param {Set<number>} used
 * @param {Record<string, { id: number; cnt: number; type: object; name: string; tier: number }[]>} remainderQueues
 * @param {{ id: number; cnt: number; type: object; name: string }[]} miscSorted
 * @param {number} max
 */
function padCreatorSlotsAutomatic(slots, used, remainderQueues, miscSorted, max) {
  const pushMiscIfRoom = (entry, idxBase) => {
    if (slots.length >= max || used.has(entry.id)) return;
    used.add(entry.id);
    slots.push(slotFromMiscEntry(entry, idxBase + slots.length));
  };

  for (const entry of miscSorted) {
    if (slots.length >= max) break;
    pushMiscIfRoom(entry, 800);
  }

  padCreatorFamilyRoundRobin(slots, used, remainderQueues, max);
}

/**
 * Up to five header slots for creators.
 * When `displayCurationTypeIds` is non-empty: slots match that list in order only (badge 0 if no counts); no extra fill.
 * When empty (no badges selected): best per family C, V, O, H (one CVOH cycle), then all misc that fit,
 * then round-robin family remainders only for remaining slots — up to five slots.
 * @param {Record<string, number> | null | undefined} curationTypeCounts
 * @param {Record<number, { id?: number; name?: string; icon?: string | null; color?: string }>} curationTypesDict
 * @param {unknown[] | null | undefined} displayCurationTypeIds — manual header badge order; if empty, use automatic layout
 */
export function buildCreatorIconSlots(curationTypeCounts, curationTypesDict, displayCurationTypeIds) {
  const counts = curationTypeCounts && typeof curationTypeCounts === "object" ? curationTypeCounts : {};
  const dict = curationTypesDict && typeof curationTypesDict === "object" ? curationTypesDict : {};

  const manualIds = normalizeDisplayCurationTypeIds(displayCurationTypeIds);
  if (manualIds.length > 0) {
    return manualIds.map((typeId, idx) => {
      const cnt = Number(counts[String(typeId)] ?? counts[typeId] ?? 0) || 0;
      const type = dict[typeId];
      const name = type?.name ?? `#${typeId}`;
      const shortLetter = name.length <= 3 ? name : name.slice(0, 2);
      const title = `${name} · ${cnt} level(s)`;
      return {
        key: `ct_${typeId}_${idx}`,
        curationTypeId: typeId,
        letter: shortLetter,
        iconUrl: iconUrlForCurationType(type),
        count: "",
        badge: cnt,
        title,
        tooltip: title,
      };
    });
  }

  const entries = buildCreatorCountEntries(counts, dict);

  /** @type {Record<string, typeof entries>} */
  const byFamily = { C: [], V: [], O: [], H: [] };
  const misc = [];
  for (const e of entries) {
    const parsed = parseCurationFamilyTier(e.name);
    if (!parsed) {
      misc.push(e);
      continue;
    }
    byFamily[parsed.letter].push({ ...e, tier: parsed.tier });
  }

  misc.sort((a, b) => b.cnt - a.cnt || a.id - b.id);

  const slots = [];
  const primaryIdByFamily = /** @type {Record<string, number | undefined>} */ ({});

  for (const fam of CREATOR_SLOT_FAMILIES) {
    const list = byFamily[fam];
    if (!list.length) continue;

    const entry = list.reduce((best, x) => {
      if (x.tier > best.tier) return x;
      if (x.tier === best.tier && x.cnt > best.cnt) return x;
      return best;
    }, list[0]);
    primaryIdByFamily[fam] = entry.id;
    slots.push(slotFromFamilyEntry(entry, fam, slots.length));
  }

  const used = new Set(slots.map((s) => s.curationTypeId));

  /** @type {Record<string, { id: number; cnt: number; type: object; name: string; tier: number }[]>} */
  const remainderQueues = { C: [], V: [], O: [], H: [] };
  for (const fam of CREATOR_SLOT_FAMILIES) {
    const pid = primaryIdByFamily[fam];
    for (const e of sortFamilyEntriesByTierDesc(byFamily[fam])) {
      if (pid != null && e.id === pid) continue;
      remainderQueues[fam].push(e);
    }
  }

  padCreatorSlotsAutomatic(slots, used, remainderQueues, misc, 5);
  return slots.slice(0, 5);
}
