import { canCurate, hasFlag, isRatingManager, permissionFlags } from '@/utils/UserPermissions';

export const REQUEST_TYPES = ['rerate', 'info_change', 'tag', 'curation', 'curation_rerate', 'level_report', 'pass_report', 'ban_appeal'];
export const REPORT_REQUEST_TYPES = ['level_report', 'pass_report'];
export const REPORT_OTHER_SLUG = 'other';
export const REPORT_REASON_MIN_LENGTH = 10;
export const REPORT_EVIDENCE_MAX_FILES = 5;
export const REPORT_EVIDENCE_MAX_MB = 10;

export function reportEvidenceUrls(payload) {
  if (!Array.isArray(payload?.evidences)) return [];
  return payload.evidences
    .filter((url) => typeof url === 'string' && url.trim())
    .map((url) => url.trim());
}

export function isReportRequestType(type) {
  return type === 'level_report' || type === 'pass_report';
}

export function isBanAppealRequestType(type) {
  return type === 'ban_appeal';
}

export function isEvidenceRequestType(type) {
  return isReportRequestType(type) || isBanAppealRequestType(type);
}

export const ALL_STATUSES = [
  'pending',
  'accepted',
  'added_to_rating_page',
  'discord_vote',
  'rejected',
  'withdrawn',
  'completed',
  'completed_changed',
  'completed_unchanged',
];

export const PIPELINE_ACTIONS = [
  'accept',
  'add_to_rating',
  'discord_vote',
  'complete',
  'retry_discord',
  'delete_discord',
  'reopen_discord',
  'reject',
];

const RERATE_ONLY = new Set(['added_to_rating_page', 'discord_vote']);

export const INFO_KINDS = ['song', 'artist', 'credits', 'video', 'download', 'description', 'multiple'];
export const TAG_ACTIONS = ['add', 'remove', 'multiple'];

export function normalizeTagIds(ids) {
  return [...new Set((ids || []).map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0))];
}

export function sameIdSet(left, right) {
  const a = normalizeTagIds(left);
  const b = normalizeTagIds(right);
  if (a.length !== b.length) return false;
  const known = new Set(b);
  return a.every((id) => known.has(id));
}

export function curationRequestIssue(type, targetIds, currentIds) {
  const target = normalizeTagIds(targetIds);
  if (type === 'curation') return target.length === 0 ? 'curation_empty' : null;
  if (type === 'curation_rerate') {
    if (!Array.isArray(currentIds)) return null;
    return sameIdSet(target, currentIds) ? 'unchanged_curation' : null;
  }
  return null;
}

export function tagRequestIssue(targetIds, currentIds) {
  if (targetIds == null || currentIds == null) return null;
  return sameIdSet(targetIds, currentIds) ? 'unchanged_tags' : null;
}

/** Same codes the server throws for a stored payload versus the live level. */
export function storedRequestIssue(type, payload, level, catalog) {
  if (type === 'rerate' && !String(payload?.requestedRating || '').trim()) return 'rating';
  if (type === 'tag') {
    if (!Array.isArray(level?.tagIds)) return null;
    return tagRequestIssue(
      withoutUnrequestableTagIds(tagRequestTargetIds(payload, level.tagIds), catalog),
      withoutUnrequestableTagIds(level.tagIds, catalog),
    );
  }
  if (type === 'curation' || type === 'curation_rerate') {
    const current = Array.isArray(level?.curationTypeIds) ? level.curationTypeIds : null;
    if (type === 'curation' && Array.isArray(current) && current.length > 0) return 'has_curation';
    if (type === 'curation_rerate' && Array.isArray(current) && current.length === 0) return 'no_curation';
    return curationRequestIssue(type, payload?.curationTypeIds, current);
  }
  return null;
}

function isUnrequestableTag(tag) {
  return Boolean(tag && (tag.isCommunity || tag.isAutomatic));
}

/** Staff tags someone can ask to change. Community votes and parser tags are not included. */
export function assignableTagIds(tags) {
  return normalizeTagIds((tags || []).filter((tag) => tag && !isUnrequestableTag(tag)).map((tag) => tag.id));
}

export function withoutUnrequestableTagIds(ids, catalog) {
  const blocked = new Set(
    (catalog || [])
      .filter(isUnrequestableTag)
      .map((tag) => Number(tag.id))
      .filter((id) => Number.isInteger(id) && id > 0),
  );
  const normalized = normalizeTagIds(ids);
  if (blocked.size === 0) return normalized;
  return normalized.filter((id) => !blocked.has(id));
}

