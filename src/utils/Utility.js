// tuf-search: #Utility #utils — shared client helpers
import { CDN_RECOGNITION_BASES } from '@/config/env';

const DIFFICULTY_LEVELS = {
  'P': { base: 0, max: 20 },    // P1-P20
  'G': { base: 20, max: 20 },   // G1-G10 (values 21-30)
  'U': { base: 40, max: 20 },   // U1-U10 (values 31-40)
};

// Special ratings that can override if they appear 4 or more times (2 for community)
const SPECIAL_RATINGS = new Set([
  'Qq', 'Q0', 'Q1', 'Q2', 'Q3', 'Q4', 
  'Bus', 'Grande', 'MA', 'MP', '-21', '-2', '0', 'Impossible', 'Censored'
]);

export function trimString(str, maxLength = 40) {
  if (!str) return '';
  return str.length > maxLength ? str.substring(0, maxLength - 3) + '...' : str;
}

/** Truncates at maxLength chars then appends "..." (unlike trimString, which fits within maxLength including ellipsis). */
export function truncateString(str, maxLength) {
  if (!str) return '';
  return str.length > maxLength ? `${str.substring(0, maxLength)}...` : str;
}

export function getRatingValue(rating) {
  if (!rating || typeof rating !== 'string') return null;
  
  // Check for special ratings first
  if (SPECIAL_RATINGS.has(rating)) {
    return rating;
  }

  const prefix = rating.charAt(0).toUpperCase();
  const number = parseInt(rating.slice(1));
  
  if (!DIFFICULTY_LEVELS[prefix] || isNaN(number)) return null;
  return DIFFICULTY_LEVELS[prefix].base + number;
}

export function getValueAsRating(value) {
  if (value === null || isNaN(value)) return null;
  
  // Find the appropriate difficulty level
  for (const [prefix, level] of Object.entries(DIFFICULTY_LEVELS)) {
    if (value > level.base && value <= level.base + level.max) {
      return `${prefix}${value - level.base}`;
    }
  }
  return null;
}

export function calculateRatingValue(rating, isCommunity = false) {
  // If not a string, return null
  if (typeof rating !== 'string' || rating === "") return null;
  
  // Clean the input
  const cleanRating = rating.trim().toUpperCase().replace(/ /g, '');
  
  // Handle special ratings first
  if (SPECIAL_RATINGS.has(cleanRating)) {
    return cleanRating;
  }
  
  // Check if it's a range (contains hyphen)
  if (cleanRating.includes('-') || cleanRating.includes('~')) {
    const [start, end] = cleanRating.split(/[-~]/);
    // Validate both parts exist
    if (!start || !end) return null;
    
    const startPrefix = start.charAt(0);
    // Convert both ratings to numeric values
    if (/[PGUpgu]/.test(startPrefix) && /^\d+/.test(end)) {
      const startValue = getRatingValue(start);
      const endValue = getRatingValue(startPrefix + end);
      if (startValue === null || endValue === null) return null;
      if (startValue > endValue) return null;
      const avg = Math.round((startValue + endValue) / 2);
      return getValueAsRating(avg);
    };

    const startValue = getRatingValue(start);
    const endValue = getRatingValue(end);
    
    // Validate conversion
    if (startValue === null || endValue === null) return null;
    if (startValue > endValue) return null;
    
    // Calculate average and convert back to rating
    const avg = Math.round((startValue + endValue) / 2);
    return getValueAsRating(avg);
  }
  
  // If not a range, normalize and return the rating
  const prefix = cleanRating.charAt(0);
  const number = parseInt(cleanRating.slice(1));
  
  if (!DIFFICULTY_LEVELS[prefix] || isNaN(number)) {
    return null;
  }
  
  return cleanRating;
}

