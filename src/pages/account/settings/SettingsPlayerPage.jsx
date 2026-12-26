import { routes } from '@/api/routes';
// tuf-search: #SettingsPlayerPage #settingsPlayerPage #account #settings
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useDifficultyContext } from "@/contexts/DifficultyContext";
import api from "@/utils/api";
import { ensureAuthSession, isNoTokenAuthError } from "@/utils/ensureAuthSession";
import { formatNumber } from "@/utils";
import { formatAccuracyRatio } from "@/utils/statFormatters";
import ProfileHeader from "@/components/account/ProfileHeader/ProfileHeader";
import ProfileBannerEditor from "@/components/account/ProfileBannerEditor/ProfileBannerEditor";
import ProfileHeaderSurfaceEditor from "@/components/account/ProfileHeaderSurfaceEditor/ProfileHeaderSurfaceEditor";
import { TournamentCosmeticsEditorLauncher } from "@/components/account/TournamentCosmeticsEditor";
import { listEditablePlacements } from "@/utils/tournamentPlacements";

import { BioCanvasEditorLauncher } from "@/components/account/BioCanvasEditor";
import {
  SettingsPreviewSection,
  SettingsSectionPreviewControls,
} from "@/components/account/SettingsPreviewSection/SettingsPreviewSection";
import {
  getEffectiveProfileBannerUrl,
  getEffectiveProfileHeaderSurface,
  isTufStellarAccessActive,
  normalizeTufStellarIconVariant,
  resolveStellarEntitlementSubject,
} from "@/utils/profileBanners";
import { ExternalLinkIcon, ChevronIcon } from "@/components/common/icons";
import { Collapsible, CollapsibleContent } from "@/components/common/Collapsible";
import { SettingsSaveField } from "@/components/account/SettingsSaveField/SettingsSaveField";
import { SettingsStellarIconField } from "@/components/account/SettingsSaveField/SettingsStellarIconField";
import { useSettings } from "@/contexts/SettingsContext";
import { buildPlayerStatGroups } from "@/utils/profileStatGroups";
import { buildPlayerIconSlots, difficultyAchievementKindById, profileDifficultyClearCounts } from "@/utils/profileIconSlots";
import {
  mergeOptimisticAliasNameList,
  mergeOptimisticAliasRows,
  normalizeProfileAliasNames,
  readProfileAliasNamesChronological,
} from "@/utils/profileAliasNames";
import { isTufStellarEnabledForUser } from "@/utils/tufStellarFeature";
import { getDisplayBioText } from "@/utils/bioCanvas";
import { ProfileCustomizationSyncControl } from "@/components/account/ProfileCustomizationSyncControl/ProfileCustomizationSyncControl";
import { ProfileModulesEditor } from "@/components/account/ProfileModules";
import {
  cloneModulesDocument,
  documentsEqual,
} from "@/utils/profileModules";
import "./settingsSubPage.css";

const MAX_PLAYER_ALIASES = 100;

function readAliasNamesFromProfile(profile) {
  return readProfileAliasNamesChronological(
    profile,
    profile?.user?.nickname ?? profile?.name,
  );
}

