// tuf-search: #UserPermissions #userPermissions
import { isTranslatorViewAll } from '@/utils/translationHelper/translatorViewAll';

export const permissionFlags = {
  SUPER_ADMIN: 1n << 62n,        
  RATER: 1n << 61n,              
  BANNED: 1n << 60n,             
  SUBMISSIONS_PAUSED: 1n << 59n, 
  RATING_BANNED: 1n << 58n,
  TAG_VOTE_BANNED: 1n << 57n,
  RERATE_REQUEST_BANNED: 1n << 56n, 
  HEAD_CURATOR: 1n << 32n,
  SUBMISSION_MANAGER: 1n << 33n,
  TRANSLATOR: 1n << 34n,
  CURATOR: 1n << 31n,
  EMAIL_VERIFIED: 1n << 0n,
};

/** Staff capabilities the translator helper can open in view-all mode. */
const STAFF_VIEW_FLAGS = new Set([
  permissionFlags.SUPER_ADMIN,
  permissionFlags.RATER,
  permissionFlags.CURATOR,
  permissionFlags.HEAD_CURATOR,
  permissionFlags.SUBMISSION_MANAGER,
]);

const toPermissionFlags = (userOrFlags) => {
  if (userOrFlags == null) return 0n;

  // Raw flag value (string | number | bigint)
  if (typeof userOrFlags !== 'object') {
    return BigInt(userOrFlags || 0);
  }

  // permissionFlags is the sole source of truth when present on a user-like object.
  // Partial API payloads (e.g. assign-creator) may omit it — treat as 0, not throw.
  if ('permissionFlags' in userOrFlags) {
    return BigInt(userOrFlags.permissionFlags ?? 0);
  }

  return 0n;
};

/** Stored flags only — never the translator view-all spoof. */
export const hasRealFlag = (user, permission) => {
  if (!user || permission == null) return false;
  const flags = toPermissionFlags(user);
  const perm = BigInt(permission);
  return (flags & perm) === perm;
};

export const hasFlag = (user, permission) => {
  if (!user || permission == null) return false;
  const perm = BigInt(permission);
  if (
    isTranslatorViewAll()
    && STAFF_VIEW_FLAGS.has(perm)
    && hasRealFlag(user, permissionFlags.TRANSLATOR)
  ) {
    return true;
  }
  return hasRealFlag(user, permission);
};

export const hasAnyFlag = (user, permissions) => {
  if (!user) return false;
  return permissions.some(permission => hasFlag(user, permission));
};

/**
 * Exclusive role bits. Keep disjoint, and keep in sync with
 * server `permissionUtils` CURATION_ROLE_FLAGS / RATING_MANAGER_ROLE_FLAGS.
 * SUPER_ADMIN is in neither list.
 */
export const CURATION_ROLE_FLAGS = [
  permissionFlags.CURATOR,
  permissionFlags.HEAD_CURATOR,
];

export const RATING_MANAGER_ROLE_FLAGS = [
  permissionFlags.RATER,
];

/** Curation queue, votes, zen, and settle. Rating managers are not included. */
export const canCurate = (user) => {
  if (hasFlag(user, permissionFlags.SUPER_ADMIN)) return true;
  if (hasAnyFlag(user, RATING_MANAGER_ROLE_FLAGS)) return false;
  return hasAnyFlag(user, CURATION_ROLE_FLAGS);
};

/** Official difficulty-rating staff. Curator roles are not included. */
export const isRatingManager = (user) => {
  if (hasFlag(user, permissionFlags.SUPER_ADMIN)) return true;
  if (hasAnyFlag(user, CURATION_ROLE_FLAGS)) return false;
  return hasAnyFlag(user, RATING_MANAGER_ROLE_FLAGS);
};

/** Non-community difficulty vote and flow-1 settle. */
export const canCastManagerVote = (user) =>
  hasFlag(user, permissionFlags.RATER) && isRatingManager(user);

/** Flow 1 exact-match settle. */
export const canApplyAutoRank = (user) => canCastManagerVote(user);

/** Super-admin-equivalent control over curation queue actions (others' votes, Discord threads). */
export const canModerateCuration = (user) =>
  canCurate(user) && hasAnyFlag(user, [permissionFlags.HEAD_CURATOR, permissionFlags.SUPER_ADMIN]);

/** Curation announcements: head curator and super admin, never a rating manager. */
export const canAnnounceCurations = (user) => {
  if (hasFlag(user, permissionFlags.SUPER_ADMIN)) return true;
  if (hasAnyFlag(user, RATING_MANAGER_ROLE_FLAGS)) return false;
  return hasFlag(user, permissionFlags.HEAD_CURATOR);
};

/** Curation Zen Mode only. Difficulty Zen stays open to any signed-in user. */
export const canUseCurationZen = (user) => canCurate(user);

/** Review the level/pass submission queue. Super admin is a superset. */
export const canReviewSubmissions = (user) =>
  hasAnyFlag(user, [
    permissionFlags.SUBMISSION_MANAGER,
    permissionFlags.SUPER_ADMIN,
  ]);

export const setUserPermission = (user, permission, value) => {
  if (!user) return user;
  const current = toPermissionFlags(user);
  const perm = BigInt(permission);
  const newFlags = value ? current | perm : current & ~perm;
  return {
    ...user,
    permissionFlags: newFlags.toString(),
  };
};

export const isBanExpired = (bannedUntil) => {
  if (!bannedUntil) return false;
  const ms = new Date(bannedUntil).getTime();
  return !Number.isNaN(ms) && ms <= Date.now();
};

/** True while the BANNED permission is set and any timed expiry has not passed. */
export const isUserBanned = (user) => {
  if (!hasFlag(user, permissionFlags.BANNED)) return false;
  return !isBanExpired(user?.player?.bannedUntil);
};