export function validateFeelingRating(value, range = true) {
    // Base patterns
    const numbers = {
        single: '[1-9]',
        teens: '1[0-9]',
        twenty: '20'
    };
    
    const prefixes = '[PGUpgu]';
    
    // Build PGU patterns
    const pguPatterns = [
        `${prefixes}${numbers.single}`,
        `${prefixes}${numbers.teens}`,
        `${prefixes}${numbers.twenty}`
    ];
    const pguRegex = `(${pguPatterns.join('|')})`;
    
    // Build extended PGU pattern
    const numberPattern = `(${numbers.single}|${numbers.teens}|${numbers.twenty})`;
    const pguExtendedRegex = `${prefixes}${numberPattern}((-|~)${numberPattern})?`;
    
    // Build range pattern
    const rangeRegex = `${pguRegex}(~|-)${pguRegex}`;
    
    // Legacy patterns
    const legacyNumbers = [
        '([1-9]|1[0-7])',
        '(1[8-9]\\+?)',
        '(20(\\.[0-9])?\\+?)',
        '(21(\\.[0-4])?\\+?)'
    ];
    const legacyRegex = `^(${legacyNumbers.join('|')})$`;
    const legacyRange = `(${legacyNumbers.join('|')})(~|-)(${legacyNumbers.join('|')})$`;
    
    // Q-diff patterns
    const qDiff = '[qQ][2-4](\\+)?';
    const qDiffRange = `(${qDiff}(~|-)${qDiff})`;
    
    // Special patterns


    const extras = ['-2', '-21', 'Marathon', 'MA', 'Impossible', 'Censored', 'P0'];
    const extrasRegex = extras.join('$|^');
    
    // Combine all patterns based on range flag
    const patterns = [
        '^$',
        `^${pguRegex}$`,
        `^${legacyRegex}$`,
        `^${extrasRegex}$`,
        `^${qDiff}$`,
        range ? `^${pguExtendedRegex}$` : '',
        range ? `^${rangeRegex}$` : '',
        range ? `^${legacyRange}$` : '',
        range ? `^${qDiffRange}$` : '',
    ].filter(Boolean); // Remove empty strings
    
    const regex = new RegExp(patterns.join('|'));
    return regex.test(value);
}

export function validateSpeed(value) {
    // Matches empty string or numbers >= 1.0
    const regex = /^$|^[1-9]\d*(\.\d+)?$|^1\.0+$/;
    return regex.test(value);
}

export function validateNumber ( value){
    const regex = new RegExp("^\\d+$")
    return regex.test(value)
}

export function normalizeKeyCount(raw) {
  if (raw === null || raw === undefined || raw === '') {
    return null;
  }
  const n = typeof raw === 'number' ? raw : parseInt(String(raw), 10);
  if (!Number.isFinite(n) || n <= 0) {
    return null;
  }
  return n;
}

/** Pass submissions require keyCount only on UQ0–UQ4 and U1–U20 levels. */
export function difficultyRequiresPassKeyCount(difficultyName) {
  if (!difficultyName || typeof difficultyName !== 'string') {
    return false;
  }
  if (/^UQ[0-4]$/.test(difficultyName)) {
    return true;
  }
  const uMatch = difficultyName.match(/^U(\d+)$/);
  if (!uMatch) {
    return false;
  }
  const tier = parseInt(uMatch[1], 10);
  return tier >= 1 && tier <= 20;
}

/** @returns {'keyCount'|'12k'|'16k'|null} */
export function getPassKeycountBadgeType(pass) {
  const count = normalizeKeyCount(pass?.keyCount);
  if (count != null) {
    return 'keyCount';
  }
  if (pass?.is16K) {
    return '16k';
  }
  if (pass?.is12K) {
    return '12k';
  }
  return null;
}

export function getPassKeycountBadgeValue(pass) {
  const type = getPassKeycountBadgeType(pass);
  if (type === 'keyCount') {
    return normalizeKeyCount(pass.keyCount);
  }
  return null;
}
export function clampFloat(value, maxDecimals = 2) {
  if (value === null || value === undefined) return "1.0";
  return parseFloat(Number(value).toFixed(maxDecimals)).toString();
}