/** Desired tags. Older requests stored an add/remove action plus one id list. */
export function tagRequestTargetIds(payload, appliedIds) {
  const applied = normalizeTagIds(appliedIds);
  if (Array.isArray(payload?.targetTagIds)) return normalizeTagIds(payload.targetTagIds);
  const ids = normalizeTagIds(payload?.tagIds);
  if (payload?.action === 'remove') return applied.filter((id) => !ids.includes(id));
  if (payload?.action === 'add') return [...new Set([...applied, ...ids])];
  if (payload?.action === 'multiple') {
    const next = new Set(applied);
    ids.forEach((id) => {
      if (next.has(id)) next.delete(id);
      else next.add(id);
    });
    return [...next];
  }
  return applied;
}

export function tagRequestDiff(targetIds, appliedIds) {
  const applied = normalizeTagIds(appliedIds);
  const target = normalizeTagIds(targetIds);
  const appliedSet = new Set(applied);
  const targetSet = new Set(target);
  return {
    addIds: target.filter((id) => !appliedSet.has(id)),
    removeIds: applied.filter((id) => !targetSet.has(id)),
  };
}

export function curationRequestDiff(payload, currentIds) {
  if (Array.isArray(payload?.addCurationTypeIds) || Array.isArray(payload?.removeCurationTypeIds)) {
    return tagRequestDiff(payload?.curationTypeIds, currentIds);
  }
  const current = new Set(normalizeTagIds(currentIds));
  return {
    addIds: normalizeTagIds(payload?.curationTypeIds).filter((id) => !current.has(id)),
    removeIds: [],
  };
}

export function levelHasCuration(level) {
  if (!level || typeof level !== 'object') return false;
  if (Array.isArray(level.curations) && level.curations.length > 0) return true;
  return Boolean(level.curation && typeof level.curation === 'object');
}

export function curationRequestTypeForLevel(level) {
  return levelHasCuration(level) ? 'curation_rerate' : 'curation';
}

export function curationMenuType(level, eligibility) {
  if (eligibility?.curation?.code === 'has_curation') return 'curation_rerate';
  if (eligibility?.curation_rerate?.code === 'no_curation') return 'curation';
  return curationRequestTypeForLevel(level);
}

export function curationTypeIdsFromLevel(level) {
  if (!level || typeof level !== 'object') return [];
  if (Array.isArray(level.curationTypeIds)) return normalizeTagIds(level.curationTypeIds);
  const rows = Array.isArray(level.curations) && level.curations.length
    ? level.curations
    : (level.curation ? [level.curation] : []);
  const ids = [];
  rows.forEach((row) => {
    const types = Array.isArray(row?.types) ? row.types : [];
    types.forEach((entry) => {
      const id = Number(entry?.id ?? entry);
      if (Number.isInteger(id) && id > 0) ids.push(id);
    });
    if (!types.length && Array.isArray(row?.typeIds)) {
      row.typeIds.forEach((entry) => {
        const id = Number(entry);
        if (Number.isInteger(id) && id > 0) ids.push(id);
      });
    }
    if (!types.length && !Array.isArray(row?.typeIds)) {
      const legacyId = Number(row?.type?.id ?? row?.typeId);
      if (Number.isInteger(legacyId) && legacyId > 0) ids.push(legacyId);
    }
  });
  return normalizeTagIds(ids);
}

const CREDIT_ROLE_ORDER = ['charter', 'vfxer', 'specialThanks'];

export function teamFromLevel(level) {
  if (!level) return null;
  const raw = level.team;
  const objectTeam = raw && typeof raw === 'object'
    ? raw
    : (level.teamObject && typeof level.teamObject === 'object' ? level.teamObject : null);
  const id = objectTeam?.id ?? level.teamId ?? null;
  const name = objectTeam?.name || (typeof raw === 'string' ? raw : '');
  if (!id && !name) return null;
  return { id: id || null, name };
}

export function artistFromLevel(level) {
  const artists = Array.isArray(level?.songObject?.artists) ? level.songObject.artists : [];
  if (artists.length === 1 && Number(artists[0]?.id) > 0) {
    return { artistId: Number(artists[0].id), artistName: artists[0].name || level?.artist || '' };
  }
  return { artistId: null, artistName: level?.artist || '' };
}

