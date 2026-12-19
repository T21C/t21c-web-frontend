// tuf-search: #navigationConfig #layout #navigation
import { DownloadIcon, ExternalLinkIcon, TUFHelperLiteIcon } from "@/components/common/icons";
import { ChromeIcon } from "@/components/common/icons/ChromeIcon";
import { FirefoxIcon } from "@/components/common/icons/FirefoxIcon";
import { showTufHelperLiteIntegrationBanner } from "@/hooks/useTufHelperLiteIpc";
import { canReviewSubmissions, hasFlag, permissionFlags } from "@/utils/UserPermissions";
import ADOFAIModManagerIcon from "@/assets/icons/AMM.png";
/**
 * Navigation configuration
 * Centralized configuration for navigation items
 *
 * This config completely defines the navigation structure.
 * The Navigation component is data-driven and renders based on this config.
 */

const tufExtensionLinks = {
  chrome: {
    to: "https://chromewebstore.google.com/detail/tufextension/nfbkilgekbcbaipecmehlnlakccgbcfa",
    translationKey: "navigation.main.dropdowns.more.tufExtension",
    attachIcon: <ExternalLinkIcon size={16} color="var(--color-white-t80)" />,
    icon: <ChromeIcon size={24} />,
  },
  firefox: {
    to: "https://addons.mozilla.org/en-US/firefox/addon/tufextension/",
    translationKey: "navigation.main.dropdowns.more.tufExtension",
    attachIcon: <ExternalLinkIcon size={16} color="var(--color-white-t80)" />,
    icon: <FirefoxIcon size={24} />,
  },
};

function getTufExtensionVer() {
  if (typeof navigator === "undefined") return null;
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("chrome") || ua.includes("edg") || ua.includes("opr")) {
    return tufExtensionLinks.chrome;
  }
  if (ua.includes("firefox")) {
    return tufExtensionLinks.firefox;
  }
  return null;
}

export function isInternalNavPath(to) {
  return typeof to === "string" && to.startsWith("/") && !to.startsWith("//");
}

export function isExternalNavPath(to) {
  return typeof to === "string" && /^https?:\/\//i.test(to);
}

function isNavItemVisible(item) {
  if (!item || typeof item !== "object") return false;
  if (item.divider) return true;
  return Boolean(item.to || item.onClick || item.disabled || item.translationKey || item.label);
}

function isSectionCycleItem(item) {
  return (
    isNavItemVisible(item) &&
    !item.divider &&
    !item.disabled &&
    isInternalNavPath(item.to) &&
    !item.onClick &&
    !item.suppressActive
  );
}

export function getSectionParentTo(items = []) {
  return items.find(isSectionCycleItem)?.to ?? null;
}

export function getSectionCycleTos(items = []) {
  const tos = [];
  for (const item of items) {
    if (!item || item.divider || item.disabled || item.onClick || item.suppressActive) continue;
    if (Array.isArray(item.profileTargets) && item.profileTargets.length > 0) {
      for (const target of item.profileTargets) {
        if (isInternalNavPath(target?.to)) tos.push(target.to);
      }
      continue;
    }
    if (isSectionCycleItem(item)) tos.push(item.to);
  }
  return tos;
}

export function pathMatchesNavTo(pathname, to, { exact = false } = {}) {
  if (!isInternalNavPath(to) || typeof pathname !== "string") return false;
  if (exact) return pathname === to;
  return pathname === to || pathname.startsWith(`${to}/`);
}

function itemMatchesNavPath(item, pathname) {
  if (!item || item.divider || item.suppressActive) return false;
  if (Array.isArray(item.profileTargets) && item.profileTargets.length > 0) {
    return item.profileTargets.some((target) =>
      pathMatchesNavTo(pathname, target?.to, { exact: true }),
    );
  }
  return pathMatchesNavTo(pathname, item.to, { exact: item.exact });
}

export function sectionIsActive(items = [], pathname) {
  return items.some((item) => itemMatchesNavPath(item, pathname));
}

/** Destinations for every dual-target user-menu row, in menu order. */
export function getProfilePairCycleGroups(items = []) {
  const groups = [];
  for (const item of items) {
    if (!Array.isArray(item?.profileTargets) || item.profileTargets.length < 2) continue;
    const tos = item.profileTargets
      .map((target) => target.to)
      .filter((to) => isInternalNavPath(to));
    if (tos.length >= 2) groups.push(tos);
  }
  return groups;
}

/** Paths the first dual-target user-menu row cycles through. */
export function getProfileCycleTos(items = []) {
  return getProfilePairCycleGroups(items)[0] ?? [];
}

export function isProfilePairItem(item) {
  return Array.isArray(item?.profileTargets) && item.profileTargets.length >= 2;
}

