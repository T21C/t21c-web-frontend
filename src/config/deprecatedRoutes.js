// tuf-search: #deprecatedRoutes #config
/**
 * Deprecated route definitions for redirecting old URLs to current routes.
 * Each entry: { path, redirect } where redirect(location) returns the target path.
 * @param {Location} location - react-router useLocation() result (pathname, search, hash, state)
 * @returns {string} Target path to navigate to (replace)
 */
export const DEPRECATED_ROUTES = [
  {
    path: "level/:id",
    redirect: (location) => {
      const id = location.pathname.split("/").filter(Boolean)[1];
      const suffix = `${location.search || ""}${location.hash || ""}`;
      return id ? `/levels/${encodeURIComponent(id)}${suffix}` : `/levels${suffix}`;
    },
  },
  {
    path: "level",
    redirect: (location) => `/levels${location.search || ""}${location.hash || ""}`,
  },
  {
    path: "leveldetail",
    redirect: (location) => {
      const params = new URLSearchParams(location.search || "");
      const id = params.get("id");
      return id ? `/levels/${id}` : "/levels";
    },
  },

  {
    path: "admin/rating",
    redirect: (location) => {
      const match = (location.hash || "").match(/^#(\d+)$/);
      return match ? `/rating/${match[1]}` : "/rating";
    },
  },
  {
    path: "admin/ratings",
    redirect: (location) => {
      const match = (location.hash || "").match(/^#(\d+)$/);
      return match ? `/rating/${match[1]}` : "/rating";
    },
  },

  {
    path: "settings/tuf-stellar/checkout",
    redirect: () => "/tuf-stellar#purchase",
  },
  {
    path: "settings/tuf-stellar",
    redirect: () => "/tuf-stellar",
  },
  {
    path: "rules/censor",
    redirect: () => "/rules?tab=censor",
  },

  // Add more deprecated routes here, e.g.:
  // {
  //   path: "oldpass",
  //   redirect: (location) => {
  //     const id = new URLSearchParams(location.search || "").get("id");
  //     return id ? `/passes/${id}` : "/passes";
  //   },
  // },
];