export function creditsFromLevel(level) {
  return canonicalRequestCredits(level?.levelCredits || level?.credits || []);
}

export function canonicalRequestCredits(credits) {
  const items = (credits || []).map((credit, index) => ({
    creatorId: Number(credit.creatorId ?? credit.creator?.id ?? credit.id),
    name: credit.name || credit.creator?.name || '',
    role: credit.role || 'charter',
    isOwner: Boolean(credit.isOwner),
    sortOrder: Number.isInteger(Number(credit.sortOrder)) ? Number(credit.sortOrder) : index,
  })).filter((credit) => Number.isInteger(credit.creatorId) && credit.creatorId > 0 && CREDIT_ROLE_ORDER.includes(credit.role));

  const ordered = [];
  CREDIT_ROLE_ORDER.forEach((role) => {
    items
      .filter((credit) => credit.role === role)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.creatorId - b.creatorId)
      .forEach((credit, index) => ordered.push({ ...credit, sortOrder: index }));
  });
  return ordered;
}

export function creditSignature(credits, team) {
  return JSON.stringify({
    team: team ? { id: team.id ?? null, name: team.name || '' } : null,
    credits: canonicalRequestCredits(credits).map((credit) => [
      credit.creatorId,
      credit.role,
      credit.isOwner ? 1 : 0,
      credit.sortOrder,
    ]),
  });
}

export function creditRequestDiff(currentCredits, targetCredits, currentTeam, targetTeam) {
  const current = canonicalRequestCredits(currentCredits);
  const target = canonicalRequestCredits(targetCredits);
  const currentMap = new Map(current.map((credit) => [`${credit.creatorId}:${credit.role}`, credit]));
  const targetMap = new Map(target.map((credit) => [`${credit.creatorId}:${credit.role}`, credit]));
  const add = [];
  const remove = [];
  const change = [];
  target.forEach((credit) => {
    const previous = currentMap.get(`${credit.creatorId}:${credit.role}`);
    if (!previous) add.push(credit);
    else if (previous.isOwner !== credit.isOwner || previous.sortOrder !== credit.sortOrder) change.push(credit);
  });
  current.forEach((credit) => {
    if (!targetMap.has(`${credit.creatorId}:${credit.role}`)) remove.push(credit);
  });
  const currentTeamNorm = currentTeam?.id || currentTeam?.name ? { id: currentTeam.id ?? null, name: currentTeam.name || '' } : null;
  const targetTeamNorm = targetTeam?.id || targetTeam?.name ? { id: targetTeam.id ?? null, name: targetTeam.name || '' } : null;
  const teamChanged = (currentTeamNorm?.id ?? null) !== (targetTeamNorm?.id ?? null)
    || (currentTeamNorm?.name || '') !== (targetTeamNorm?.name || '');
  return { add, remove, change, teamChanged, currentTeam: currentTeamNorm, targetTeam: targetTeamNorm };
}

export function currentInfoValue(level, kind) {
  if (!level) return '';
  if (kind === 'video') return level.videoLink || '';
  if (kind === 'download') return level.dlLink || '';
  if (kind === 'description') return level.description || '';
  return '';
}

export function songRequestLabel(songName, suffix) {
  const name = String(songName || '').trim();
  const extra = String(suffix || '').trim();
  return extra ? `${name} ${extra}` : name;
}

/** `Artist - Song (suffix)` for rerate comparison errors. */
export function rerateComparisonLabel(artist, song, suffix) {
  const artistPart = String(artist ?? '').trim() || 'Unknown';
  const songPart = String(song ?? '').trim() || 'Unknown';
  const extra = String(suffix ?? '').trim();
  if (!extra) return `${artistPart} - ${songPart}`;
  const wrapped = extra.startsWith('(') ? extra : `(${extra})`;
  return `${artistPart} - ${songPart} ${wrapped}`;
}

export function reratingComparisonFromRefs(ids, levelsById) {
  for (const id of ids || []) {
    const level = levelsById?.[id];
    if (!level?.toRate) continue;
    return {
      label: rerateComparisonLabel(level.artist, level.songObject?.name || level.song, level.suffix),
    };
  }
  return null;
}