function createSection({ id, label, items, condition, menuAlign, className }) {
  const cleaned = (items || []).filter(isNavItemVisible);
  return {
    type: "dropdown",
    id,
    label,
    items: cleaned,
    linkTo: getSectionParentTo(cleaned),
    isActive: (pathname) => sectionIsActive(cleaned, pathname),
    condition,
    menuAlign,
    className,
  };
}

/**
 * Creates user menu items configuration
 * @param {Object} user - User object
 * @returns {Array|null} Array of user menu items or null if no user
 */
function profileEntityPath(base, id) {
  if (id == null || id === "") return null;
  return `${base}/${id}`;
}

export const createUserMenuItems = (user) => {
  if (!user) return null;

  const isAdmin = hasFlag(user, permissionFlags.SUPER_ADMIN);
  const canOpenSubmissions = canReviewSubmissions(user);
  const playerTo = profileEntityPath("/profile", user.playerId) ?? "/profile";
  const creatorTo = profileEntityPath("/creator", user.creatorId);
  const artistTo = profileEntityPath("/artists", user.artistId);
  const profileTargets = [
    { key: "player", to: playerTo },
    ...(creatorTo ? [{ key: "creator", to: creatorTo }] : []),
    ...(artistTo ? [{ key: "artist", to: artistTo }] : []),
  ];

  return [
    {
      translationKey: "navigation.main.dropdowns.user.myProfile",
      profileTargets,
    },
    ...(user.tufStellarEnabled
      ? [
          {
            to: "/tuf-stellar",
            translationKey: "navigation.main.dropdowns.user.tufStellar",
          },
        ]
      : []),
    {
      translationKey: "navigation.main.dropdowns.user.mySubmissions",
      profileTargets: [
        { key: "submissions", to: "/submissions" },
        { key: "requests", to: "/submissions?tab=requests" },
      ],
    },
    { divider: true },
    {
      to: "/notifications",
      translationKey: "navigation.main.dropdowns.user.notifications",
    },
    {
      translationKey: "navigation.main.dropdowns.user.settings",
      to: "/settings",
    },
    { divider: true },
    ...(isAdmin
      ? [
          {
            to: "/admin",
            exact: true,
            translationKey: "navigation.main.dropdowns.user.admin",
          },
          { divider: true },
        ]
      : canOpenSubmissions
        ? [
            {
              to: "/admin/submissions",
              translationKey: "navigation.main.dropdowns.admin.submissions",
            },
            { divider: true },
          ]
        : []),
  ];
};

/**
 * Creates a navigation configuration
 * @param {Object} context - Context object with user, location, etc.
 * @returns {Object} Complete navigation configuration
 */
