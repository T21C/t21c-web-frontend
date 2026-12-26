// tuf-search: #settingsNavConfig #account #settings
/**
 * Settings hub navigation. Add rows here for new areas (billing, security, …).
 * @typedef {{
 *   path: string;
 *   labelKey: string;
 *   shortLabelKey: string;
 *   visible?: (user: object | null) => boolean;
 * }} SettingsNavItem
 * @typedef {{ id: string; labelKey: string; items: SettingsNavItem[] }} SettingsNavGroup
 */

/** @type {(user: object | null) => boolean} */
export const alwaysVisible = () => true;

/** @type {(user: object | null) => boolean} */
export const hasPlayer = (user) =>
  user != null && user.playerId != null && Number.isFinite(Number(user.playerId));

/** @type {(user: object | null) => boolean} */
export const hasCreator = (user) =>
  user != null && user.creatorId != null && Number.isFinite(Number(user.creatorId));

/** @type {SettingsNavGroup[]} */
export const SETTINGS_NAV_GROUPS = [
  {
    id: "account",
    labelKey: "settings.nav.groups.account",
    items: [
      {
        path: "account",
        labelKey: "settings.nav.account",
        shortLabelKey: "settings.nav.short.account",
        visible: alwaysVisible,
      },
      {
        path: "security",
        labelKey: "settings.nav.security",
        shortLabelKey: "settings.nav.short.security",
        visible: alwaysVisible,
      },
      {
        path: "sessions",
        labelKey: "settings.nav.sessions",
        shortLabelKey: "settings.nav.short.sessions",
        visible: alwaysVisible,
      },
      {
        path: "standing",
        labelKey: "settings.nav.standing",
        shortLabelKey: "settings.nav.short.standing",
        visible: hasPlayer,
      },
    ],
  },
  {
    id: "profiles",
    labelKey: "settings.nav.groups.profiles",
    items: [
      {
        path: "player",
        labelKey: "settings.nav.player",
        shortLabelKey: "settings.nav.short.player",
        visible: hasPlayer,
      },
      {
        path: "creator",
        labelKey: "settings.nav.creator",
        shortLabelKey: "settings.nav.short.creator",
        visible: hasCreator,
      },
    ],
  },
  {
    id: "billing",
    labelKey: "settings.nav.groups.billing",
    items: [
      {
        path: "billing",
        labelKey: "settings.nav.billing",
        shortLabelKey: "settings.nav.short.billing",
        visible: alwaysVisible,
      },
    ],
  },
  {
    id: "app",
    labelKey: "settings.nav.groups.app",
    items: [
      {
        path: "notifications",
        labelKey: "settings.nav.notifications",
        shortLabelKey: "settings.nav.short.notifications",
        visible: alwaysVisible,
      },
      {
        path: "preferences",
        labelKey: "settings.nav.preferences",
        shortLabelKey: "settings.nav.short.preferences",
        visible: alwaysVisible,
      },
    ],
  },
];

/**
 * First settings path segment the user may open (for /settings index redirect).
 * @param {object | null} user
 * @returns {string}
 */
export function getDefaultSettingsPath(user) {
  for (const group of SETTINGS_NAV_GROUPS) {
    for (const item of group.items) {
      const ok = item.visible ? item.visible(user) : true;
      if (ok) return item.path;
    }
  }
  return "account";
}