export function buildInfoDraft(payload, level, kind) {
  const hasCredits = Array.isArray(payload?.credits);
  const artist = artistFromLevel(level);
  return {
    songId: payload?.songId ?? level?.songId ?? null,
    songName: payload?.songName || level?.songObject?.name || level?.song || '',
    suffix: typeof payload?.suffix === 'string' ? payload.suffix : (level?.suffix || ''),
    artistId: payload?.artistId ?? artist.artistId,
    artistName: payload?.artistName || artist.artistName,
    value: typeof payload?.value === 'string' ? payload.value : currentInfoValue(level, kind),
    team: hasCredits ? (payload.team ?? null) : teamFromLevel(level),
    credits: hasCredits ? payload.credits : creditsFromLevel(level),
  };
}

const sameText = (left, right) => (left || '').trim() === (right || '').trim();

export function infoChangeMatchesLevel(kind, level, draft) {
  if (!level) return true;
  if (kind === 'song') {
    const sameSong = Number(draft?.songId) > 0 && Number(draft.songId) === Number(level.songId);
    const sameSuffix = (draft?.suffix || '').trim() === (level.suffix || '').trim();
    return sameSong && sameSuffix;
  }
  if (kind === 'artist') return sameText(draft?.artistName, level.artist);
  if (kind === 'video') return sameText(draft?.value, level.videoLink);
  if (kind === 'download') {
    if (draft?.downloadAttached) return false;
    return sameText(draft?.value, level.dlLink);
  }
  if (kind === 'description') return sameText(draft?.value, level.description);
  if (kind === 'multiple') return !String(draft?.value || '').trim();
  if (kind === 'credits') {
    return creditSignature(draft?.credits, draft?.team) === creditSignature(creditsFromLevel(level), teamFromLevel(level));
  }
  return true;
}
export const CREATOR_EDITABLE_KINDS = new Set(['song', 'video', 'download']);

export const HASH_BY_TYPE = {
  rerate: 'rerate',
  info_change: 'info',
  tag: 'tag',
  curation: 'curation',
  curation_rerate: 'curation-rerate',
  level_report: 'level-report',
  pass_report: 'pass-report',
  ban_appeal: 'ban-appeal',
};

export const TYPE_BY_HASH = {
  rerate: 'rerate',
  info: 'info_change',
  tag: 'tag',
  curation: 'curation',
  'curation-rerate': 'curation_rerate',
  'level-report': 'level_report',
  level_report: 'level_report',
  'pass-report': 'pass_report',
  pass_report: 'pass_report',
  'ban-appeal': 'ban_appeal',
  ban_appeal: 'ban_appeal',
};

export const REQUEST_LIST_SORTS = ['created_desc', 'created_asc', 'updated_desc', 'updated_asc'];
export const DEFAULT_REQUEST_LIST_SORT = 'created_desc';
const COMPLETED_FILTERS = new Set(['hide', 'show', 'only']);
const REQUEST_FILTER_STORAGE_KEY = 'levelRequests.admin.filters';
const REQUEST_PANEL_STORAGE_KEY = 'levelRequests.admin.panels';

export function isRequestListSort(value) {
  return REQUEST_LIST_SORTS.includes(value);
}

export function statusesForType(type) {
  if (type === 'rerate') return ALL_STATUSES.filter((status) => status !== 'completed');
  return ALL_STATUSES.filter((status) => !RERATE_ONLY.has(status) && !status.startsWith('completed_'));
}

export function requestSortField(sort) {
  return sort === 'updated_asc' || sort === 'updated_desc' ? 'updated' : 'created';
}

export function requestSortOrder(sort) {
  return sort === 'created_asc' || sort === 'updated_asc' ? 'ASC' : 'DESC';
}

export function requestSortValue(field, order) {
  const next = `${field === 'updated' ? 'updated' : 'created'}_${order === 'ASC' ? 'asc' : 'desc'}`;
  return isRequestListSort(next) ? next : DEFAULT_REQUEST_LIST_SORT;
}

function emptyAdminFilters() {
  return {
    search: '',
    completed: 'hide',
    status: '',
    sort: DEFAULT_REQUEST_LIST_SORT,
  };
}