const SettingsPlayerPage = () => {
  const { t } = useTranslation(["pages", "common"]);
  const { user, fetchUser } = useAuth();
  const {
    profileBannerExpanded,
    setProfileBannerExpanded,
    previewFocusSectionId,
    headerSurfaceEditorOpen,
  } = useSettings();
  const { difficultyDict, difficulties } = useDifficultyContext();
  const playerId = user?.playerId != null ? Number(user.playerId) : null;

  const [playerData, setPlayerData] = useState(null);
  const [playerBadges, setPlayerBadges] = useState([]);
  const [playerBadgeClearsByDifficulty, setPlayerBadgeClearsByDifficulty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [nicknameDraft, setNicknameDraft] = useState("");
  const [nicknameSaving, setNicknameSaving] = useState(false);
  const [nicknameFieldError, setNicknameFieldError] = useState("");
  const [aliasList, setAliasList] = useState([]);
  const [newAliasInput, setNewAliasInput] = useState("");
  const [aliasSaving, setAliasSaving] = useState(false);
  const [aliasFieldError, setAliasFieldError] = useState("");
  const [bioDraft, setBioDraft] = useState("");
  const [bioSaving, setBioSaving] = useState(false);
  const [bioFieldError, setBioFieldError] = useState("");
  /** `undefined` = follow server; `null` = draft “use default”; string = draft preset path. */
  const [bannerPresetDraft, setBannerPresetDraft] = useState(undefined);
  /** `undefined` = server; object/null = draft bio canvas */
  const [bioCanvasDraft, setBioCanvasDraft] = useState(undefined);
  /** `undefined` = server; object/null = draft surface style */
  const [headerSurfaceStyleDraft, setHeaderSurfaceStyleDraft] = useState(undefined);
  const [stellarVariantDraft, setStellarVariantDraft] = useState(null);
  const [stellarVariantSaving, setStellarVariantSaving] = useState(false);
  const [followerCountSaving, setFollowerCountSaving] = useState(false);
  /** `undefined` = follow server */
  const [modulesDraft, setModulesDraft] = useState(undefined);
  const [modulesSaving, setModulesSaving] = useState(false);
  const [modulesFieldError, setModulesFieldError] = useState("");

  const canProfileSync = Boolean(user?.playerId && user?.creatorId);
  const presentationSync = playerData?.presentationSync;

  const fetchProfile = useCallback(async (options = {}) => {
    const background = Boolean(options.background);
    if (playerId == null || !Number.isFinite(playerId)) {
      if (!background) {
        setLoading(false);
        setPlayerData(null);
      }
      return;
    }
    if (!background) {
      setLoading(true);
      setError(false);
    }
    try {
      const response = await api.get(`${routes.playersV3.root()}/${playerId}/profile`);
      setPlayerData(response.data);
      if (!background) setError(false);
    } catch (e) {
      console.error("Settings player profile fetch failed:", e);
      if (!background) {
        setError(true);
        setPlayerData(null);
      }
    } finally {
      if (!background) setLoading(false);
    }
  }, [playerId]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  useEffect(() => {
    if (playerId == null || !Number.isFinite(playerId) || playerId <= 0) {
      setPlayerBadges([]);
      setPlayerBadgeClearsByDifficulty(null);
      return undefined;
    }
    let cancelled = false;
    api.get(routes.badgesV3.player(playerId))
      .then((res) => {
        if (cancelled) return;
        setPlayerBadges(Array.isArray(res.data?.badges) ? res.data.badges : []);
        const historical = res.data?.difficultyProgress?.clearsByDifficulty;
        setPlayerBadgeClearsByDifficulty(
          historical && typeof historical === "object" ? historical : null,
        );
      })
      .catch(() => {
        if (!cancelled) {
          setPlayerBadges([]);
          setPlayerBadgeClearsByDifficulty(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [playerId]);

  useEffect(() => {
    setBannerPresetDraft(undefined);
    setBioCanvasDraft(undefined);
    setHeaderSurfaceStyleDraft(undefined);
    setStellarVariantDraft(null);
    setModulesDraft(undefined);
  }, [playerId]);

  useEffect(() => {
    if (!playerData) return;
    const next = playerData.user?.nickname ?? playerData.name ?? "";
    setNicknameDraft(next);
    setNicknameFieldError("");
  }, [playerId, playerData?.user?.nickname, playerData?.name]);

  const storedAliasNamesKey = useMemo(
    () => JSON.stringify(playerData ? readAliasNamesFromProfile(playerData) : []),
    [playerData],
  );

  useEffect(() => {
    if (loading) return;
    setAliasList(JSON.parse(storedAliasNamesKey));
    setAliasFieldError("");
  }, [playerId, loading, storedAliasNamesKey]);

  useEffect(() => {
    if (!playerData) return;
    setBioDraft(getDisplayBioText(playerData) || "");
    setBioFieldError("");
  }, [playerData?.bio, playerData?.bioCanvas, playerId]);

  const aliasesMatchSaved = useMemo(() => {
    const saved = readAliasNamesFromProfile(playerData);
    if (saved.length !== aliasList.length) return false;
    const norm = (arr) =>
      [...arr]
        .map((s) => s.trim().toLowerCase())
        .sort((x, y) => x.localeCompare(y, undefined, { sensitivity: "base" }));
    const a = norm(saved);
    const b = norm(aliasList);
    return a.every((v, i) => v === b[i]);
  }, [playerData, aliasList]);

  const hasSettingsDrafts =
    headerSurfaceStyleDraft !== undefined ||
    bannerPresetDraft !== undefined ||
    bioCanvasDraft !== undefined ||
    aliasSaving ||
    !aliasesMatchSaved;

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== "visible") return;
      if (headerSurfaceEditorOpen || hasSettingsDrafts) return;
      fetchProfile({ background: true });
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [fetchProfile, headerSurfaceEditorOpen, hasSettingsDrafts]);

  const valueLabels = useMemo(
    () => ({
      rankedScore: t("profile.valueLabels.rankedScore"),
      generalScore: t("profile.valueLabels.generalScore"),
      averageXacc: t("profile.valueLabels.averageXacc"),
      worldsFirstCount: t("profile.valueLabels.worldsFirstCount"),
      wfPPScore: t("profile.valueLabels.wfPPScore"),
      worldsFirstPPCount: t("profile.valueLabels.worldsFirstPPCount"),
    }),
    [t],
  );

  const statGroups = useMemo(
    () => buildPlayerStatGroups(playerData?.funFacts, t, difficultyDict || {}),
    [playerData?.funFacts, t, difficultyDict],
  );

  const clearsByDifficultyForHeader =
    playerData?.funFacts?.clearsByDifficultyNoDupes ?? playerData?.funFacts?.clearsByDifficulty;

  const difficultyPanelClearsByDifficulty = useMemo(
    () => profileDifficultyClearCounts(
      clearsByDifficultyForHeader,
      playerData?.funFacts?.worldsFirstByDifficulty,
      difficultyDict || {},
      playerBadgeClearsByDifficulty,
      playerBadges,
    ),
    [
      clearsByDifficultyForHeader,
      difficultyDict,
      playerBadgeClearsByDifficulty,
      playerBadges,
      playerData?.funFacts?.worldsFirstByDifficulty,
    ],
  );

  const difficultyPanelAchievementById = useMemo(
    () => difficultyAchievementKindById(
      playerBadges,
      difficulties,
      playerData?.funFacts?.worldsFirstAndPpByDifficulty,
    ),
    [playerBadges, difficulties, playerData?.funFacts?.worldsFirstAndPpByDifficulty],
  );

  const iconSlots = useMemo(
    () =>
      buildPlayerIconSlots(
        {
          clearsByDifficulty: clearsByDifficultyForHeader,
          worldsFirstByDifficulty: playerData?.funFacts?.worldsFirstByDifficulty,
        },
        difficultyDict || {},
      ),
    [
      clearsByDifficultyForHeader,
      playerData?.funFacts?.worldsFirstByDifficulty,
      difficultyDict,
    ],
  );

  const stellarEntitlementSubject = useMemo(
    () => resolveStellarEntitlementSubject(user, playerData?.user),
    [user, playerData?.user],
  );

  const canUseBioCanvas = useMemo(
    () => isTufStellarEnabledForUser(user) && isTufStellarAccessActive(stellarEntitlementSubject),
    [user, stellarEntitlementSubject],
  );

  const settingsBannerUrl = useMemo(() => {
    if (!playerData) return null;
    const flags = playerData.user?.permissionFlags ?? user?.permissionFlags ?? 0;
    const effectiveBannerPreset =
      bannerPresetDraft === undefined
        ? playerData.bannerPreset ?? null
        : bannerPresetDraft === null
          ? null
          : bannerPresetDraft;
    return getEffectiveProfileBannerUrl({
      bannerPreset: effectiveBannerPreset,
      customBannerUrl: playerData.customBannerUrl,
      subjectUser: playerData.user,
    });
  }, [playerData, user?.permissionFlags, bannerPresetDraft]);

  const savedStellarVariant = useMemo(
    () => normalizeTufStellarIconVariant(playerData?.tufStellarIconVariant),
    [playerData?.tufStellarIconVariant],
  );

  const previewStellarVariant = stellarVariantDraft ?? savedStellarVariant;
  const stellarVariantMatchesSaved = previewStellarVariant === savedStellarVariant;

  const previewDisplayName = useMemo(() => {
    const draft = nicknameDraft.trim();
    if (draft.length) return draft;
    const savedNick = playerData?.user?.nickname;
    if (typeof savedNick === "string" && savedNick.trim()) return savedNick.trim();
    return playerData?.name || t("profile.meta.defaultTitle");
  }, [nicknameDraft, playerData?.user?.nickname, playerData?.name, t]);

  const previewAliasNames = useMemo(
    () =>
      normalizeProfileAliasNames(
        { aliases: aliasList.map((name) => ({ name })) },
        previewDisplayName,
      ),
    [aliasList, previewDisplayName],
  );

  const nicknameMatchesSaved = useMemo(() => {
    const savedNick =
      typeof playerData?.user?.nickname === "string"
        ? playerData.user.nickname.trim()
        : String(playerData?.name ?? "").trim();
    return nicknameDraft.trim() === savedNick;
  }, [nicknameDraft, playerData?.user?.nickname, playerData?.name]);

  const bioMatchesSaved = useMemo(() => {
    const saved = getDisplayBioText(playerData) || "";
    return bioDraft.trim() === saved.trim();
  }, [playerData, bioDraft]);

  const settingsHeaderSurface = useMemo(() => {
    if (!playerData) return { style: null, imageAssets: {} };
    const styleForSurface =
      headerSurfaceStyleDraft === undefined
        ? playerData.profileHeaderSurfaceStyle
        : headerSurfaceStyleDraft;
    return getEffectiveProfileHeaderSurface({
      profileHeaderSurfaceStyle: styleForSurface,
      profileHeaderSurfaceImageAssets: playerData.profileHeaderSurfaceImageAssets,
      subjectUser: playerData.user ?? user,
    });
  }, [playerData, user, headerSurfaceStyleDraft]);

  const handleSaveNickname = useCallback(async () => {
    const trimmed = nicknameDraft.trim();
    if (trimmed.length < 3 || trimmed.length > 60) {
      setNicknameFieldError(t("settings.player.nicknameLength"));
      return;
    }
    const previousDisplayName =
      typeof playerData?.user?.nickname === "string" && playerData.user.nickname.trim()
        ? playerData.user.nickname.trim()
        : String(playerData?.name ?? "").trim();
    setNicknameFieldError("");
    setNicknameSaving(true);
    try {
      await api.put(`${routes.auth.profile.root()}/me`, {
        nickname: trimmed,
        country: playerData?.country ?? "",
      });
      await fetchUser();
      if (playerId != null && Number.isFinite(playerId)) {
        const response = await api.get(
          `${routes.playersV3.root()}/${playerId}/profile`,
        );
        const fetched = response.data;
        const aliases = mergeOptimisticAliasRows(
          fetched?.aliases,
          previousDisplayName,
          trimmed,
        );
        const nextAliasNames = mergeOptimisticAliasNameList(
          aliasList,
          previousDisplayName,
          trimmed,
        );
        setAliasList(nextAliasNames);
        setPlayerData({
          ...fetched,
          name: trimmed,
          aliases,
          user: fetched?.user
            ? { ...fetched.user, nickname: trimmed }
            : fetched?.user,
        });
      } else {
        await fetchProfile({ background: true });
      }
      toast.success(t("settings.player.nicknameSuccess"));
    } catch (e) {
      const msg = e?.response?.data?.error || t("settings.player.nicknameError");
      setNicknameFieldError(msg);
      toast.error(msg);
    } finally {
      setNicknameSaving(false);
    }
  }, [nicknameDraft, playerData, playerId, fetchUser, fetchProfile, aliasList, t]);

  const handleAddAlias = useCallback(() => {
    const trimmed = newAliasInput.trim();
    if (trimmed.length < 2) {
      toast.error(t("settings.player.aliasesTooShort"));
      return;
    }
    if (trimmed.length > 100) {
      toast.error(t("settings.player.aliasesTooLong"));
      return;
    }
    if (aliasList.length >= MAX_PLAYER_ALIASES) {
      toast.error(t("settings.player.aliasesMax", { max: MAX_PLAYER_ALIASES }));
      return;
    }
    const key = trimmed.toLowerCase();
    if (aliasList.some((a) => a.toLowerCase() === key)) {
      toast.error(t("settings.player.aliasesDuplicate"));
      return;
    }
    if (nicknameDraft.trim().toLowerCase() === key) {
      toast.error(t("settings.player.aliasesMatchesDisplay"));
      return;
    }
    setAliasList((prev) => [...prev, trimmed]);
    setNewAliasInput("");
    setAliasFieldError("");
  }, [newAliasInput, aliasList, nicknameDraft, t]);

  const handleRemoveAlias = useCallback((name) => {
    setAliasList((prev) => prev.filter((a) => a !== name));
    setAliasFieldError("");
  }, []);

  const handleSaveAliases = useCallback(async () => {
    setAliasFieldError("");
    setAliasSaving(true);
    const toastId = toast.loading(t("loading.saving", { ns: "common" }));
    try {
      const { data } = await api.patch(routes.playersV3.meAliases(), {
        aliases: aliasList,
      });
      const next = Array.isArray(data?.aliases) ? data.aliases : [];
      setPlayerData((p) => {
        if (!p || typeof p !== "object") return p;
        return { ...p, aliases: next };
      });
      toast.success(t("settings.player.aliasesSuccess"), { id: toastId });
    } catch (err) {
      const msg = err?.response?.data?.error || t("settings.player.aliasesError");
      setAliasFieldError(msg);
      toast.error(msg, { id: toastId });
    } finally {
      setAliasSaving(false);
    }
  }, [aliasList, t]);

  const handleSaveStellarVariant = useCallback(async () => {
    if (playerId == null || !Number.isFinite(playerId)) return;
    const v = previewStellarVariant;
    if (!["1", "2", "3"].includes(v) || stellarVariantMatchesSaved) return;
    setStellarVariantSaving(true);
    try {
      const { data } = await api.patch(
        `${routes.playersV3.root()}/me/tuf-stellar-icon-variant`,
        { variant: v },
      );
      const next = normalizeTufStellarIconVariant(data?.tufStellarIconVariant ?? v);
      setPlayerData((p) => (p && typeof p === "object" ? { ...p, tufStellarIconVariant: next } : p));
      setStellarVariantDraft(null);
      toast.success(t("settings.player.stellarIconSaved"));
    } catch (e) {
      const msg = e?.response?.data?.error || t("settings.player.stellarIconError");
      toast.error(msg);
    } finally {
      setStellarVariantSaving(false);
    }
  }, [playerId, previewStellarVariant, stellarVariantMatchesSaved, t]);

  const handleToggleShowFollowerCount = useCallback(async (next) => {
    if (followerCountSaving) return;
    const previous = playerData?.showFollowerCount !== false;
    setPlayerData((p) =>
      p && typeof p === "object" ? { ...p, showFollowerCount: next } : p,
    );
    setFollowerCountSaving(true);
    try {
      const { data } = await api.patch(routes.playersV3.meShowFollowerCount(), {
        showFollowerCount: next,
      });
      setPlayerData((p) =>
        p && typeof p === "object"
          ? { ...p, showFollowerCount: data?.showFollowerCount !== false }
          : p,
      );
    } catch {
      setPlayerData((p) =>
        p && typeof p === "object" ? { ...p, showFollowerCount: previous } : p,
      );
      toast.error(t("settings.player.showFollowerCountError"));
    } finally {
      setFollowerCountSaving(false);
    }
  }, [followerCountSaving, playerData?.showFollowerCount, t]);

  const publishedModules = useMemo(
    () => cloneModulesDocument("player", playerData?.profileModules),
    [playerData?.profileModules],
  );
  const editingModules =
    modulesDraft !== undefined ? modulesDraft : publishedModules;
  const modulesMatchSaved = documentsEqual(editingModules, publishedModules);

  const handleSaveModules = useCallback(async () => {
    setModulesFieldError("");
    setModulesSaving(true);
    const toastId = toast.loading(t("loading.saving", { ns: "common" }));
    try {
      await ensureAuthSession();
      const { data } = await api.patch(routes.playersV3.meProfileModules(), editingModules);
      setPlayerData((p) =>
        p && typeof p === "object"
          ? {
              ...p,
              profileModules: data?.profileModules ?? editingModules,
              profileModulesResolved: data?.profileModulesResolved ?? p.profileModulesResolved,
            }
          : p,
      );
      setModulesDraft(undefined);
      toast.success(t("settings.modules.saveSuccess"), { id: toastId });
    } catch (e) {
      const msg = isNoTokenAuthError(e)
        ? t("settings.modules.sessionExpired")
        : e?.response?.data?.error || t("settings.modules.saveError");
      setModulesFieldError(msg);
      toast.error(msg, { id: toastId });
    } finally {
      setModulesSaving(false);
    }
  }, [editingModules, t]);

  const handleSaveBio = useCallback(async () => {
    if (playerId == null || !Number.isFinite(playerId)) return;
    const trimmed = bioDraft.trim();
    if (trimmed.length > 2000) {
      setBioFieldError(t("settings.player.bioTooLong"));
      return;
    }
    setBioFieldError("");
    setBioSaving(true);
    const toastId = toast.loading(t("loading.saving", { ns: "common" }));
    try {
      await ensureAuthSession();
      const { data } = await api.patch(routes.auth.profile.player.bio(), {
        bio: trimmed.length ? trimmed : null,
      });
      const nextBio = typeof data?.bio === "string" ? data.bio : "";
      setBioDraft(nextBio);
      setPlayerData((p) => (p && typeof p === "object" ? { ...p, bio: trimmed.length ? trimmed : null } : p));
      toast.success(t("settings.player.bioSuccess"), { id: toastId });
    } catch (e) {
      const msg = isNoTokenAuthError(e)
        ? t("settings.player.bioSessionExpired", { defaultValue: "Your session expired. Please sign in again and retry." })
        : e?.response?.data?.error || t("settings.player.bioError");
      setBioFieldError(msg);
      toast.error(msg, { id: toastId });
    } finally {
      setBioSaving(false);
    }
  }, [playerId, bioDraft, t]);

  if (!user?.playerId) {
    return (
      <div className="settings-sub-page">
        <h2 className="settings-sub-page__title">{t("settings.player.noPlayerTitle")}</h2>
        <p className="settings-sub-page__text">{t("settings.player.noPlayerBody")}</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="settings-sub-page settings-sub-page--centered">
        <div className="loader-shell loader-shell--tall">
          <div className="loader loader-relative" />
        </div>
      </div>
    );
  }

  if (error || !playerData) {
    return (
      <div className="settings-sub-page">
        <h2 className="settings-sub-page__title">{t("settings.player.loadErrorTitle")}</h2>
        <p className="settings-sub-page__text">{t("settings.player.loadErrorBody")}</p>
        <button
          type="button"
          className="settings-sub-page__btn btn-fill-secondary"
          onClick={() => fetchProfile()}
        >
          {t("settings.player.retry")}
        </button>
      </div>
    );
  }

  return (
    <div
      className={
        previewFocusSectionId
          ? "settings-sub-page settings-sub-page--focus-preview"
          : "settings-sub-page"
      }
    >
      <div className="settings-sub-page__header-preview">
        <ProfileHeader
          mode="player"
          className="settings-sub-page__profile-header"
          bannerUrl={settingsBannerUrl}
          headerSurfaceStyle={settingsHeaderSurface.style}
          headerSurfaceImageAssets={settingsHeaderSurface.imageAssets}
          iconSlots={iconSlots}
          aliasNames={previewAliasNames}
          playerDifficultyPanelDifficulties={difficulties}
          playerDifficultyPanelClearsByDifficulty={difficultyPanelClearsByDifficulty}
          playerDifficultyPanelAchievementById={difficultyPanelAchievementById}
          avatarSubject={playerData}
          avatarFrame={playerData?.equippedAvatarFrame?.frame ?? null}
          stellarIconVariant={previewStellarVariant}
          name={previewDisplayName}
          handle={playerData?.user?.username}
          country={playerData?.country}
          badgeId={playerData?.rankedScoreRank}
          profileId={playerData?.id ?? playerId}
          followerCount={playerData?.followerCount}
          showFollowerCount={playerData?.showFollowerCount !== false}
          youtubeChannels={playerData?.youtubeChannels ?? user?.youtubeChannels}
          expandStatsAriaLabel={t("profile.funFacts.expandAria")}
          collapseStatsAriaLabel={t("profile.funFacts.collapseAria")}
          statGroups={statGroups}
          statRows={[
            {
              key: "rankedScore",
              label: valueLabels.rankedScore,
              value: formatNumber(playerData?.rankedScore || 0),
            },
            {
              key: "averageXacc",
              label: valueLabels.averageXacc,
              value: formatAccuracyRatio(playerData?.averageXacc || 0),
            },
            {
              key: "generalScore",
              label: valueLabels.generalScore,
              value: formatNumber(playerData?.generalScore || 0),
            },
          ]}
          actions={
            <>
              <Link
                className="profile-header__action-btn"
                to={playerId != null && Number.isFinite(playerId) ? `/profile/${playerId}` : "/profile"}
                title={t("settings.player.openProfile")}
                aria-label={t("settings.player.openProfileNewTab")}
              >
                <ExternalLinkIcon color="var(--color-white)" size={32} />
              </Link>
            </>
          }
        />
      </div>

      {(listEditablePlacements(playerData?.tournamentPlacements).length ?? 0) > 0 ? (
        <SettingsPreviewSection
          sectionId="tournamentCosmetics"
          className="settings-sub-page__banner-section settings-sub-page__panel"
          aria-labelledby="settings-player-tournaments-heading"
        >
          <div className="settings-sub-page__header-surface-section-head">
            <h2
              id="settings-player-tournaments-heading"
              className="settings-sub-page__banner-section-title"
            >
              {t("settings.tournaments.sectionTitle")}
            </h2>
            <SettingsSectionPreviewControls
              sectionId="tournamentCosmetics"
              headingId="settings-player-tournaments-heading"
              title={t("settings.tournaments.sectionTitle")}
            />
          </div>
          <TournamentCosmeticsEditorLauncher
            mode="player"
            placements={playerData?.tournamentPlacements || []}
            initialEquipped={playerData?.equippedAvatarFrame}
            initialEntitlements={playerData?.placementEntitlements || []}
            initialOrderIds={playerData?.placementOrderIds || []}
            initialHiddenIds={playerData?.hiddenPlacementIds || []}
            initialDisplayMode={playerData?.placementDisplayMode}
            initialDisplayNodes={playerData?.placementDisplayNodes || []}
            onSaved={() => fetchProfile({ background: true })}
          />
        </SettingsPreviewSection>
      ) : null}

      <div className="profile-customization-sync-host">
        <ProfileCustomizationSyncControl
          unit="header_surface"
          presentationSync={presentationSync}
          profileSide="player"
          canSync={canProfileSync}
          onSyncChange={() => fetchProfile({ background: true })}
        />
      <SettingsPreviewSection
        sectionId="headerSurface"
        className="settings-sub-page__banner-section settings-sub-page__panel"
        aria-labelledby="settings-player-header-surface-heading"
      >
        <div className="settings-sub-page__header-surface-section-head">
          <h2
            id="settings-player-header-surface-heading"
            className="settings-sub-page__banner-section-title"
          >
            {t("settings.headerSurface.sectionTitle")}
          </h2>
          <SettingsSectionPreviewControls
            sectionId="headerSurface"
            headingId="settings-player-header-surface-heading"
            title={t("settings.headerSurface.sectionTitle")}
          />
        </div>
        <ProfileHeaderSurfaceEditor
          variant="player"
          authUser={stellarEntitlementSubject}
          surfaceStyle={playerData?.profileHeaderSurfaceStyle}
          styleDraft={headerSurfaceStyleDraft}
          onStyleDraftChange={setHeaderSurfaceStyleDraft}
          surfaceImageAssets={playerData?.profileHeaderSurfaceImageAssets}
          onApplied={(patch) => {
            setPlayerData((p) => (p && typeof p === "object" ? { ...p, ...patch } : p));
            if (Object.prototype.hasOwnProperty.call(patch, "profileHeaderSurfaceStyle")) {
              setHeaderSurfaceStyleDraft(undefined);
            }
          }}
          profilePreviewProps={{
            mode: "player",
            bannerUrl: settingsBannerUrl,
            headerSurfaceStyle: settingsHeaderSurface.style,
            headerSurfaceImageAssets: settingsHeaderSurface.imageAssets,
            iconSlots,
            aliasNames: previewAliasNames,
            playerDifficultyPanelDifficulties: difficulties,
            playerDifficultyPanelClearsByDifficulty: difficultyPanelClearsByDifficulty,
            playerDifficultyPanelAchievementById: difficultyPanelAchievementById,
            avatarSubject: playerData,
            avatarFrame: playerData?.equippedAvatarFrame?.frame ?? null,
            stellarIconVariant: previewStellarVariant,
            name: previewDisplayName,
            handle: playerData?.user?.username,
            country: playerData?.country,
            badgeId: playerData?.rankedScoreRank,
            profileId: playerData?.id ?? playerId,
            followerCount: playerData?.followerCount,
            showFollowerCount: playerData?.showFollowerCount !== false,
            youtubeChannels: playerData?.youtubeChannels ?? user?.youtubeChannels,
            expandStatsAriaLabel: t("profile.funFacts.expandAria"),
            collapseStatsAriaLabel: t("profile.funFacts.collapseAria"),
            statGroups,
            statRows: [
              {
                key: "rankedScore",
                label: valueLabels.rankedScore,
                value: formatNumber(playerData?.rankedScore || 0),
              },

              {
                key: "averageXacc",
                label: valueLabels.averageXacc,
                value: formatAccuracyRatio(playerData?.averageXacc || 0),
              },
              {
                key: "generalScore",
                label: valueLabels.generalScore,
                value: formatNumber(playerData?.generalScore || 0),
              },
            ],
          }}
        />
      </SettingsPreviewSection>
      </div>

      <div className="profile-customization-sync-host">
        <ProfileCustomizationSyncControl
          unit="banner"
          presentationSync={presentationSync}
          profileSide="player"
          canSync={canProfileSync}
          onSyncChange={() => fetchProfile({ background: true })}
        />
      <SettingsPreviewSection
        sectionId="banner"
        className="settings-sub-page__banner-section settings-sub-page__panel"
        aria-labelledby="settings-player-banner-heading"
      >
        <div className="settings-sub-page__banner-section-head">
          <h2 id="settings-player-banner-heading" className="settings-sub-page__banner-section-title">
            {t("settings.banner.sectionTitle")}
          </h2>
          <div className="settings-sub-page__section-head-actions">
            <SettingsSectionPreviewControls
              sectionId="banner"
              headingId="settings-player-banner-heading"
              title={t("settings.banner.sectionTitle")}
            />
            <button
              type="button"
              className="settings-sub-page__banner-chevron"
              aria-expanded={profileBannerExpanded}
              aria-controls="settings-player-banner-panel"
              aria-label={
                profileBannerExpanded
                  ? t("settings.banner.sectionCollapseAria")
                  : t("settings.banner.sectionExpandAria")
              }
              onClick={() => setProfileBannerExpanded((v) => !v)}
            >
              <ChevronIcon direction={profileBannerExpanded ? "down" : "right"} />
            </button>
          </div>
        </div>
        <Collapsible
          open={profileBannerExpanded}
          onOpenChange={setProfileBannerExpanded}
          revealOverflow
          duration="0.4s"
        >
          <CollapsibleContent
            id="settings-player-banner-panel"
            className="settings-sub-page__banner-collapsible-region"
          >
        <div className="settings-sub-page__banner-collapsible">
          <ProfileBannerEditor
            variant="player"
            showHeading={false}
            authUser={stellarEntitlementSubject}
            bannerPreset={playerData?.bannerPreset}
            presetDraft={bannerPresetDraft}
            onPresetDraftChange={setBannerPresetDraft}
            customBannerUrl={playerData?.customBannerUrl}
            onApplied={(patch) => {
              setPlayerData((p) => (p && typeof p === "object" ? { ...p, ...patch } : p));
            }}
          />
        </div>
          </CollapsibleContent>
        </Collapsible>
      </SettingsPreviewSection>
      </div>

      {isTufStellarAccessActive(stellarEntitlementSubject) ? (
        <div className="profile-customization-sync-host">
          <ProfileCustomizationSyncControl
            unit="stellar_icon"
            presentationSync={presentationSync}
            profileSide="player"
            canSync={canProfileSync}
            onSyncChange={() => fetchProfile({ background: true })}
          />
        <SettingsStellarIconField
          sectionId="stellar"
          headingId="settings-player-stellar-heading"
          title={t("settings.player.stellarIconTitle")}
          hint={t("settings.player.stellarIconHint")}
          groupAriaLabel={t("settings.player.stellarIconGroupAria")}
          value={previewStellarVariant}
          onChange={setStellarVariantDraft}
          onSave={handleSaveStellarVariant}
          saving={stellarVariantSaving}
          matchesSaved={stellarVariantMatchesSaved}
          getOptionAriaLabel={(id) => t(`settings.player.stellarIconOption${id}`)}
        />
        </div>
      ) : null}

      <SettingsSaveField
        sectionId="nickname"
        label={t("settings.player.nicknameLabel")}
        inputId="settings-player-nickname"
        onSave={handleSaveNickname}
        saving={nicknameSaving}
        matchesSaved={nicknameMatchesSaved}
        fieldError={nicknameFieldError}
      >
        <input
          id="settings-player-nickname"
          type="text"
          autoComplete="off"
          className="settings-sub-page__input"
          maxLength={60}
          placeholder={t("settings.player.nicknamePlaceholder")}
          value={nicknameDraft}
          onChange={(ev) => {
            setNicknameDraft(ev.target.value);
            if (nicknameFieldError) setNicknameFieldError("");
          }}
          disabled={nicknameSaving}
        />
      </SettingsSaveField>

      <div className="settings-sub-page__block settings-sub-page__field">
        <label className="settings-sub-page__toggle">
          <input
            type="checkbox"
            checked={playerData?.showFollowerCount !== false}
            onChange={(ev) => handleToggleShowFollowerCount(ev.target.checked)}
            disabled={followerCountSaving}
          />
          <span className="settings-sub-page__toggle-copy">
            <span className="settings-sub-page__toggle-label">
              {t("settings.player.showFollowerCountLabel")}
            </span>
            <span className="settings-sub-page__toggle-desc">
              {t("settings.player.showFollowerCountHint")}
            </span>
          </span>
        </label>
      </div>

      <SettingsSaveField
        sectionId="profileModules"
        label={t("settings.modules.label")}
        inputId="settings-player-modules"
        labelElement="div"
        onSave={handleSaveModules}
        saving={modulesSaving}
        matchesSaved={modulesMatchSaved}
        fieldError={modulesFieldError}
        stack
      >
        <ProfileModulesEditor
          kind="player"
          value={editingModules}
          resolved={playerData?.profileModulesResolved}
          stellarActive={isTufStellarAccessActive(stellarEntitlementSubject)}
          user={user}
          dirty={!modulesMatchSaved}
          onChange={setModulesDraft}
          onDiscard={() => setModulesDraft(undefined)}
        />
      </SettingsSaveField>

      <div className="profile-customization-sync-host">
        <ProfileCustomizationSyncControl
          unit="bio"
          presentationSync={presentationSync}
          profileSide="player"
          canSync={canProfileSync}
          onSyncChange={() => fetchProfile({ background: true })}
        />
      <SettingsSaveField
        sectionId="bio"
        label={t("settings.player.bioLabel")}
        inputId="settings-player-bio"
        onSave={canUseBioCanvas ? undefined : handleSaveBio}
        saving={canUseBioCanvas ? false : bioSaving}
        matchesSaved={canUseBioCanvas ? true : bioMatchesSaved}
        fieldError={canUseBioCanvas ? "" : bioFieldError}
        stack
        hideActions={canUseBioCanvas}
        hidePreviewControls={canUseBioCanvas}
        collapsible={canUseBioCanvas}
      >
        {canUseBioCanvas ? (
          <BioCanvasEditorLauncher
            authUser={user}
            canvas={bioCanvasDraft !== undefined ? bioCanvasDraft : playerData?.bioCanvas}
            canvasDraft={bioCanvasDraft}
            onCanvasDraftChange={setBioCanvasDraft}
            imageAssets={playerData?.bioCanvasImageAssets}
            onApplied={(payload) => {
              setBioCanvasDraft(undefined);
              setPlayerData((p) =>
                p && typeof p === "object"
                  ? {
                      ...p,
                      bioCanvas: payload.bioCanvas ?? null,
                      bioCanvasImageAssets: payload.bioCanvasImageAssets ?? null,
                      bio: payload.bio ?? null,
                    }
                  : p,
              );
            }}
          />
        ) : (
          <textarea
            id="settings-player-bio"
            className="settings-sub-page__textarea"
            maxLength={2000}
            placeholder={t("settings.player.bioPlaceholder")}
            value={bioDraft}
            onChange={(ev) => {
              setBioDraft(ev.target.value);
              if (bioFieldError) setBioFieldError("");
            }}
            disabled={bioSaving}
            rows={5}
          />
        )}
      </SettingsSaveField>
      </div>

      <SettingsPreviewSection sectionId="aliases" className="settings-sub-page__field settings-sub-page__aliases">
        <div className="settings-sub-page__field-head">
          <p className="settings-sub-page__aliases-section-label">{t("settings.player.aliasesLabel")}</p>
          <SettingsSectionPreviewControls
            sectionId="aliases"
            headingId="settings-player-aliases"
            title={t("settings.player.aliasesLabel")}
          />
        </div>
        <p className="settings-sub-page__aliases-hint">
          {t("settings.player.aliasesHint", { max: MAX_PLAYER_ALIASES })}
        </p>
        <div className="settings-sub-page__alias-toolbar">
          <div className="settings-sub-page__alias-input-wrap">
            <input
              type="text"
              autoComplete="off"
              className="settings-sub-page__input"
              maxLength={100}
              placeholder={t("settings.player.aliasesPlaceholder")}
              value={newAliasInput}
              onChange={(ev) => {
                setNewAliasInput(ev.target.value);
                if (aliasFieldError) setAliasFieldError("");
              }}
              disabled={aliasSaving}
              onKeyDown={(ev) => {
                if (ev.key === "Enter") {
                  ev.preventDefault();
                  handleAddAlias();
                }
              }}
            />
          </div>
          <button
            type="button"
            className="settings-sub-page__alias-add-btn btn-fill-secondary"
            onClick={handleAddAlias}
            disabled={aliasSaving || aliasList.length >= MAX_PLAYER_ALIASES}
          >
            {t("settings.player.aliasesAdd")}
          </button>
          <button
            type="button"
            className="settings-sub-page__save-btn btn-fill-primary"
            onClick={handleSaveAliases}
            disabled={aliasSaving || aliasesMatchSaved}
          >
            {aliasSaving ? t("buttons.saving", { ns: "common" }) : t("buttons.save", { ns: "common" })}
          </button>
        </div>
        {aliasList.length > 0 && (
          <div className="settings-sub-page__aliases-chips">
            {aliasList.map((name) => (
              <span key={name} className="settings-sub-page__alias-chip">
                {name}
                <button
                  type="button"
                  className="settings-sub-page__alias-chip-remove"
                  onClick={() => handleRemoveAlias(name)}
                  disabled={aliasSaving}
                  aria-label={t("settings.player.aliasesRemoveAria", { name })}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        {aliasFieldError && (
          <p className="settings-sub-page__field-error" role="alert">
            {aliasFieldError}
          </p>
        )}
      </SettingsPreviewSection>

    </div>
  );
};

export default SettingsPlayerPage;