export  function formatScore(score) {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(score);
  }

export function compareLevelCreditOrder(a, b) {
  const ao = Number(a?.sortOrder);
  const bo = Number(b?.sortOrder);
  const aOk = Number.isFinite(ao);
  const bOk = Number.isFinite(bo);
  if (aOk && bOk && ao !== bo) return ao - bo;
  if (aOk !== bOk) return aOk ? -1 : 1;
  return 0;
}

export function sortLevelCredits(credits) {
  if (!Array.isArray(credits)) return [];
  return credits
    .map((credit, index) => ({ credit, index }))
    .sort((a, b) => {
      const byOrder = compareLevelCreditOrder(a.credit, b.credit);
      return byOrder !== 0 ? byOrder : a.index - b.index;
    })
    .map(({ credit }) => credit);
}
  
function trimmedDisplayText(value) {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Team label from any shape the API uses.
 * A non-empty name always wins over charter/vfx credit formatting.
 */
export function creatorTeamLabel(level) {
  if (!level) return "";
  const direct = level.team;
  const fromTeam = typeof direct === "string"
    ? direct
    : (direct && typeof direct === "object" ? direct.name : "");
  return trimmedDisplayText(fromTeam)
    || trimmedDisplayText(level.teamObject?.name)
    || trimmedDisplayText(level.teamName);
}

export function formatCreatorDisplay (level) {
    if (!level) return "";

    const team = creatorTeamLabel(level);
    if (team) return team;

    const sortedCredits = sortLevelCredits(level.levelCredits);
    // If no credits, fall back to creator field
    if (sortedCredits.length === 0) {
      return "No credits";
    }

    // Group credits by role, preserving sortOrder within each role
    const creditsByRole = sortedCredits.reduce((acc, credit) => {
      const role = String(credit?.role ?? "").toLowerCase();
      if (!role || !acc) return acc;
      if (!acc[role]) {
        acc[role] = [];
      }
      const creatorName = credit.creator?.aliases?.length > 0 
        ? credit.creator.aliases[0]
        : credit.creator?.name;
      if (creatorName) acc[role].push(creatorName);
      return acc;
    }, {});

    const charters = creditsByRole['charter'] || [];
    const vfxers = creditsByRole['vfxer'] || [];
    const primaryCount = charters.length + vfxers.length;

    const formatRoleList = (names) => {
      if (names.length === 1) return names[0];
      if (names.length === 2) return `${names[0]} & ${names[1]}`;
      return `${names[0]} & ${names.length - 1} more`;
    };

    // Handle different cases based on number of charter/vfxer credits
    if (primaryCount >= 3) {
      const parts = [];
      if (charters.length > 0) parts.push(formatRoleList(charters));
      if (vfxers.length > 0) parts.push(formatRoleList(vfxers));
      return parts.join(' | ');
    } else if (primaryCount === 2) {
      if (charters.length === 2) {
        return `${charters[0]} & ${charters[1]}`;
      }
      if (vfxers.length === 2) {
        return `${vfxers[0]} & ${vfxers[1]}`;
      }
      if (charters.length === 1 && vfxers.length === 1) {
        return `${charters[0]} | ${vfxers[0]}`;
      }
    }

    return charters[0] || vfxers[0] || "No credits";
  }

export function isContributingCreditRole(role) {
  const normalized = String(role ?? "").toLowerCase();
  return normalized === "charter" || normalized === "vfxer";
}

export function contributingCreditCount(credits) {
  if (!Array.isArray(credits)) return 0;
  return credits.filter((credit) => isContributingCreditRole(credit?.role)).length;
}


  export function gaussianRandom(mean=0, stdev=1) {
    const u = 1 - Math.random(); // Converting [0,1) to (0,1]
    const v = Math.random();
    const z = Math.sqrt( -2.0 * Math.log( u ) ) * Math.cos( 2.0 * Math.PI * v );
    // Transform to the desired mean and standard deviation:
    return z * stdev + mean;
}

/**
 * Creates a probability-based event system
 * @param {Object} events - Object containing event names and their probabilities (0-100)
 * @returns {string|null} - Returns the triggered event name or null if no event triggered
 * @example
 * const events = {
 *   'eventA': 5,  // 5% chance
 *   'eventB': 10, // 10% chance
 *   'eventC': 15  // 15% chance
 * };
 * const result = triggerEvent(events);
 */
export function triggerEvent(events) {
  // Generate random number between 0 and 100
  const roll = Math.random() * 100;
  let cumulativeProbability = 0;

  // Check each event in order
  for (const [eventName, probability] of Object.entries(events)) {
    cumulativeProbability += probability;
    if (roll < cumulativeProbability) {
      return eventName;
    }
  }

  // No event triggered
  return null;
}

/**
 * Creates a reusable event system with predefined events
 * @param {Object} events - Object containing event names and their probabilities
 * @returns {Function} - Function that can be called to trigger events
 * @example
 * const eventSystem = createEventSystem({
 *   'eventA': 5,
 *   'eventB': 10
 * });
 * const result = eventSystem(); // Returns triggered event or null
 */
export function createEventSystem(events) {
  // Validate probabilities sum to 100 or less
  const totalProbability = Object.values(events).reduce((sum, prob) => sum + prob, 0);
  if (totalProbability > 100) {
    throw new Error('Total probability cannot exceed 100%');
  }

  return () => triggerEvent(events);
}

/**
 * Filters difficulties based on user's top difficulty for rating restrictions
 * @param {Array} difficulties - Array of all difficulties
 * @param {Object} user - User object with player and topDiff
 * @returns {Array} Filtered difficulties that the user can rate
 */
export const filterDifficultiesByUserTopDiff = (difficulties, user) => {
  if (!difficulties || !user?.player?.stats?.topDiffId) {
    return difficulties;
  }

  const userTopDiff = user.player.stats.topDiffId;
  
  // Find the user's top difficulty
  const topDifficulty = difficulties.find(d => d.id === userTopDiff);
  if (!topDifficulty || topDifficulty.type !== 'PGU') {
    return difficulties;
  }

  // Find P16 and G20 difficulties to compare against
  const p16Difficulty = difficulties.find(d => d.name === 'P16');
  const g20Difficulty = difficulties.find(d => d.name === 'G20');
  const u1Difficulty = difficulties.find(d => d.name === 'U1');
  
  if (!p16Difficulty || !g20Difficulty || !u1Difficulty) {
    return difficulties;
  }

  // Filter PGU difficulties based on user's top difficulty
  return difficulties.filter(diff => {
    if (diff.name.includes('Q')) {
      return false;
    }
    if (diff.type === 'SPECIAL') {
      return true;
    }
    
    // For PGU difficulties
    if (diff.type === 'PGU') {
      // If user's top difficulty is U1 or higher (by sortOrder)
      if (topDifficulty.sortOrder >= u1Difficulty.sortOrder) {
        // Allow all difficulties
        return true;
      }
      // If user's top difficulty is P16 or lower (by sortOrder)
      else if (topDifficulty.sortOrder <= p16Difficulty.sortOrder) {
        // Only allow difficulties up to their top difficulty
        return diff.name.startsWith('P');
      } else {
        // For users between P17 and G20, only allow P and G difficulties up to G20
        return diff.name.startsWith('P') || diff.name.startsWith('G');
      }
    }
    
    return true;
  });
};
const localeMap = {
  en: "en-GB",
  pl: "pl-PL",
  kr: "ko-KR",
  cn: "zh-CN",
  id: "id-ID",
  jp: "ja-JP",
  ru: "ru-RU",
  de: "de-DE",
  fr: "fr-FR",
  es: "es-ES"
}
export function formatDate(date, language = 'en') {
  if (!date) return '';
  return new Date(date).toLocaleString(localeMap[language] || 'en-GB', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

const TIME_AGO_DIVISIONS = [
  { amount: 60, unit: 'second' },
  { amount: 60, unit: 'minute' },
  { amount: 24, unit: 'hour' },
  { amount: 7, unit: 'day' },
  { amount: 4.34524, unit: 'week' },
  { amount: 12, unit: 'month' },
  { amount: Number.POSITIVE_INFINITY, unit: 'year' },
];

export function formatTimeAgo(date, language = 'en') {
  if (!date) return '';
  const then = new Date(date).getTime();
  if (Number.isNaN(then)) return '';
  const diffSeconds = (then - Date.now()) / 1000;
  const locale = localeMap[language] || 'en-GB';
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'always' });
  let duration = diffSeconds;
  for (const division of TIME_AGO_DIVISIONS) {
    if (Math.abs(duration) < division.amount) {
      const rounded = Math.round(duration) || (duration < 0 ? -1 : 1);
      return rtf.format(rounded, division.unit);
    }
    duration /= division.amount;
  }
  return '';
}

export function formatDateShort(date, language = 'en') {
  if (!date) return '';
  const d = new Date(date);
  const now = new Date();
  const options = { month: 'short', day: 'numeric' };
  // If different year, include it
  if (d.getFullYear() !== now.getFullYear()) {
    options.year = 'numeric';
    options.day = undefined;
  }
  return d.toLocaleString(localeMap[language] || 'en-GB', options);
}

export function formatPassDate(date, language = 'en') {
  if (!date) return '';
  return new Date(date).toLocaleString(localeMap[language] || 'en-GB', { year: 'numeric', month: 'long', day: 'numeric' })
}

function urlMatchesCdnPrefix(url, prefix) {
  if (!url || !prefix) return false;
  return url === prefix || url.startsWith(`${prefix}/`);
}

export function isCdnUrl(url) {
  if (!url) return false;
  return CDN_RECOGNITION_BASES.some((base) => urlMatchesCdnPrefix(url, base));
}

/** Hosted TUF CDN zip: present, not the `removed` sentinel, and `isCdnUrl`. */
export function hasDomesticCdnFile(dlLink) {
  return typeof dlLink === 'string' && dlLink !== '' && dlLink !== 'removed' && isCdnUrl(dlLink);
}

/** Ranked eligibility: domestic CDN zip or `isExternallyAvailable`. */
export function levelCountsForRanked(level) {
  if (!level) return false;
  if (level.isExternallyAvailable === true || level.isExternallyAvailable === 1) return true;
  return hasDomesticCdnFile(level.dlLink);
}

/**
 * Check if URL is likely an image based on extension or patterns
 */
export function isImageUrl(url) {
  if (!url) return false;
  
  const imageExtensions = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg'];
  const lowerUrl = url.toLowerCase();
  
  // Check extension
  if (imageExtensions.some(ext => lowerUrl.includes(ext))) {
    return true;
  }
  
  // Check for common image CDN patterns
  if (lowerUrl.includes('/images/') || lowerUrl.includes('/image/') || lowerUrl.includes('evidence')) {
    return true;
  }
  
  // CDN URLs are typically images
  if (isCdnUrl(url)) {
    return true;
  }
  
  return false;
}

/** CDN variant tokens. Prefer these at render sites so size is an explicit use-case choice. */
export const ICON_SIZE = {
  SMALL: 'small',
  MEDIUM: 'medium',
  LARGE: 'large',
  ORIGINAL: 'original',
};

/** Rank high → low. Used to fall back when a type has no `large` / `thumbnail` / etc. */
const ICON_SIZE_RANK = {
  original: 4,
  large: 3,
  medium: 2,
  small: 1,
  thumbnail: 0,
};

/**
 * Path segment → available variants (mirrors server IMAGE_TYPES names).
 * Icon-like types omit `large`; requesting it falls back to `medium`.
 */
const CDN_IMAGE_TYPE_SIZES = {
  profile: ['original', 'large', 'medium', 'small', 'thumbnail'],
  banner: ['original', 'large', 'medium', 'small'],
  thumbnail: ['original', 'large', 'medium', 'small'],
  curation_icon: ['original', 'medium', 'small'],
  difficulty_icon: ['original', 'medium', 'small'],
  level_thumbnail: ['original', 'large', 'medium', 'small', 'thumbnail'],
  pack_icon: ['original', 'medium', 'small'],
  cluster_icon: ['original', 'medium', 'small'],
  oauth_client_icon: ['original', 'medium', 'small'],
  tag_icon: ['original', 'medium', 'small'],
  mod_icon: ['original', 'medium', 'small'],
  evidence: ['original', 'large', 'medium', 'small'],
  tournament_placement_icon: ['original', 'medium', 'small'],
  tournament_placement_card: ['original', 'large'],
};

const ICON_SIZE_SEGMENT_RE = /\/(?:small|medium|large|original)(?=\/|\.|\?|#|$)/gi;

function parseCdnImageTypeName(url) {
  const match = url.match(/\/images\/([a-z0-9_]+)\//i);
  return match ? match[1].toLowerCase() : null;
}

function resolveIconSizeToken(requested, url) {
  const allowed = new Set(['small', 'medium', 'large', 'original']);
  const token = allowed.has(requested) ? requested : ICON_SIZE.SMALL;
  const typeName = parseCdnImageTypeName(url);
  const available = typeName ? CDN_IMAGE_TYPE_SIZES[typeName] : null;
  if (!available?.length || available.includes(token)) return token;

  const requestedRank = ICON_SIZE_RANK[token] ?? ICON_SIZE_RANK.small;
  const ranked = available
    .filter((name) => ICON_SIZE_RANK[name] != null)
    .sort((a, b) => ICON_SIZE_RANK[b] - ICON_SIZE_RANK[a]);
  const smallerOrEqual = ranked.find((name) => ICON_SIZE_RANK[name] <= requestedRank);
  return smallerOrEqual || ranked[ranked.length - 1] || token;
}

/**
 * Swap CDN icon size path segment (`small` | `medium` | `large` | `original`) to the requested size.
 * Replaces every occurrence so URLs stay consistent whether they currently use `/medium`, `/original`, etc.
 * If no size segment is present, returns the URL unchanged.
 * Unknown sizes for a known image type fall back to the next-smaller existing variant
 * (e.g. `large` on `tag_icon` → `medium`).
 *
 * @param {string | null | undefined} url
 * @param {'small' | 'medium' | 'large' | 'original'} [size='small']
 * @returns {string | null}
 */
export function selectIconSize(url, size = ICON_SIZE.SMALL) {
  if (url == null || url === "") return null;
  if (typeof url !== "string") return null;
  const token = resolveIconSizeToken(size, url);
  return url.replace(ICON_SIZE_SEGMENT_RE, `/${token}`);
}

/** Base score as display string (no suffix); trims trailing fraction zeros, keeps one 0 after "." if needed. */
export function formatBaseScore(baseScore) {
  const n = Number(baseScore);
  if (!Number.isFinite(n)) return '0';
  let str = n.toString();
  if (/[eE]/.test(str)) {
    str = n.toFixed(20);
  }
  if (str.includes('.')) {
    str = str.replace(/0+$/, '');
    if (str.endsWith('.')) str += '0';
  }
  return str;
}

export function getVerificationClass(state) {
  return `verification-chip ${state?.replace(' ', '-') || 'unverified'}`;
};