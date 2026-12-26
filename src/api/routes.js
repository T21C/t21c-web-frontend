// tuf-search: #apiRoutes
/** Path-only API routes. Request host comes from `VITE_API_URL` (`api.js` baseURL). */

const enc = (id) => encodeURIComponent(String(id));

export const routes = {
  auth: {
    login: () => '/v2/auth/login',
    register: () => '/v2/auth/register',
    logout: () => '/v2/auth/logout',
    refresh: () => '/v2/auth/refresh',
    loginDiscord: () => '/v2/auth/login/discord',
    oauthLogin: (provider) => `/v2/auth/login/${enc(provider)}`,
    oauthLink: (provider) => `/v2/auth/oauth/link/${enc(provider)}`,
    oauthCallback: () => '/v2/auth/oauth/callback',
    oauthUnlink: (provider) => `/v2/auth/oauth/unlink/${enc(provider)}`,
    profilePassword: () => '/v2/auth/profile/password',
    verify: {
      email: () => '/v2/auth/verify/email',
      resend: () => '/v2/auth/verify/resend',
      changeEmail: () => '/v2/auth/verify/change-email',
      pendingEmail: () => '/v2/auth/verify/pending-email',
    },
    csrf: () => '/v2/auth/csrf',
    session: () => '/v2/auth/session',
    stepUp: () => '/v2/auth/step-up',
    stepUpEmail: () => '/v2/auth/step-up/email',
    mfa: {
      email: () => '/v2/auth/mfa/email',
      verify: () => '/v2/auth/mfa/verify',
      passkeyOptions: () => '/v2/auth/mfa/passkey/options',
      passkeyVerify: () => '/v2/auth/mfa/passkey/verify',
      totpVerify: () => '/v2/auth/mfa/totp/verify',
      recoveryVerify: () => '/v2/auth/mfa/recovery/verify',
    },
    totp: {
      setup: () => '/v2/auth/totp/setup',
      confirm: () => '/v2/auth/totp/confirm',
      regenerateRecovery: () => '/v2/auth/totp/recovery/regenerate',
      disable: () => '/v2/auth/totp/disable',
    },
    passkeys: {
      list: () => '/v2/auth/passkeys',
      byId: (id) => `/v2/auth/passkeys/${enc(id)}`,
      registerOptions: () => '/v2/auth/passkeys/register/options',
      registerVerify: () => '/v2/auth/passkeys/register/verify',
      loginOptions: () => '/v2/auth/passkeys/login/options',
      loginVerify: () => '/v2/auth/passkeys/login/verify',
    },
    trustedDevices: {
      list: () => '/v2/auth/trusted-devices',
      revoke: (id) => `/v2/auth/trusted-devices/${enc(id)}`,
    },
    oauthReauth: (provider) => `/v2/auth/oauth/reauth/${enc(provider)}`,
    youtubeChannels: {
      setPrimary: (channelId) => `/v2/auth/youtube-channels/${enc(channelId)}/primary`,
      unlink: (channelId) => `/v2/auth/youtube-channels/${enc(channelId)}`,
      videos: (channelId, { q, pageToken } = {}) => {
        const params = new URLSearchParams();
        if (q) params.set('q', q);
        if (pageToken) params.set('pageToken', pageToken);
        const qs = params.toString();
        return `/v2/auth/youtube-channels/${enc(channelId)}/videos${qs ? `?${qs}` : ''}`;
      },
    },
    sessions: {
      list: () => '/v2/auth/sessions',
      revoke: (id) => `/v2/auth/sessions/${enc(id)}`,
      revokeOthers: () => '/v2/auth/sessions',
    },
    oauthApps: {
      list: () => '/v2/auth/oauth-apps',
      revoke: (grantId) => `/v2/auth/oauth-apps/${enc(grantId)}`,
    },
    forgotPassword: {
      request: () => '/v2/auth/forgot-password/request',
      reset: () => '/v2/auth/forgot-password/reset',
    },
    profile: {
      root: () => '/v2/auth/profile',
      me: () => '/v2/auth/profile/me',
      syncRoles: () => '/v2/auth/profile/sync-roles',
      avatar: () => '/v2/auth/profile/avatar',
      delete: () => '/v2/auth/profile/me/delete',
      deleteCancel: () => '/v2/auth/profile/me/delete/cancel',
      player: {
        bannerPreset: () => '/v2/auth/profile/player/banner-preset',
        bannerCustom: () => '/v2/auth/profile/player/banner-custom',
        bio: () => '/v2/auth/profile/player/bio',
        headerSurfaceStyle: () => '/v2/auth/profile/player/header-surface-style',
        headerSurfaceImage: () => '/v2/auth/profile/player/header-surface-image',
      },
    },
  },

  oauth: {
    // SPA page stays at /oauth/consent; JSON APIs are under /v2 so Vite/API never collide
    consent: () => '/v2/oauth/consent',
    consentApprove: () => '/v2/oauth/consent/approve',
    consentDeny: () => '/v2/oauth/consent/deny',
    wellKnown: () => '/.well-known/oauth-authorization-server',
    authorize: () => '/oauth/authorize',
    token: () => '/oauth/token',
    revoke: () => '/oauth/revoke',
    resourceUser: () => '/oauth/resource/user',
  },

  developers: {
    apps: {
      list: () => '/v2/developers/apps',
      byId: (id) => `/v2/developers/apps/${enc(id)}`,
      icon: (id) => `/v2/developers/apps/${enc(id)}/icon`,
    },
    mods: {
      list: () => '/v2/developers/mods',
      byId: (id) => `/v2/developers/mods/${enc(id)}`,
      icon: (id) => `/v2/developers/mods/${enc(id)}/icon`,
      tags: (id) => `/v2/developers/mods/${enc(id)}/tags`,
      versions: (id) => `/v2/developers/mods/${enc(id)}/versions`,
      version: (id, versionId) => `/v2/developers/mods/${enc(id)}/versions/${enc(versionId)}`,
    },
  },

  admin: {
    badges: {
      definitions: () => '/v2/admin/badges/definitions',
      definition: (id) => `/v2/admin/badges/definitions/${enc(id)}`,
      placements: () => '/v2/admin/badges/definitions/placements',
      recompute: (id) => `/v2/admin/badges/definitions/${enc(id)}/recompute`,
      groups: () => '/v2/admin/badges/groups',
      group: (id) => `/v2/admin/badges/groups/${enc(id)}`,
      groupSortOrders: () => '/v2/admin/badges/groups/sort-orders',
      sets: () => '/v2/admin/badges/sets',
      reviews: () => '/v2/admin/badges/reviews',
      review: (id) => `/v2/admin/badges/reviews/${enc(id)}`,
      reviewDecision: (id) => `/v2/admin/badges/reviews/${enc(id)}/decision`,
      reviewPasses: () => '/v2/admin/badges/reviews/passes',
      jobs: () => '/v2/admin/badges/jobs',
      cancel: (id) => `/v2/admin/badges/jobs/${enc(id)}/cancel`,
      timings: (id) => `/v2/admin/badges/jobs/${enc(id)}/timings.csv`,
      backfill: () => '/v2/admin/badges/backfill',
      ownerBounds: () => '/v2/admin/badges/owner-bounds',
      packs: () => '/v2/admin/badges/packs',
      formula: () => '/v2/admin/badges/formula',
      import: () => '/v2/admin/badges/import',
      export: () => '/v2/admin/badges/export',
    },
    statistics: () => '/v2/admin/statistics',
    statisticsRatingsPerUser: () => '/v2/admin/statistics/ratings-per-user',
    statisticsCurationRatingsPerUser: () => '/v2/admin/statistics/curation-ratings-per-user',
    statisticsRatingAccuracy: () => '/v2/admin/statistics/rating-accuracy',
    rating: () => '/v2/admin/rating',
    ratingById: (id) => `/v2/admin/rating/${enc(id)}`,
    ratingDiscord: (id) => `/v2/admin/rating/${enc(id)}/discord`,
    ratingByLevelId: (levelId) => `/v2/admin/rating/by-level/${enc(levelId)}`,
    curationRating: () => '/v2/admin/curation-rating',
    curationRatingById: (id) => `/v2/admin/curation-rating/${enc(id)}`,
    curationRatingByLevelId: (levelId) => `/v2/admin/curation-rating/by-level/${enc(levelId)}`,
    curationRatingSettle: (id) => `/v2/admin/curation-rating/${enc(id)}/settle`,
    curationRatingDetail: (id, userId) => `/v2/admin/curation-rating/${enc(id)}/detail/${enc(userId)}`,
    curationRatingDiscord: (id) => `/v2/admin/curation-rating/${enc(id)}/discord`,
    curationRatingZenDeal: () => '/v2/admin/curation-rating/zen/deal',
    curationRatingZenReport: () => '/v2/admin/curation-rating/zen/report',
    curationRatingZenSession: () => '/v2/admin/curation-rating/zen/session',
    ratingZenDeal: () => '/v2/admin/rating/zen/deal',
    ratingZenReport: () => '/v2/admin/rating/zen/report',
    ratingZenSession: () => '/v2/admin/rating/zen/session',
    creators: {
      byId: (id) => `/v2/admin/creators/${enc(id)}`,
    },
    tournaments: {
      root: () => '/v2/admin/tournaments',
      byId: (id) => `/v2/admin/tournaments/${enc(id)}`,
      tiers: (id) => `/v2/admin/tournaments/${enc(id)}/tiers`,
      placements: (id) => `/v2/admin/tournaments/${enc(id)}/placements`,
      rewards: (id) => `/v2/admin/tournaments/${enc(id)}/rewards`,
      syncEntitlements: (id) =>
        `/v2/admin/tournaments/${enc(id)}/sync-entitlements`,
      syncCredits: (id) =>
        `/v2/admin/tournaments/${enc(id)}/sync-credits`,
      placementSyncCredits: (placementId) =>
        `/v2/admin/tournaments/placements/${enc(placementId)}/sync-credits`,
      nomineeCandidates: (levelId) =>
        `/v2/admin/tournaments/nominee-candidates/${enc(levelId)}`,
      placementNominees: (placementId) =>
        `/v2/admin/tournaments/placements/${enc(placementId)}/nominees`,
      packImport: (id) => `/v2/admin/tournaments/${enc(id)}/pack-import`,
      packImportDiff: (id) =>
        `/v2/admin/tournaments/${enc(id)}/pack-import/diff`,
      packCreate: () => '/v2/admin/tournaments/pack-create',
      seriesReorder: () => '/v2/admin/tournaments/series/reorder',
      tournamentsReorder: () => '/v2/admin/tournaments/reorder',
      placement: (placementId) =>
        `/v2/admin/tournaments/placements/${enc(placementId)}`,
      reward: (rewardId) =>
        `/v2/admin/tournaments/rewards/${enc(rewardId)}`,
      rewardAsset: (rewardId) =>
        `/v2/admin/tournaments/rewards/${enc(rewardId)}/asset`,
      unresolved: () => '/v2/admin/tournaments/unresolved',
      resolveNames: () => '/v2/admin/tournaments/resolve-names',
      import: () => '/v2/admin/tournaments/import',
      series: () => '/v2/admin/tournaments/series',
      seriesById: (id) => `/v2/admin/tournaments/series/${enc(id)}`,
      tierTemplates: () => '/v2/admin/tournaments/tier-templates',
      icon: (id) => `/v2/admin/tournaments/${enc(id)}/icon`,
      cardBackground: (id) =>
        `/v2/admin/tournaments/${enc(id)}/card-background`,
      tierIcon: (tournamentId, tierId) =>
        `/v2/admin/tournaments/${enc(tournamentId)}/tiers/${enc(tierId)}/icon`,
      tierCardBackground: (tournamentId, tierId) =>
        `/v2/admin/tournaments/${enc(tournamentId)}/tiers/${enc(tierId)}/card-background`,
    },

    backup: {
      root: () => '/v2/admin/backup',
      list: () => '/v2/admin/backup/list',
      upload: () => '/v2/admin/backup/upload',
      create: () => '/v2/admin/backup/create',
      rename: (filename) => `/v2/admin/backup/rename/${enc(filename)}`,
      download: (filename) => `/v2/admin/backup/download/${enc(filename)}`,
      delete: (filename) => `/v2/admin/backup/delete/${enc(filename)}`,
      restore: (filename) => `/v2/admin/backup/restore/${enc(filename)}`,
    },
    verifyPassword: () => '/v2/admin/verify-password',
    keyboards: () => '/v2/admin/keyboards',
    keyboardImportKle: () => '/v2/admin/keyboards/geometries/import-kle',
    keyboardGeometryImportKle: (id) => `/v2/admin/keyboards/geometries/${enc(id)}/import-kle`,
    keyboardGeometry: (id) => `/v2/admin/keyboards/geometries/${enc(id)}`,
    keyboardProducts: () => '/v2/admin/keyboards/products',
    keyboardProduct: (id) => `/v2/admin/keyboards/products/${enc(id)}`,
    keyboardSwitches: () => '/v2/admin/keyboards/switches',
    keyboardSwitch: (id) => `/v2/admin/keyboards/switches/${enc(id)}`,
    keyboardFormFactors: () => '/v2/admin/keyboards/form-factors',
    keyboardFormFactorOrder: () => '/v2/admin/keyboards/form-factors/reorder',
    keyboardFormFactor: (slug) => `/v2/admin/keyboards/form-factors/${enc(slug)}`,
    raters: () => '/v2/admin/users/raters',
    auditLog: () => '/v2/admin/audit-log',
    users: {
      root: () => '/v2/admin/users',
      curators: () => '/v2/admin/users/curators',
      grantRole: () => '/v2/admin/users/grant-role',
      revokeRole: () => '/v2/admin/users/revoke-role',
      discord: (discordId) => `/v2/admin/users/discord/${enc(discordId)}`,
      ratingBan: (userId) => `/v2/admin/users/${enc(userId)}/rating-ban`,
      tagVoteBan: (userId) => `/v2/admin/users/${enc(userId)}/tag-vote-ban`,
      notice: (userId) => `/v2/admin/users/${enc(userId)}/notice`,
    },
    submissions: {
      root: () => '/v2/admin/submissions',
      levelsPending: () => '/v2/admin/submissions/levels/pending',
      levelsPendingSearch: () => '/v2/admin/submissions/levels/pending/search',
      passesPending: () => '/v2/admin/submissions/passes/pending',
      passesPendingSearch: () => '/v2/admin/submissions/passes/pending/search',
      jobs: () => '/v2/admin/submissions/jobs',
      //autoApprovePasses: () => '/v2/admin/submissions/auto-approve/passes', DISABLED
      level: (submissionId) => `/v2/admin/submissions/levels/${enc(submissionId)}`,
      levelAction: (submissionId, action) =>
        `/v2/admin/submissions/levels/${enc(submissionId)}/${enc(action)}`,
      levelProfiles: (submissionId) =>
        `/v2/admin/submissions/levels/${enc(submissionId)}/profiles`,
      levelCreatorRequests: (submissionId) =>
        `/v2/admin/submissions/levels/${enc(submissionId)}/creator-requests`,
      levelCreatorRequest: (submissionId, requestId) =>
        `/v2/admin/submissions/levels/${enc(submissionId)}/creator-requests/${enc(requestId)}`,
      levelSong: (submissionId) =>
        `/v2/admin/submissions/levels/${enc(submissionId)}/song`,
      levelSongRequests: (submissionId) =>
        `/v2/admin/submissions/levels/${enc(submissionId)}/song-requests`,
      levelArtist: (submissionId) =>
        `/v2/admin/submissions/levels/${enc(submissionId)}/artist`,
      levelArtistRequests: (submissionId) =>
        `/v2/admin/submissions/levels/${enc(submissionId)}/artist-requests`,
      levelSuffix: (submissionId) =>
        `/v2/admin/submissions/levels/${enc(submissionId)}/suffix`,
      levelVideoLink: (submissionId) =>
        `/v2/admin/submissions/levels/${enc(submissionId)}/video-link`,
      levelNotes: (submissionId) =>
        `/v2/admin/submissions/levels/${enc(submissionId)}/notes`,
      levelTags: (submissionId) =>
        `/v2/admin/submissions/levels/${enc(submissionId)}/tags`,
      levelCreators: (submissionId) =>
        `/v2/admin/submissions/levels/${enc(submissionId)}/creators`,
      levelUpload: (submissionId) =>
        `/v2/admin/submissions/levels/${enc(submissionId)}/upload`,
      levelUploadFromUrl: (submissionId) =>
        `/v2/admin/submissions/levels/${enc(submissionId)}/upload-from-url`,
      levelSelectLevel: (submissionId) =>
        `/v2/admin/submissions/levels/${enc(submissionId)}/select-level`,
      levelReparseChart: (submissionId) =>
        `/v2/admin/submissions/levels/${enc(submissionId)}/reparse-chart`,
      pass: (submissionId) => `/v2/admin/submissions/passes/${enc(submissionId)}`,
      passAction: (submissionId, action) =>
        `/v2/admin/submissions/passes/${enc(submissionId)}/${enc(action)}`,
      passAssignPlayer: (submissionId) =>
        `/v2/admin/submissions/passes/${enc(submissionId)}/assign-player`,
      levelLock: (submissionId) =>
        `/v2/admin/submissions/levels/${enc(submissionId)}/lock`,
      passLock: (submissionId) =>
        `/v2/admin/submissions/passes/${enc(submissionId)}/lock`,
    },
    curations: {
      root: () => '/v2/admin/curations',
      schedules: () => '/v2/admin/curations/schedules',
      types: () => '/v2/admin/curations/types',
      typesSortOrders: () => '/v2/admin/curations/types/sort-orders',
      typesGroupSortOrders: () => '/v2/admin/curations/types/group-sort-orders',
      byId: (id) => `/v2/admin/curations/${enc(id)}`,
      thumbnail: (id) => `/v2/admin/curations/${enc(id)}/thumbnail`,
      level: (levelId) => `/v2/admin/curations/level/${enc(levelId)}`,
      type: (id) => `/v2/admin/curations/types/${enc(id)}`,
      typeIcon: (id) => `/v2/admin/curations/types/${enc(id)}/icon`,
    },
    discord: {
      guilds: () => '/v2/admin/discord/guilds',
      guild: (guildId) => `/v2/admin/discord/guilds/${enc(guildId)}`,
      guildRoles: (guildId) => `/v2/admin/discord/guilds/${enc(guildId)}/roles`,
      guildRole: (guildId, roleId) =>
        `/v2/admin/discord/guilds/${enc(guildId)}/roles/${enc(roleId)}`,
      guildRolesReorder: (guildId) =>
        `/v2/admin/discord/guilds/${enc(guildId)}/roles/reorder`,
      syncUser: (userId) => `/v2/admin/discord/sync/user/${enc(userId)}`,
    },
    oauthClients: {
      list: () => '/v2/admin/oauth-clients',
      byId: (id) => `/v2/admin/oauth-clients/${enc(id)}`,
      action: (id, action) => `/v2/admin/oauth-clients/${enc(id)}/${enc(action)}`,
    },
    mods: {
      root: () => '/v2/admin/mods',
      byId: (id) => `/v2/admin/mods/${enc(id)}`,
      icon: (id) => `/v2/admin/mods/${enc(id)}/icon`,
      assignees: (id) => `/v2/admin/mods/${enc(id)}/assignees`,
      assignee: (id, userId) => `/v2/admin/mods/${enc(id)}/assignees/${enc(userId)}`,
      tags: () => '/v2/admin/mods/tags',
      tag: (id) => `/v2/admin/mods/tags/${enc(id)}`,
      modTags: (id) => `/v2/admin/mods/${enc(id)}/tags`,
      versions: (id) => `/v2/admin/mods/${enc(id)}/versions`,
      version: (id, versionId) => `/v2/admin/mods/${enc(id)}/versions/${enc(versionId)}`,
      merge: (id) => `/v2/admin/mods/${enc(id)}/merge`,
    },
    botMods: {
      root: () => '/v2/admin/bot-mods',
      sync: () => '/v2/admin/bot-mods/sync',
      byId: (botId) => `/v2/admin/bot-mods/${enc(botId)}`,
      link: (botId) => `/v2/admin/bot-mods/${enc(botId)}/link`,
    },
    translationContributors: (lang) =>
      `/v2/admin/translation-contributors/${enc(lang)}`,
    rules: {
      catalog: (scope) => `/v2/admin/rules?scope=${enc(scope)}`,
      policy: () => '/v2/admin/rules/policy',
      groups: () => '/v2/admin/rules/groups',
      reorderGroups: () => '/v2/admin/rules/groups/reorder',
      group: (id) => `/v2/admin/rules/groups/${enc(id)}`,
      groupLocale: (id, languageCode) => `/v2/admin/rules/groups/${enc(id)}/locales/${enc(languageCode)}`,
      rules: () => '/v2/admin/rules/rules',
      reorderRules: () => '/v2/admin/rules/rules/reorder',
      rule: (id) => `/v2/admin/rules/rules/${enc(id)}`,
      ruleLocale: (id, languageCode) => `/v2/admin/rules/rules/${enc(id)}/locales/${enc(languageCode)}`,
      player: (id) => `/v2/admin/rules/players/${enc(id)}`,
      playerActions: (id) => `/v2/admin/rules/players/${enc(id)}/actions`,
      appeal: (id) => `/v2/admin/rules/players/${enc(id)}/appeal`,
      withdraw: (id) => `/v2/admin/rules/incidents/${enc(id)}/withdraw`,
      level: (id) => `/v2/admin/rules/levels/${enc(id)}`,
    },
    usefulLinks: {
      root: () => '/v2/admin/useful-links',
      byId: (id) => `/v2/admin/useful-links/${enc(id)}`,
      sortOrders: () => '/v2/admin/useful-links/sort-orders',
      groups: () => '/v2/admin/useful-links/groups',
      groupById: (id) => `/v2/admin/useful-links/groups/${enc(id)}`,
      groupSortOrders: () => '/v2/admin/useful-links/groups/sort-orders',
      groupAssignments: () => '/v2/admin/useful-links/group-assignments',
      locales: (id) => `/v2/admin/useful-links/${enc(id)}/locales`,
      locale: (id, languageCode) =>
        `/v2/admin/useful-links/${enc(id)}/locales/${enc(languageCode)}`,
      groupLocales: (id) => `/v2/admin/useful-links/groups/${enc(id)}/locales`,
      groupLocale: (id, languageCode) =>
        `/v2/admin/useful-links/groups/${enc(id)}/locales/${enc(languageCode)}`,
    },
  },

  database: {
    statistics: () => '/v2/database/statistics',
    references: () => '/v2/database/references',
    referencesByLevel: (levelId) => `/v2/database/references/level/${enc(levelId)}`,
    referencesBulk: (diffId) => `/v2/database/references/bulk/${enc(diffId)}`,
    curationReferences: () => '/v2/database/curation-references',
    curationReferencesBulk: (curationTypeId) =>
      `/v2/database/curation-references/bulk/${enc(curationTypeId)}`,
    referenceWatches: () => '/v2/database/references/watches',
    referenceWatch: (difficultyId) => `/v2/database/references/watches/${enc(difficultyId)}`,
    referenceWatchGroup: () => '/v2/database/references/watches/group',
    allLevels: () => '/v2/database/levels/all-levels',
    songs: {
      root: () => '/v2/database/songs',
      byId: (id) => `/v2/database/songs/${enc(id)}`,
      merge: (id) => `/v2/database/songs/${enc(id)}/merge`,
      split: (id) => `/v2/database/songs/${enc(id)}/split`,
      credits: (id) => `/v2/database/songs/${enc(id)}/credits`,
      credit: (id, creditId) =>
        `/v2/database/songs/${enc(id)}/credits/${enc(creditId)}`,
      evidences: (id) => `/v2/database/songs/${enc(id)}/evidences`,
      evidence: (id, evidenceId) =>
        `/v2/database/songs/${enc(id)}/evidences/${enc(evidenceId)}`,
      evidencesUpload: (id) => `/v2/database/songs/${enc(id)}/evidences/upload`,
      levelsInfo: (id) => `/v2/database/songs/${enc(id)}/levels/info`,
      levelsSuffix: (id) => `/v2/database/songs/${enc(id)}/levels/suffix`,
    },
    tournaments: {
      root: () => '/v2/database/tournaments',
      series: () => '/v2/database/tournaments/series',
      byId: (id) => `/v2/database/tournaments/${enc(id)}`,
    },
    artists: {
      root: () => '/v2/database/artists',
      byId: (id) => `/v2/database/artists/${enc(id)}`,
      merge: (id) => `/v2/database/artists/${enc(id)}/merge`,
      split: (id) => `/v2/database/artists/${enc(id)}/split`,
      relations: (id) => `/v2/database/artists/${enc(id)}/relations`,
      relation: (id, relatedArtistId) =>
        `/v2/database/artists/${enc(id)}/relations/${enc(relatedArtistId)}`,
      avatar: (id) => `/v2/database/artists/${enc(id)}/avatar`,
      evidences: (id) => `/v2/database/artists/${enc(id)}/evidences`,
      evidence: (id, evidenceId) =>
        `/v2/database/artists/${enc(id)}/evidences/${enc(evidenceId)}`,
      evidencesUpload: (id) => `/v2/database/artists/${enc(id)}/evidences/upload`,
      assignedUser: (id) => `/v2/database/artists/${enc(id)}/assigned-user`,
    },
    levels: {
      root: () => '/v2/database/levels',
      byId: (id) => `/v2/database/levels/${enc(id)}`,
      byIdQuery: (id) => `/v2/database/levels/byId/${enc(id)}`,
      references: () => '/v2/database/levels/references',
      own: (id) => `/v2/database/levels/own/${enc(id)}`,
      swapPayload: (id) =>
        `/v2/database/levels/${enc(id)}/swap-payload`,
      curationDisplay: (id) =>
        `/v2/database/levels/${enc(id)}/curation-display`,
      tournamentAppearances: (id) =>
        `/v2/database/levels/${enc(id)}/tournament-appearances`,
      packs: {
        root: () => '/v2/database/levels/packs',
        favorites: () => '/v2/database/levels/packs/favorites',
        folders: {
          root: () => '/v2/database/levels/packs/folders',
          reorder: () => '/v2/database/levels/packs/folders/reorder',
          byId: (folderId) => `/v2/database/levels/packs/folders/${enc(folderId)}`,
        },
        byId: (packId) => `/v2/database/levels/packs/${enc(packId)}`,
        cdnData: (packId) => `/v2/database/levels/packs/${enc(packId)}/cdnData`,
        tree: (packId) => `/v2/database/levels/packs/${enc(packId)}/tree`,
        items: (packId) => `/v2/database/levels/packs/${enc(packId)}/items`,
        itemsCommit: (packId) =>
          `/v2/database/levels/packs/${enc(packId)}/items/commit`,
        validateItems: (packId) =>
          `/v2/database/levels/packs/${enc(packId)}/items/validate-levels`,
        item: (packId, itemId) =>
          `/v2/database/levels/packs/${enc(packId)}/items/${enc(itemId)}`,
        downloadLink: (packId) =>
          `/v2/database/levels/packs/${enc(packId)}/download-link`,
        levels: (packId) => `/v2/database/levels/packs/${enc(packId)}/levels`,
        level: (packId, levelId) =>
          `/v2/database/levels/packs/${enc(packId)}/levels/${enc(levelId)}`,
        levelsReorder: (packId) =>
          `/v2/database/levels/packs/${enc(packId)}/levels/reorder`,
        favorite: (packId) => `/v2/database/levels/packs/${enc(packId)}/favorite`,
        icon: (packId) => `/v2/database/levels/packs/${enc(packId)}/icon`,
        transferOwnership: (packId) =>
          `/v2/database/levels/packs/${enc(packId)}/transfer-ownership`,
        usersSearch: (query) =>
          `/v2/database/levels/packs/users/search/${enc(query)}`,
      },
      unannouncedNew: () => '/v2/database/levels/unannounced/new',
      unannouncedRerates: () => '/v2/database/levels/unannounced/rerates',
      unannouncedCurations: () => '/v2/database/levels/unannounced/curations',
      unannouncedCurationRerates: () => '/v2/database/levels/unannounced/curation-rerates',
      aliases: (levelId) => `/v2/database/levels/${enc(levelId)}/aliases`,
      alias: (levelId, aliasId) =>
        `/v2/database/levels/${enc(levelId)}/aliases/${enc(aliasId)}`,
      aliasPropagationCount: (levelId) =>
        `/v2/database/levels/alias-propagation-count/${enc(levelId)}`,
      links: (id) => `/v2/database/levels/${enc(id)}/links`,
      linkMember: (id, memberId) =>
        `/v2/database/levels/${enc(id)}/links/${enc(memberId)}`,
      isLiked: (id) => `/v2/database/levels/${enc(id)}/isLiked`,
      clearState: (id) => `/v2/database/levels/${enc(id)}/clearState`,
      cdnData: (id) => `/v2/database/levels/${enc(id)}/cdnData`,
      ratings: (id) => `/v2/database/levels/${enc(id)}/ratings`,
      curationRatings: (id) => `/v2/database/levels/${enc(id)}/curation-ratings`,
      timeout: (id) => `/v2/database/levels/${enc(id)}/timeout`,
      like: (id) => `/v2/database/levels/${enc(id)}/like`,
      communityTags: (id) => `/v2/database/levels/${enc(id)}/community-tags`,
      communityTagVote: (id, tagId) =>
        `/v2/database/levels/${enc(id)}/community-tags/${enc(tagId)}`,
      difficulty: (id) => `/v2/database/levels/${enc(id)}/difficulty`,
      toggleHidden: (id) => `/v2/database/levels/${enc(id)}/toggle-hidden`,
      restore: (id) => `/v2/database/levels/${enc(id)}/restore`,
      permanent: (id) => `/v2/database/levels/${enc(id)}/permanent`,
      refreshTags: (id) => `/v2/database/levels/${enc(id)}/refresh-tags`,
      chartStats: (id) => `/v2/database/levels/${enc(id)}/chart-stats`,
      xaccCurve: (id) => `/v2/database/levels/${enc(id)}/xacc-curve`,
      cdnZipMetadata: (fileId) => `/v2/database/levels/cdn-zip-metadata/${enc(fileId)}`,
    },
    passes: {
      root: () => '/v2/database/passes',
      byId: (id) => `/v2/database/passes/byId/${enc(id)}`,
      byIdPath: (id) => `/v2/database/passes/${enc(id)}`,
      level: (levelId) => `/v2/database/passes/level/${enc(levelId)}`,
      levelPlacement: (levelId) => `/v2/database/passes/level/${enc(levelId)}/placement`,
      levelCalculatorPlayer: (levelId) =>
        `/v2/database/passes/level/${enc(levelId)}/calculator-player`,
      unannouncedNew: () => '/v2/database/passes/unannounced/new',
      unannouncedDelayed: () => '/v2/database/passes/unannounced/delayed',
      announcementDelay: (id) => `/v2/database/passes/${enc(id)}/announcement-delay`,
      announcementDelayRelease: () => '/v2/database/passes/announcement-delay/release',
      feelingRating: (id) => `/v2/database/passes/${enc(id)}/feeling-rating`,
      self: (id) => `/v2/database/passes/${enc(id)}/self`,
      replayVisuals: (id) => `/v2/database/passes/${enc(id)}/replay-visuals`,
      replayVisualVisibility: (id, presetId) => `/v2/database/passes/${enc(id)}/replay-visuals/${enc(presetId)}/visibility`,
      toggleHidden: (id) => `/v2/database/passes/${enc(id)}/toggle-hidden`,
      restore: (id) => `/v2/database/passes/${enc(id)}/restore`,
      isLiked: (id) => `/v2/database/passes/${enc(id)}/isLiked`,
      like: (id) => `/v2/database/passes/${enc(id)}/like`,
    },
    levelRequests: {
      root: () => '/v2/database/level-requests',
      mine: () => '/v2/database/level-requests/mine',
      openCounts: () => '/v2/database/level-requests/open-counts',
      byId: (id) => `/v2/database/level-requests/${enc(id)}`,
      forRating: (ratingId) => `/v2/database/level-requests/for-rating/${enc(ratingId)}`,
      eligibility: (levelId, passId) => {
        const path = `/v2/database/level-requests/eligibility/${enc(levelId)}`;
        if (passId == null || passId === '') return path;
        return `${path}?passId=${enc(passId)}`;
      },
      create: (levelId) => `/v2/database/level-requests/level/${enc(levelId)}`,
      createBanAppeal: () => '/v2/database/level-requests/ban-appeal',
      withdraw: (id) => `/v2/database/level-requests/${enc(id)}/withdraw`,
      staff: (id) => `/v2/database/level-requests/${enc(id)}/staff`,
      actions: (id) => `/v2/database/level-requests/${enc(id)}/actions`,
      bulkActions: () => '/v2/database/level-requests/bulk-actions',
      selectLevel: (id) => `/v2/database/level-requests/${enc(id)}/select-level`,
      discord: (id) => `/v2/database/level-requests/${enc(id)}/discord`,
    },
    players: {
      root: () => '/v2/database/players',
      create: () => '/v2/database/players/create',
      byId: (id) => `/v2/database/players/${enc(id)}`,
      modifiers: (playerId) => `/v2/database/players/${enc(playerId)}/modifiers`,
      modifiersGenerate: () => '/v2/database/players/modifiers/generate',
      merge: (playerId) => `/v2/database/players/${enc(playerId)}/merge`,
      name: (playerId) => `/v2/database/players/${enc(playerId)}/name`,
      country: (playerId) => `/v2/database/players/${enc(playerId)}/country`,
      aliases: (playerId) => `/v2/database/players/${enc(playerId)}/aliases`,
      ban: (playerId) => `/v2/database/players/${enc(playerId)}/ban`,
      rerateRequestBan: (playerId) =>
        `/v2/database/players/${enc(playerId)}/rerate-request-ban`,
      pauseSubmissions: (playerId) =>
        `/v2/database/players/${enc(playerId)}/pause-submissions`,
    },
    creators: {
      root: () => '/v2/database/creators',
      search: (query) => `/v2/database/creators/search/${enc(query)}`,
      byId: (id) => `/v2/database/creators/byId/${enc(id)}`,
      pathById: (id) => `/v2/database/creators/${enc(id)}`,
      merge: () => '/v2/database/creators/merge',
      split: () => '/v2/database/creators/split',
      levelsAudit: () => '/v2/database/creators/levels-audit',
      assignCreatorToUser: (userOrPlayerId, creatorId) =>
        `/v2/database/creators/assign-creator-to-user/${enc(userOrPlayerId)}/${enc(creatorId)}`,
      removeCreatorFromUser: (userId) =>
        `/v2/database/creators/remove-creator-from-user/${enc(userId)}`,
      discord: (creatorId, discordId) =>
        `/v2/database/creators/${enc(creatorId)}/discord/${enc(discordId)}`,
      level: (levelId) => `/v2/database/creators/level/${enc(levelId)}`,
      levelTeam: (levelId) => `/v2/database/creators/level/${enc(levelId)}/team`,
      teams: {
        root: () => '/v2/database/creators/teams',
        search: (query) => `/v2/database/creators/teams/search/${enc(query)}`,
        byId: (id) => `/v2/database/creators/teams/byId/${enc(id)}`,
        pathById: (id) => `/v2/database/creators/teams/${enc(id)}`,
      },
    },
    difficulties: {
      root: () => '/v2/database/difficulties',
      hash: () => '/v2/database/difficulties/hash',
      tags: () => '/v2/database/difficulties/tags',
      tag: (tagId) => `/v2/database/difficulties/tags/${enc(tagId)}`,
      tagGroups: () => '/v2/database/difficulties/tags/groups',
      tagGroup: (groupId) => `/v2/database/difficulties/tags/groups/${enc(groupId)}`,
      sortOrders: () => '/v2/database/difficulties/sort-orders',
      tagsSortOrders: () => '/v2/database/difficulties/tags/sort-orders',
      tagsGroupSortOrders: () => '/v2/database/difficulties/tags/group-sort-orders',
      roles: () => '/v2/database/difficulties/roles',
      role: (roleId) => `/v2/database/difficulties/roles/${enc(roleId)}`,
      channels: () => '/v2/database/difficulties/channels',
      channel: (channelId) => `/v2/database/difficulties/channels/${enc(channelId)}`,
      byId: (id) => `/v2/database/difficulties/${enc(id)}`,
      directives: (id) => `/v2/database/difficulties/${enc(id)}/directives`,
      levelTags: (levelId) => `/v2/database/difficulties/levels/${enc(levelId)}/tags`,
      levelCommunityTagVoteBlocks: (levelId) =>
        `/v2/database/difficulties/levels/${enc(levelId)}/community-tag-vote-blocks`,
    },
  },

  badgesV3: {
    player: (playerId) => `/v3/badges/players/${enc(playerId)}`,
    equipPlayer: (playerId) => `/v3/badges/players/${enc(playerId)}/equip`,
    creator: (creatorId) => `/v3/badges/creators/${enc(creatorId)}`,
    equipCreator: (creatorId) => `/v3/badges/creators/${enc(creatorId)}/equip`,
    playerPasses: (playerId) => `/v3/badges/players/${enc(playerId)}/passes`,
    creatorPasses: (creatorId) => `/v3/badges/creators/${enc(creatorId)}/passes`,
    playerRequests: (playerId) => `/v3/badges/players/${enc(playerId)}/requests`,
    creatorRequests: (creatorId) => `/v3/badges/creators/${enc(creatorId)}/requests`,
    request: (id) => `/v3/badges/requests/${enc(id)}`,
    withdraw: (id) => `/v3/badges/requests/${enc(id)}/withdraw`,
  },

  playersV3: {
    root: () => '/v3/players',
    search: () => '/v3/players/search',
    profile: (playerId) => `/v3/players/${enc(playerId)}/profile`,
    follow: (playerId) => `/v3/players/${enc(playerId)}/follow`,
    note: (playerId) => `/v3/players/${enc(playerId)}/note`,
    followers: (playerId) => `/v3/players/${enc(playerId)}/followers`,
    passes: (playerId) => `/v3/players/${enc(playerId)}/passes`,
    rankHistory: (playerId) => `/v3/players/${enc(playerId)}/rank-history`,
    leaderboard: () => '/v3/players/leaderboard',
    leaderboardAround: () => '/v3/players/leaderboard/around',
    leaderboardHistory: () => '/v3/players/leaderboard-history',
    leaderboardHistoryBounds: () => '/v3/players/leaderboard-history/bounds',
    meAliases: () => '/v3/players/me/aliases',
    meBio: () => '/v3/players/me/bio',
    meProfileModules: () => '/v3/players/me/profile-modules',
    keyboardSetups: (playerId) => `/v3/players/${enc(playerId)}/keyboard-setups`,
    meKeyboardSetups: () => '/v3/players/me/keyboard-setups',
    meKeyboardRigs: () => '/v3/players/me/keyboard-setups/rigs',
    meKeyboardRig: (rigId) => `/v3/players/me/keyboard-setups/rigs/${enc(rigId)}`,
    meKeyboardImport: () => '/v3/players/me/keyboard-setups/rigs/import',
    meKeyboardRevision: (rigId) => `/v3/players/me/keyboard-setups/rigs/${enc(rigId)}/revisions`,
    meKeyboardLane: (laneId) => `/v3/players/me/keyboard-setups/lanes/${enc(laneId)}`,
    mePassKeyboardSetup: (passId) => `/v3/players/me/passes/${enc(passId)}/keyboard-setup`,
    meShowFollowerCount: () => '/v3/players/me/show-follower-count',
    meBioCanvas: () => '/v3/players/me/bio-canvas',
    meBioCanvasImage: () => '/v3/players/me/bio-canvas/image',
    meTufStellarIconVariant: () => '/v3/players/me/tuf-stellar-icon-variant',
    meFeaturedPlacements: () => '/v3/players/me/featured-placements',
    mePlacementDisplay: () => '/v3/players/me/placement-display',
    meEquippedCosmetic: () => '/v3/players/me/equipped-cosmetic',
    mePlacementEntitlements: () => '/v3/players/me/placement-entitlements',
  },

  keyboardsV3: {
    catalog: () => '/v3/keyboards/catalog',
    current: () => '/v3/keyboards/current',
  },


  levelsV3: {
    upload: (levelId) => `/v3/levels/${enc(levelId)}/upload`,
    uploadFromUrl: (levelId) => `/v3/levels/${enc(levelId)}/upload-from-url`,
    selectLevel: (levelId) => `/v3/levels/${enc(levelId)}/select-level`,
    reparseChart: (levelId) => `/v3/levels/${enc(levelId)}/reparse-chart`,
    team: (levelId) => `/v3/levels/${enc(levelId)}/team`,
  },

  teamsV3: {
    root: () => '/v3/teams',
    search: () => '/v3/teams/search',
    byId: (id) => `/v3/teams/${enc(id)}`,
  },

  billingV3: {
    me: () => '/v3/billing/me',
    meEvents: () => '/v3/billing/me/events',
    recipientSearch: () => '/v3/billing/recipient-search',
    adminGrants: {
      root: () => '/v3/billing/admin/grants',
      recipientSearch: () => '/v3/billing/admin/grants/recipient-search',
      retract: (grantId) => `/v3/billing/admin/grants/${enc(grantId)}/retract`,
    },
    stripe: {
      checkout: () => '/v3/billing/stripe/checkout',
      checkoutStatus: () => '/v3/billing/stripe/checkout-status',
      refundPreview: () => '/v3/billing/stripe/refund-preview',
      refund: () => '/v3/billing/stripe/refund',
    },
  },

  followsV3: {
    mePublic: () => '/v3/follows/me/public',
  },

  preferencesV3: {
    me: () => '/v3/preferences/me',
  },

  profileCustomizationV3: {
    root: () => '/v3/profile-customization',
    link: (unit) => `/v3/profile-customization/${encodeURIComponent(String(unit))}/link`,
    unlink: (unit) => `/v3/profile-customization/${encodeURIComponent(String(unit))}/unlink`,
  },

  creatorsV3: {
    root: () => '/v3/creators',
    profile: (creatorId) => `/v3/creators/${enc(creatorId)}/profile`,
    follow: (creatorId) => `/v3/creators/${enc(creatorId)}/follow`,
    note: (creatorId) => `/v3/creators/${enc(creatorId)}/note`,
    followers: (creatorId) => `/v3/creators/${enc(creatorId)}/followers`,
    leaderboard: () => '/v3/creators/leaderboard',
    leaderboardAround: () => '/v3/creators/leaderboard/around',
    managedUpdate: (creatorId) => `/v3/creators/${enc(creatorId)}/managed-update`,
    displayCurationTypes: (creatorId) =>
      `/v3/creators/${enc(creatorId)}/display-curation-types`,
    meName: () => '/v3/creators/me/name',
    meAliases: () => '/v3/creators/me/aliases',
    meBio: () => '/v3/creators/me/bio',
    meProfileModules: () => '/v3/creators/me/profile-modules',
    meShowFollowerCount: () => '/v3/creators/me/show-follower-count',
    meBioCanvas: () => '/v3/creators/me/bio-canvas',
    meBioCanvasImage: () => '/v3/creators/me/bio-canvas/image',
    meUploadConditions: () => '/v3/creators/me/upload-conditions',
    meVerificationStatus: () => '/v3/creators/me/verification-status',
    tufStellarIconVariant: (creatorId) =>
      `/v3/creators/${enc(creatorId)}/tuf-stellar-icon-variant`,
    bannerPreset: (creatorId) => `/v3/creators/${enc(creatorId)}/banner-preset`,
    bannerCustom: (creatorId) => `/v3/creators/${enc(creatorId)}/banner-custom`,
    headerSurfaceStyle: (creatorId) =>
      `/v3/creators/${enc(creatorId)}/header-surface-style`,
    headerSurfaceImage: (creatorId) =>
      `/v3/creators/${enc(creatorId)}/header-surface-image`,
    meFeaturedPlacements: () => '/v3/creators/me/featured-placements',
    mePlacementDisplay: () => '/v3/creators/me/placement-display',
    meEquippedCosmetic: () => '/v3/creators/me/equipped-cosmetic',
    mePlacementEntitlements: () => '/v3/creators/me/placement-entitlements',
  },


  media: {
    videoDetails: (url) => `/v2/media/video-details/${enc(url)}`,
    resolveVideoUrl: (url) => `/v2/media/resolve-video-url?url=${enc(url)}`,
    wheelImage: (seed) => `/v2/media/wheel-image/${seed}`,
  },

  webhook: {
    root: () => '/v2/webhook',
    levels: () => '/v2/webhook/levels',
    rerates: () => '/v2/webhook/rerates',
    passes: () => '/v2/webhook/passes',
    announcementJobs: (kind) =>
      `/v2/webhook/announcement-jobs?kind=${encodeURIComponent(kind)}`,
    discardAnnouncementJob: (requestId) =>
      `/v2/webhook/announcement-jobs/${encodeURIComponent(requestId)}/discard`,
    silentRemoveLevels: () => '/v2/webhook/silent-remove/levels',
    silentRemoveRerates: () => '/v2/webhook/silent-remove/rerates',
    silentRemovePasses: () => '/v2/webhook/silent-remove/passes',
    silentRemoveCurations: () => '/v2/webhook/silent-remove/curations',
    curations: () => '/v2/webhook/curations',
    curationRerates: () => '/v2/webhook/curation-rerates',
  },

  notifications: {
    list: (params) => {
      const search = new URLSearchParams();
      if (params?.cursor != null) search.set('cursor', String(params.cursor));
      if (params?.limit != null) search.set('limit', String(params.limit));
      const qs = search.toString();
      return qs ? `/v2/notifications?${qs}` : '/v2/notifications';
    },
    unreadCount: () => '/v2/notifications/unread-count',
    read: (id) => `/v2/notifications/${enc(id)}/read`,
    hide: (id) => `/v2/notifications/${enc(id)}/hide`,
    readAll: () => '/v2/notifications/read-all',
    seen: () => '/v2/notifications/seen',
    preferences: () => '/v2/notifications/preferences',
    pushVapidKey: () => '/v2/notifications/push/vapid-key',
    pushSubscribe: () => '/v2/notifications/push/subscribe',
    pushDevices: (deviceKey) => {
      const search = new URLSearchParams();
      if (deviceKey) search.set('deviceKey', deviceKey);
      const qs = search.toString();
      return qs ? `/v2/notifications/push/devices?${qs}` : '/v2/notifications/push/devices';
    },
    pushDevice: (id) => `/v2/notifications/push/devices/${enc(id)}`,
    chartClears: (levelId) => `/v2/notifications/chart-clears/${enc(levelId)}`,
  },
  events: () => '/v2/events',
  health: {
    latency: () => '/v2/health/latency',
  },
  upload: {
    root: () => '/v2/upload',
    init: () => '/v2/upload/init',
    session: (sessionId) => `/v2/upload/sessions/${enc(sessionId)}`,
    sessionComplete: (sessionId) => `/v2/upload/sessions/${enc(sessionId)}/complete`,
    sessionChunk: (sessionId, index) =>
      `/v2/upload/sessions/${enc(sessionId)}/chunks/${enc(String(index))}`,
  },
  jobs: {
    byId: (jobId) => `/v2/jobs/${enc(jobId)}`,
    stream: (jobId) => `/v2/jobs/${enc(jobId)}/stream`,
  },
  external: {
    autorate: (ratingId) => `/v2/external/autorate/${enc(ratingId)}`,
  },
  utils: {
    languages: () => '/v2/utils/languages',
    verifyTranslations: () => '/v2/utils/verify-translations',
    downloadTranslations: (lang) => `/v2/utils/download-translations/${lang}`,
  },
  usefulLinks: {
    list: () => '/v2/useful-links',
  },
  rules: {
    catalog: (scope, lang) => `/v2/rules?scope=${enc(scope)}&lang=${enc(lang || 'en')}`,
    mine: () => '/v2/rules/mine',
    level: (id) => `/v2/rules/levels/${enc(id)}`,
  },
  mods: {
    list: () => '/v2/mods',
    tags: () => '/v2/mods/tags',
    bySlug: (slug) => `/v2/mods/${enc(slug)}`,
    bySlugVersion: (slug, version) => `/v2/mods/${enc(slug)}/${enc(version)}`,
    download: (slug) => `/v2/mods/${enc(slug)}/download`,
    downloadVersion: (slug, version) => `/v2/mods/${enc(slug)}/${enc(version)}/download`,
    like: (slug) => `/v2/mods/${enc(slug)}/like`,
    isLiked: (slug) => `/v2/mods/${enc(slug)}/isLiked`,
    report: (slug) => `/v2/mods/${enc(slug)}/report`,
  },
  form: {
    pass: {
      root: () => '/v2/form/pass',
      submit: () => '/v2/form/pass/submit',
      item: (submissionId) => `/v2/form/pass/${enc(submissionId)}`,
    },
    level: {
      root: () => '/v2/form/level',
      validate: () => '/v2/form/level/validate',
      submit: () => '/v2/form/level/submit',
      selectLevel: () => '/v2/form/level/select-level',
    },
    submissions: {
      root: () => '/v2/form/submissions',
    },
  },
};