function sanitizeAdminFilters(saved, type) {
  const next = emptyAdminFilters();
  if (!saved || typeof saved !== 'object') return next;
  next.search = typeof saved.search === 'string' ? saved.search : '';
  next.sort = isRequestListSort(saved.sort) ? saved.sort : DEFAULT_REQUEST_LIST_SORT;
  next.completed = COMPLETED_FILTERS.has(saved.completed) ? saved.completed : 'hide';
  const allowed = new Set(statusesForType(type));
  next.status = typeof saved.status === 'string' && allowed.has(saved.status) ? saved.status : '';
  return next;
}

export function readAdminRequestFilters(type) {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(REQUEST_FILTER_STORAGE_KEY) || '{}');
    return sanitizeAdminFilters(parsed?.[type], type);
  } catch {
    return emptyAdminFilters();
  }
}

export function readRequestListPanels() {
  const open = { filterOpen: true, sortOpen: true };
  try {
    const parsed = JSON.parse(window.localStorage.getItem(REQUEST_PANEL_STORAGE_KEY) || '{}');
    if (!parsed || typeof parsed !== 'object') return open;
    return {
      filterOpen: parsed.filterOpen !== false,
      sortOpen: parsed.sortOpen !== false,
    };
  } catch {
    return open;
  }
}