export const createNavigationConfig = (context = {}) => {
  const { user, loading } = context;
  const tufExtension = getTufExtensionVer();
  const isSuperAdmin = hasFlag(user, permissionFlags.SUPER_ADMIN);
  const showAdminNav = isSuperAdmin || canReviewSubmissions(user);
  const adminItems = [
    { to: "/admin/submissions", translationKey: "navigation.main.dropdowns.admin.submissions" },
    ...(isSuperAdmin
      ? [
          { to: "/admin/announcements", translationKey: "navigation.main.dropdowns.admin.announcements" },
          { to: "/admin/curations", translationKey: "navigation.main.dropdowns.admin.curations" },
          { to: "/admin/requests", translationKey: "navigation.main.dropdowns.admin.requests" },
          { divider: true },
          { to: "/admin/songs", translationKey: "navigation.main.dropdowns.admin.songs" },
          { to: "/admin/artists", translationKey: "navigation.main.dropdowns.admin.artists" },
          { to: "/admin/keyboards", translationKey: "navigation.main.dropdowns.admin.keyboards" },
          { to: "/admin/creators", translationKey: "navigation.main.dropdowns.admin.creators" },
          { to: "/admin/tournaments", translationKey: "navigation.main.dropdowns.admin.tournaments" },
          { divider: true },
          { to: "/admin/difficulties", translationKey: "navigation.main.dropdowns.admin.difficulties" },
          { to: "/admin/rules", translationKey: "navigation.main.dropdowns.admin.rules" },
          { to: "/admin/badges", translationKey: "navigation.main.dropdowns.admin.badges" },
          { to: "/admin/backups", translationKey: "navigation.main.dropdowns.admin.backups" },
          { to: "/admin/audit-log", translationKey: "navigation.main.dropdowns.admin.auditLog" },
        ]
      : []),
  ];

  return {
    logo: {
      to: "/",
      component: null,
    },

    leftNav: [
      createSection({
        id: "levels",
        label: "navigation.main.sections.levels",
        items: [
          { to: "/levels", translationKey: "navigation.main.dropdowns.levels.listing" },
          { to: "/packs", translationKey: "navigation.main.links.packs" },
          { to: "/passes", translationKey: "navigation.main.dropdowns.more.passes" },
          { to: "/rating", translationKey: "navigation.main.links.rating" },
          { to: "/admin/curations", translationKey: "navigation.main.dropdowns.admin.curations" },
        ],
      }),
      createSection({
        id: "rankings",
        label: "navigation.main.sections.rankings",
        items: [
          { to: "/leaderboard", translationKey: "navigation.main.links.leaderboard" },
          { to: "/tournaments", translationKey: "navigation.main.links.tournaments" },
        ],
      }),
      createSection({
        id: "creators",
        label: "navigation.main.sections.creators",
        items: [
          { to: "/creators", translationKey: "navigation.main.dropdowns.creators.listing" },
          { to: "/artists", translationKey: "navigation.main.dropdowns.creators.artists" },
          { to: "/songs", translationKey: "navigation.main.dropdowns.creators.songs" },
        ],
      }),
      createSection({
        id: "tools",
        label: "navigation.main.sections.tools",
        items: [
          {
            to: "https://github.com/KGH1113/ADOFAIModManager/releases",
            translationKey: "navigation.main.dropdowns.tools.adofaiModManager",
            attachIcon: <ExternalLinkIcon size={16} color="var(--color-white-t80)" />,
            icon: (
              <img
                className="nav-item-brand-icon"
                src={ADOFAIModManagerIcon}
                width={24}
                style={{ filter: "drop-shadow(0 0 1px var(--color-white-t40)) brightness(1.75)"}}
                height={24}
                alt=""
              />
            ),
          },
          {
            to: "https://github.com/coyami-ke/TUFHelper/releases",
            translationKey: "navigation.main.dropdowns.more.tufHelper",
            attachIcon: <ExternalLinkIcon size={16} color="var(--color-white-t80)" />,
          },
          {
            to: "https://www.tufreplay.com",
            translationKey: "navigation.main.dropdowns.tools.tufReplay",
            sideLink: {
              to: "https://github.com/KGH1113/TUFReplay/releases",
              ariaTranslationKey: "navigation.main.dropdowns.tools.tufReplayDownload",
              icon: <DownloadIcon size={24} color="currentColor" />,
            },
          },
          { divider: true },
          {
            to: "https://web-adofai.impl1113.dev/levels",
            translationKey: "navigation.main.dropdowns.tools.webAdofai",
            attachIcon: <ExternalLinkIcon size={16} color="var(--color-white-t80)" />,
          },
          {
            to: "/levels",
            translationKey: "navigation.main.dropdowns.more.tufHelperLite",
            onClick: showTufHelperLiteIntegrationBanner,
            suppressActive: true,
            icon: <TUFHelperLiteIcon size={24} />,
          },
          tufExtension,
          { divider: true },
          {
            to: "/submission/pass/calculator",
            translationKey: "navigation.main.dropdowns.tools.scoreCalculator",
          },
        ],
      }),
      createSection({
        id: "help",
        label: "navigation.main.sections.help",
        items: [
          { to: "/about", translationKey: "navigation.main.dropdowns.more.aboutUs" },
          { to: "/resources", translationKey: "navigation.main.dropdowns.more.resources" },
          { to: "/mods", translationKey: "navigation.main.dropdowns.more.mods" },
          { to: "/terms-of-service", translationKey: "navigation.main.dropdowns.more.tos" },
          { to: "/privacy-policy", translationKey: "navigation.main.dropdowns.more.privacyPolicy" },
          { to: "/rules", translationKey: "navigation.main.dropdowns.more.rules" },
          {
            to: "https://api.tuforums.com/docs/",
            translationKey: "navigation.main.dropdowns.more.apiDocs",
            attachIcon: <ExternalLinkIcon size={16} color="var(--color-white-t80)" />,
          },
          { to: "/asset-list", translationKey: "navigation.main.dropdowns.more.assets" },
          { to: "/developers", translationKey: "navigation.main.dropdowns.more.developers" },
        ],
      }),
    ],

    rightNav: [
      createSection({
        id: "admin",
        label: "navigation.main.links.admin.admin",
        menuAlign: "left",
        items: adminItems,
        condition: () => showAdminNav,
      }),
      {
        type: "component",
        id: "submit",
        component: "NavSubmitButton",
      },
      {
        type: "component",
        id: "language",
        component: "LanguageSelector",
        props: {
          variant: "desktop",
        },
      },
      {
        type: "component",
        id: "user",
        component: "UserMenu",
        props: {
          isActive: (pathname) =>
            sectionIsActive(createUserMenuItems(user) || [], pathname),
        },
        condition: () => !!user,
        ...(loading
          ? {}
          : {
              fallback: {
                type: "button",
                translationKey: "navigation.main.links.signIn",
                className: "nav-signin-button",
                onClick: (initiateLogin) => () => {
                  initiateLogin(window.location.pathname);
                },
              },
            }),
      },
    ],
  };
};

/**
 * Default navigation configuration (for backward compatibility)
 * Uses default values when context is not available
 */
export const navigationConfig = createNavigationConfig({});