export function writeRequestListPanels(panels) {
  try {
    const next = {
      filterOpen: panels?.filterOpen !== false,
      sortOpen: panels?.sortOpen !== false,
    };
    if (next.filterOpen && next.sortOpen) {
      window.localStorage.removeItem(REQUEST_PANEL_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(REQUEST_PANEL_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* quota / private mode */
  }
}

export function writeAdminRequestFilters(type, filters) {
  if (!type) return;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(REQUEST_FILTER_STORAGE_KEY) || '{}');
    const store = parsed && typeof parsed === 'object' ? parsed : {};
    store[type] = sanitizeAdminFilters(filters, type);
    window.localStorage.setItem(REQUEST_FILTER_STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* quota / private mode */
  }
}

export function actionButtonClass(action) {
  if (action === 'reject' || action === 'delete_discord') return 'level-requests__button--danger';
  if (action === 'accept' || action === 'complete' || action === 'add_to_rating') {
    return 'level-requests__button--primary';
  }
  return '';
}

export function canViewRequestType(user, type) {
  if (!user) return false;
  if (hasFlag(user, permissionFlags.SUPER_ADMIN)) return true;
  if (type === 'rerate') return isRatingManager(user);
  if (type === 'curation' || type === 'curation_rerate') return canCurate(user);
  return false;
}

export function canManageRequestType(user, type) {
  if (!user) return false;
  if (hasFlag(user, permissionFlags.SUPER_ADMIN)) return true;
  if (type === 'curation' || type === 'curation_rerate') return canCurate(user);
  return false;
}

export function userCanEditLevel(user, level) {
  if (!user || !level) return false;
  if (hasFlag(user, permissionFlags.SUPER_ADMIN)) return true;
  const credits = level.levelCredits || [];
  const isOwner = credits.some((credit) => credit.creatorId === user.creatorId && credit.isOwner);
  if (isOwner) return true;
  const charters = credits.filter((credit) => credit.role?.toLowerCase() === 'charter');
  const isCharter = charters.some((credit) => credit.creatorId === user.creatorId);
  return isCharter && charters.length <= 2;
}

export function userOwnsPendingRequest(user, request) {
  if (!user?.id || !request) return false;
  if (request.status !== 'pending') return false;
  const requesterId = request.requester?.id ?? request.requesterUserId;
  return requesterId != null && String(requesterId) === String(user.id);
}

export function userCanOpenAdminLevelEditor(user) {
  return hasFlag(user, permissionFlags.SUPER_ADMIN);
}

const COOLDOWN_MINUTE_MS = 60 * 1000;

export function requestCooldownRemainingMs(availableAt, now = Date.now()) {
  const at = new Date(availableAt).getTime();
  if (!Number.isFinite(at)) return null;
  return Math.max(0, at - now);
}

/** Days, hours, and minutes still left before a rerate request can be sent again. */
export function formatRequestCooldown(t, availableAt, now = Date.now()) {
  const remaining = requestCooldownRemainingMs(availableAt, now);
  if (remaining == null || remaining <= 0) return '';
  const totalMinutes = Math.max(1, Math.ceil(remaining / COOLDOWN_MINUTE_MS));
  let days = Math.floor(totalMinutes / 1440);
  let hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0 && minutes > 0) hours += 1;
  if (hours >= 24) {
    days += 1;
    hours -= 24;
  }
  const parts = [];
  if (days > 0) parts.push(t('levelRequests.cooldownParts.days', { count: days }));
  if (hours > 0) parts.push(t('levelRequests.cooldownParts.hours', { count: hours }));
  if (days === 0 && minutes > 0) parts.push(t('levelRequests.cooldownParts.minutes', { count: minutes }));
  return parts.join(' ');
}

export function requestErrorMessage(t, err) {
  const code = err?.response?.data?.code;
  const details = err?.response?.data?.details;
  if (code) {
    const extra = details && typeof details === 'object' ? {...details} : {};
    if (code === 'open_report') {
      extra.item = t(`levelRequests.errors.reportItems.${extra.item === 'pass' ? 'pass' : 'level'}`);
    }
    if (code === 'cooldown') {
      const time = formatRequestCooldown(t, extra.availableAt);
      if (time) {
        return t('levelRequests.errors.cooldown', {
          time,
          defaultValue: err.response?.data?.error || t('levelRequests.errors.generic'),
        });
      }
      return t('levelRequests.errors.cooldownUnknown', {
        defaultValue: err.response?.data?.error || t('levelRequests.errors.generic'),
      });
    }
    return t(`levelRequests.errors.${code}`, {
      defaultValue: err.response?.data?.error || t('levelRequests.errors.generic'),
      ...extra,
    });
  }
  return err?.response?.data?.error || t('levelRequests.errors.generic');
}

export function optionalScoreDraft(value) {
  if (value == null || value === '') return '';
  const n = Number(value);
  return Number.isFinite(n) ? String(n) : String(value);
}

export function optionalScoreBodyValue(draft) {
  const trimmed = String(draft ?? '').trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : trimmed;
}

export function optionalScoresEqual(left, right) {
  const a = optionalScoreBodyValue(left);
  const b = optionalScoreBodyValue(right);
  if (a == null && b == null) return true;
  return a === b;
}

export function curveMetaEqual(left, right) {
  if (!left && !right) return true;
  if (!left || !right) return false;
  try {
    return JSON.stringify(left) === JSON.stringify(right);
  } catch {
    return left === right;
  }
}

export function payloadHasRequestedCurve(payload) {
  return Boolean(payload?.xaccCurveMeta && typeof payload.xaccCurveMeta === 'object');
}

export function payloadHasRerateScoreTargets(payload) {
  return payload?.baseScore != null
    || payload?.ppBaseScore != null
    || payloadHasRequestedCurve(payload);
}

export function formatRequestedScore(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '';
  return String(Math.round(n * 1e6) / 1e6);
}

export function applyOptionalScoreInput(value, isFromDropdown, difficulties) {
  if (isFromDropdown) {
    const selectedDiff = (difficulties || []).find((diff) => diff.name === value);
    if (selectedDiff && selectedDiff.baseScore != null) return String(selectedDiff.baseScore);
    const numericValue = parseFloat(value);
    if (!Number.isNaN(numericValue)) return String(numericValue);
    return String(value || '');
  }
  return value === '' || value == null ? '' : String(value);
}

export function curveEditorLevelFromRequest(level, payload = {}, scoreDrafts = {}) {
  if (!level) return null;
  const next = { ...level };
  const baseSource = Object.prototype.hasOwnProperty.call(scoreDrafts, 'baseScore')
    ? scoreDrafts.baseScore
    : payload.baseScore;
  const ppSource = Object.prototype.hasOwnProperty.call(scoreDrafts, 'ppBaseScore')
    ? scoreDrafts.ppBaseScore
    : payload.ppBaseScore;
  const baseScore = optionalScoreBodyValue(baseSource);
  const ppBaseScore = optionalScoreBodyValue(ppSource);
  if (typeof baseScore === 'number') next.baseScore = baseScore;
  if (typeof ppBaseScore === 'number') next.ppBaseScore = ppBaseScore;
  if (Object.prototype.hasOwnProperty.call(scoreDrafts, 'xaccCurveMeta')) {
    if (scoreDrafts.xaccCurveMeta) next.xaccCurveMeta = scoreDrafts.xaccCurveMeta;
  } else if (payloadHasRequestedCurve(payload)) {
    next.xaccCurveMeta = payload.xaccCurveMeta;
  }
  return next;
}
