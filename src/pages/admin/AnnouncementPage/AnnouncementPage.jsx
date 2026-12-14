import { routes } from '@/api/routes';
// tuf-search: #AnnouncementPage #announcementPage #admin #announcement — Announcements
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from "@/contexts/AuthContext";

import { ScrollButton } from '@/components/common/buttons';
import { EditLevelPopup } from '@/components/popups/Levels';
import api from '@/utils/api';
import './announcementpage.css';
import NewLevelsTab from './components/NewLevelsTab';
import ReratesTab from './components/ReratesTab';
import CurationsTab from './components/CurationsTab';
import PassesTab from './components/PassesTab';
import AnnouncementJobsPanel from './components/AnnouncementJobsPanel';
import { RefreshIcon, TimerIcon } from '@/components/common/icons';
import { AnnouncementDelayPopup } from '@/components/popups/Passes';
import { useTranslation } from 'react-i18next';
import { AccessDenied, MetaTags } from '@/components/common/display';
import { buildStaticPageMeta } from '@/utils/meta';
import { canAnnounceCurations, hasFlag, permissionFlags } from '@/utils/UserPermissions';
import { toastError, toastSuccess } from '@/utils/toastMessage';
import { useAnnouncementEvents } from '@/hooks/useAnnouncementEvents';

function formatRetryAfter(ms) {
  const totalSeconds = Math.max(1, Math.ceil(Number(ms) / 1000));
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.ceil(totalSeconds / 60);
  return `${minutes}m`;
}

const TAB_TO_KIND = {
  newLevels: 'level',
  rerates: 'rerate',
  curations: 'curation',
  curationRerates: 'curation_rerate',
  passes: 'pass',
};

const QUEUE_WEBHOOK = {
  newLevels: () => routes.webhook.levels(),
  rerates: () => routes.webhook.rerates(),
  curations: () => routes.webhook.curations(),
  curationRerates: () => routes.webhook.curationRerates(),
};

const ALL_TABS = ['newLevels', 'rerates', 'curations', 'curationRerates', 'passes'];
const CURATION_TABS = ['curations', 'curationRerates'];

function upsertRequestTree(list, request, fallbackItems) {
  if (!request?.requestId) return list;
  const idx = list.findIndex(r => r.requestId === request.requestId);
  const prev = idx >= 0 ? list[idx] : null;
  const items =
    Array.isArray(request.items) && request.items.length > 0
      ? request.items
      : (prev?.items?.length ? prev.items : fallbackItems) || request.items || [];
  const merged = { ...prev, ...request, items };
  if (idx < 0) return [merged, ...list];
  const next = [...list];
  next[idx] = merged;
  return next;
}

function patchItemInTrees(list, item) {
  if (!item) return list;
  return list.map(req => {
    if (!req.itemIds?.includes(item.itemId) && !req.items?.some(i => i.itemId === item.itemId)) {
      return req;
    }
    const items = [...(req.items || [])];
    const idx = items.findIndex(i => i.itemId === item.itemId);
    if (idx >= 0) items[idx] = { ...items[idx], ...item };
    else items.push(item);
    return { ...req, items };
  });
}

const AnnouncementPage = () => {
  const { user } = useAuth();
  const { t } = useTranslation('pages');
  const location = useLocation();
  const pageMeta = useMemo(
    () =>
      buildStaticPageMeta({
        title: t('announcement.meta.title'),
        description: t('announcement.meta.description'),
        pathname: location.pathname,
        image: '/og-image.jpg',
        noindex: true,
      }),
    [t, location.pathname],
  );

  const [activeTab, setActiveTab] = useState('newLevels');
  const flagsReady = user?.permissionFlags !== undefined;
  const isSuperAdmin = flagsReady && hasFlag(user, permissionFlags.SUPER_ADMIN);
  const curationAnnouncer = flagsReady && canAnnounceCurations(user);
  const curationOnly = curationAnnouncer && !isSuperAdmin;
  const visibleTabs = curationOnly ? CURATION_TABS : ALL_TABS;
  const tab = curationOnly && !CURATION_TABS.includes(activeTab) ? 'curations' : activeTab;
  const activeTabRef = useRef(tab);
  activeTabRef.current = tab;
  const [newLevelEntries, setNewLevelEntries] = useState([]);
  const [rerateEntries, setRerateEntries] = useState([]);
  const [curationEntries, setCurationEntries] = useState([]);
  const [curationRerateEntries, setCurationRerateEntries] = useState([]);
  const [passes, setPasses] = useState([]);
  const [delayedPasses, setDelayedPasses] = useState([]);
  const [viewingDelayed, setViewingDelayed] = useState(false);
  const [delayTarget, setDelayTarget] = useState(null);
  const [selectedQueueRowIds, setSelectedQueueRowIds] = useState([]);
  const [selectedPasses, setSelectedPasses] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isAnnouncing, setIsAnnouncing] = useState(false);
  const [error, setError] = useState(null);
  const [editingLevel, setEditingLevel] = useState(null);

  const [openJobs, setOpenJobs] = useState([]);
  const [recentJobs, setRecentJobs] = useState([]);
  const [gate, setGate] = useState(null);
  const [focusedRequestId, setFocusedRequestId] = useState(null);
  const [panelReady, setPanelReady] = useState(false);
  const [discardingRequestId, setDiscardingRequestId] = useState(null);

  const kind = TAB_TO_KIND[tab];
  const canUsePanel = curationAnnouncer;

  const snapshotReqIdRef = useRef(0);

  const fetchSnapshot = useCallback(async (snapshotKind = kind) => {
    if (!canUsePanel) return;
    const reqId = ++snapshotReqIdRef.current;
    try {
      const { data } = await api.get(routes.webhook.announcementJobs(snapshotKind));
      // Ignore stale responses (tab switch / overlapping reconnect fetches).
      if (reqId !== snapshotReqIdRef.current) return;
      setOpenJobs(data.open || []);
      setRecentJobs(data.recent || []);
      if (data.gate) setGate(data.gate);
      setPanelReady(true);
    } catch (err) {
      if (reqId !== snapshotReqIdRef.current) return;
      console.error('Error fetching announcement jobs:', err);
      setPanelReady(true);
    }
  }, [kind, canUsePanel]);

  useEffect(() => {
    if (!canUsePanel) return;
    setPanelReady(false);
    fetchSnapshot(kind);
  }, [kind, canUsePanel, fetchSnapshot]);

  const removeAnnouncedQueueRow = useCallback((completedId, rowKind) => {
    if (completedId == null) return;
    if (rowKind === 'pass') {
      setPasses(prev => prev.filter(p => p.id !== completedId));
      setDelayedPasses(prev => prev.filter(p => p.id !== completedId));
      setSelectedPasses(prev => prev.filter(id => id !== completedId));
      return;
    }
    if (rowKind === 'level') {
      setNewLevelEntries(prev => prev.filter(e => e.queueRowId !== completedId));
    } else if (rowKind === 'rerate') {
      setRerateEntries(prev => prev.filter(e => e.queueRowId !== completedId));
    } else if (rowKind === 'curation') {
      setCurationEntries(prev => prev.filter(e => e.queueRowId !== completedId));
    } else if (rowKind === 'curation_rerate') {
      setCurationRerateEntries(prev => prev.filter(e => e.queueRowId !== completedId));
    }
    setSelectedQueueRowIds(prev => prev.filter(id => id !== completedId));
  }, []);

  const handleSseEvent = useCallback((event) => {
    const { type, data } = event || {};
    if (!type) return;

    if (type === 'discord.gate.changed') {
      setGate({
        blocked: !!data?.blocked,
        retryAfterMs: data?.retryAfterMs || 0,
        blockedUntil: data?.blockedUntil || null,
      });
      if (data?.blocked) {
        toastError(
          t('announcement.errors.discordBlocked', {
            time: formatRetryAfter(data.retryAfterMs || 60_000),
          }),
        );
      }
      return;
    }

    if (!type.startsWith('announcement.')) return;

    const request = data?.request;
    const item = data?.item;

    if (request && request.kind && request.kind !== kind) return;
    if (item && item.kind && item.kind !== kind) return;

    if (type === 'announcement.request.created' || type === 'announcement.request.merged') {
      if (request) {
        setOpenJobs(prev => upsertRequestTree(prev, { ...request, items: request.items || [] }));
        if (type === 'announcement.request.merged') {
          toastSuccess(t('announcement.panel.mergedNote'));
        }
      }
      return;
    }

    if (type === 'announcement.request.updated' && request) {
      if (request.status === 'completed' || request.status === 'failed') {
        setOpenJobs(prev => {
          const existing = prev.find(r => r.requestId === request.requestId);
          setRecentJobs(recent =>
            upsertRequestTree(recent, request, existing?.items).slice(0, 25),
          );
          return prev.filter(r => r.requestId !== request.requestId);
        });
        if (request.status === 'completed') {
          const deliveredIds = request.itemIds || [];
          for (const completedId of deliveredIds) {
            removeAnnouncedQueueRow(completedId, kind);
          }
        }
        if (request.status === 'failed') {
          if (request.error !== 'Discarded') {
            toastError(request.error || t('announcement.errors.announceFailed'));
          }
        }
      } else {
        setOpenJobs(prev => upsertRequestTree(prev, request));
      }
      return;
    }

    if (type === 'announcement.item.progress' || type === 'announcement.batch.updated') {
      if (item) {
        setOpenJobs(prev => patchItemInTrees(prev, item));
        setRecentJobs(prev => patchItemInTrees(prev, item));
      }
      return;
    }

    if (type === 'announcement.item.completed' && item) {
      setOpenJobs(prev => patchItemInTrees(prev, item));
      setRecentJobs(prev => patchItemInTrees(prev, item));
      removeAnnouncedQueueRow(item.itemId, kind);
    }
  }, [kind, t, removeAnnouncedQueueRow]);

  useAnnouncementEvents({
    enabled: canUsePanel,
    userId: user?.id,
    onEvent: handleSseEvent,
    onConnected: () => fetchSnapshot(kind),
  });

  const handleDiscardRequest = useCallback(async (request) => {
    if (!request?.requestId || discardingRequestId) return;
    if (!window.confirm(t('announcement.panel.discardConfirm'))) return;
    setDiscardingRequestId(request.requestId);
    try {
      await api.post(routes.webhook.discardAnnouncementJob(request.requestId));
      toastSuccess(t('announcement.panel.discarded'));
      fetchSnapshot(kind);
    } catch (err) {
      console.error('Error discarding announcement job:', err);
      toastError(err.response?.data?.error || t('announcement.errors.discardFailed'));
    } finally {
      setDiscardingRequestId(null);
    }
  }, [discardingRequestId, t, fetchSnapshot, kind]);

  const applyQueues = useCallback((data) => {
    setNewLevelEntries(data.newLevels);
    setRerateEntries(data.rerates);
    setCurationEntries(data.curations);
    setCurationRerateEntries(data.curationRerates);
    setPasses(data.passes);
    setDelayedPasses(data.delayedPasses || []);

    const tabRows = {
      newLevels: data.newLevels,
      rerates: data.rerates,
      curations: data.curations,
      curationRerates: data.curationRerates,
    };
    setSelectedQueueRowIds(prev =>
      prev.filter(id => {
        const rows = tabRows[activeTabRef.current];
        return Array.isArray(rows) && rows.some(entry => entry.queueRowId === id);
      }),
    );
    setSelectedPasses(prev =>
      prev.filter(id => data.passes.some(pass => pass.id === id)),
    );
  }, []);

  const loadQueues = useCallback(async () => {
    if (curationOnly) {
      const [curationsResponse, curationReratesResponse] = await Promise.all([
        api.get(routes.database.levels.unannouncedCurations()),
        api.get(routes.database.levels.unannouncedCurationRerates()),
      ]);
      return {
        newLevels: [],
        rerates: [],
        curations: curationsResponse.data,
        curationRerates: curationReratesResponse.data,
        passes: [],
        delayedPasses: [],
      };
    }

    const [
      newLevelsResponse,
      reratesResponse,
      curationsResponse,
      curationReratesResponse,
      passesResponse,
      delayedResponse,
    ] = await Promise.all([
      api.get(routes.database.levels.unannouncedNew()),
      api.get(routes.database.levels.unannouncedRerates()),
      api.get(routes.database.levels.unannouncedCurations()),
      api.get(routes.database.levels.unannouncedCurationRerates()),
      api.get(routes.database.passes.unannouncedNew()),
      api.get(routes.database.passes.unannouncedDelayed()),
    ]);
    return {
      newLevels: newLevelsResponse.data,
      rerates: reratesResponse.data,
      curations: curationsResponse.data,
      curationRerates: curationReratesResponse.data,
      passes: passesResponse.data,
      delayedPasses: delayedResponse.data,
    };
  }, [curationOnly]);

  const fetchItems = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      applyQueues(await loadQueues());
    } catch (err) {
      toastError(t('announcement.errors.fetchFailed'));
      console.error('Error fetching items:', err);
    } finally {
      setIsLoading(false);
    }
  }, [applyQueues, loadQueues, t]);

  useEffect(() => {
    if (!flagsReady || !curationAnnouncer) return;
    fetchItems();
  }, [flagsReady, curationAnnouncer, fetchItems]);

  const handleQueueRowCheckboxChange = (queueRowId) => {
    setSelectedQueueRowIds(prev => {
      if (prev.includes(queueRowId)) {
        return prev.filter(id => id !== queueRowId);
      }
      return [...prev, queueRowId];
    });
  };

  const handlePassCheckboxChange = (passId) => {
    setSelectedPasses(prev => {
      if (prev.includes(passId)) {
        return prev.filter(id => id !== passId);
      }
      return [...prev, passId];
    });
  };

  const handleRemoveQueueRow = (queueRowId) => {
    setNewLevelEntries(prev => prev.filter(e => e.queueRowId !== queueRowId));
    setRerateEntries(prev => prev.filter(e => e.queueRowId !== queueRowId));
    setCurationEntries(prev => prev.filter(e => e.queueRowId !== queueRowId));
    setCurationRerateEntries(prev => prev.filter(e => e.queueRowId !== queueRowId));
    setSelectedQueueRowIds(prev => prev.filter(id => id !== queueRowId));
  };

  const handleRemovePass = (passId) => {
    setPasses(prev => prev.filter(pass => pass.id !== passId));
    setDelayedPasses(prev => prev.filter(pass => pass.id !== passId));
    setSelectedPasses(prev => prev.filter(id => id !== passId));
  };

  const handleOpenDelay = (pass) => {
    setDelayTarget(pass);
  };

  const handleSaveDelay = async (next) => {
    const pass = delayTarget;
    if (!pass?.id || next.skipAnnouncement) return;
    try {
      const { data } = await api.put(routes.database.passes.announcementDelay(pass.id), {
        announceAt: next.announceAt,
      });
      const updated = data?.pass ? { ...pass, ...data.pass } : { ...pass, announceAt: next.announceAt };
      setPasses(prev => prev.map(item => (item.id === pass.id ? updated : item)));
      setDelayedPasses(prev => prev.map(item => (item.id === pass.id ? updated : item)));
      setDelayTarget(null);
      toastSuccess(t('announcement.success.delaySaved'));
    } catch (err) {
      console.error('Error saving announcement delay:', err);
      toastError(err.response?.data?.error || t('announcement.errors.delayFailed'));
    }
  };

  const handleReturnDelayed = async (pass) => {
    if (!window.confirm(t('announcement.delay.returnConfirm'))) return;
    try {
      await api.post(routes.database.passes.announcementDelayRelease(), {
        passIds: [pass.id],
      });
      const restored = {
        ...pass,
        announceAt: null,
        announcementHold: false,
        announcementScheduledBy: null,
      };
      setDelayedPasses(prev => prev.filter(item => item.id !== pass.id));
      setPasses(prev => [restored, ...prev.filter(item => item.id !== pass.id)]);
      toastSuccess(t('announcement.success.returned'));
    } catch (err) {
      console.error('Error returning delayed pass:', err);
      toastError(err.response?.data?.error || t('announcement.errors.returnFailed'));
    }
  };

  const handleAnnounce = async () => {
    const hasSelectedItems =
      selectedQueueRowIds.length > 0 || selectedPasses.length > 0;
    if (!hasSelectedItems) return;

    const validPassIds = selectedPasses.filter(id => !isNaN(id) && id > 0);
    const validQueueRowIds = selectedQueueRowIds.filter(
      id => !isNaN(id) && id > 0,
    );

    if (
      validPassIds.length !== selectedPasses.length ||
      validQueueRowIds.length !== selectedQueueRowIds.length
    ) {
      toastError(t('announcement.errors.invalidIds'));
      return;
    }

    if (curationOnly && !CURATION_TABS.includes(tab)) return;

    setIsAnnouncing(true);
    try {
      let requestId = null;
      let queuedImmediate = validQueueRowIds.length > 0;

      if (validQueueRowIds.length > 0) {
        const webhookUrl = QUEUE_WEBHOOK[tab]?.();
        if (!webhookUrl) {
          toastError(t('announcement.errors.announceFailed'));
          return;
        }
        const { data } = await api.post(webhookUrl, {
          queueRowIds: validQueueRowIds,
        });
        requestId = data?.requestId || requestId;
      }

      if (!curationOnly && validPassIds.length > 0) {
        const { data } = await api.post(`${routes.webhook.root()}/passes`, {
          passIds: validPassIds,
        });
        requestId = data?.requestId || requestId;
        queuedImmediate = queuedImmediate || (data?.addedItemCount || 0) > 0;
        const scheduledPassIds = Array.isArray(data?.scheduledPassIds)
          ? data.scheduledPassIds
          : [];
        if (scheduledPassIds.length > 0) {
          const scheduledSet = new Set(scheduledPassIds);
          const moving = passes.filter(pass => scheduledSet.has(pass.id));
          setPasses(prev => prev.filter(pass => !scheduledSet.has(pass.id)));
          setDelayedPasses(prev => [
            ...moving.map(pass => ({ ...pass, announcementHold: true })),
            ...prev.filter(pass => !scheduledSet.has(pass.id)),
          ]);
          toastSuccess(t('announcement.success.scheduled', { count: scheduledPassIds.length }));
        }
      }

      if (validQueueRowIds.length > 0) {
        for (const queueRowId of validQueueRowIds) {
          removeAnnouncedQueueRow(queueRowId, kind);
        }
      }
      setSelectedQueueRowIds([]);
      setSelectedPasses([]);
      if (requestId && queuedImmediate) setFocusedRequestId(requestId);
      if (queuedImmediate) {
        toastSuccess(t('announcement.success.queued'));
      }
      await fetchSnapshot(kind);
    } catch (err) {
      console.error('Error announcing items:', err);
      const status = err?.response?.status;
      const data = err?.response?.data;
      if (status === 429 || data?.code === 'DISCORD_WEBHOOK_BLOCKED') {
        const retryAfterMs = data?.retryAfterMs;
        setGate({
          blocked: true,
          retryAfterMs: retryAfterMs || 60_000,
          blockedUntil: data?.blockedUntil || null,
        });
        toastError(
          t('announcement.errors.discordBlocked', {
            time: formatRetryAfter(retryAfterMs || 60_000),
          }),
        );
      } else {
        toastError(
          data?.details || data?.error || t('announcement.errors.announceFailed'),
        );
      }
    } finally {
      setIsAnnouncing(false);
    }
  };

  const handleEditLevel = (level) => {
    setEditingLevel(level);
  };

  const handleLevelUpdate = async (updatedData) => {
    try {
      applyQueues(await loadQueues());
    } catch (err) {
      console.error('Error refreshing data:', err);
    }
    if (updatedData?.keepEditOpen) {
      if (updatedData.level) {
        setEditingLevel(prev => (prev ? { ...prev, ...updatedData.level } : updatedData.level));
      }
      return;
    }
    setEditingLevel(null);
  };

  const handleSelectAll = () => {
    if (tab === 'passes') {
      const allPassIds = passes.map(pass => pass.id);
      const shouldSelectAll = selectedPasses.length !== passes.length;
      setSelectedPasses(shouldSelectAll ? allPassIds : []);
    } else {
      const currentEntries =
        tab === 'newLevels'
          ? newLevelEntries
          : tab === 'rerates'
            ? rerateEntries
            : tab === 'curations'
              ? curationEntries
              : curationRerateEntries;
      const allIds = currentEntries.map(e => e.queueRowId);
      const shouldSelectAll = selectedQueueRowIds.length !== currentEntries.length;
      setSelectedQueueRowIds(shouldSelectAll ? allIds : []);
    }
  };

  if (!flagsReady) {
    return (
      <>
        <MetaTags {...pageMeta} />

        <div className="announcement-page">
          <div className="announcement-container page-content">
            <div className="loader-shell loader-shell--tall">
              <div className="loader loader-relative" />
            </div>
          </div>
        </div>
      </>
    );
  }

  if (!curationAnnouncer) {
    return (
      <AccessDenied
        metaTitle={t('announcement.meta.title')}
        metaDescription={t('announcement.meta.description')}
      />
    );
  }

  if (error) {
    return (
      <>
        <MetaTags {...pageMeta} />

        <div className="announcement-page">
          <ScrollButton />
          <div className="announcement-container page-content">
            <div className="error-message">{error}</div>
            <button onClick={fetchItems} className="announce-button">
              {t('announcement.buttons.retry')}
            </button>
          </div>
        </div>
      </>
    );
  }

  const showDelayedToggle = isSuperAdmin && (tab === 'passes' || viewingDelayed);
  const visibleEntries = viewingDelayed
    ? delayedPasses
    : tab === 'passes'
    ? passes
    : tab === 'newLevels'
      ? newLevelEntries
      : tab === 'rerates'
        ? rerateEntries
        : tab === 'curations'
          ? curationEntries
          : curationRerateEntries;
  const listCount = visibleEntries.length;
  const selectedCount = tab === 'passes'
    ? selectedPasses.length
    : selectedQueueRowIds.length;
  const allSelected = listCount > 0 && selectedCount === listCount;

  return (
    <>
      <MetaTags {...pageMeta} />

      <div className="announcement-page">
        <ScrollButton />
        <div className="announcement-container page-content">
          <div className="header-container">
            <h1>{t('announcement.header.title')}</h1>
            <button
              className="refresh-button"
              onClick={() => {
                fetchItems();
                fetchSnapshot(kind);
              }}
              disabled={isLoading}
              aria-label={t('announcement.buttons.refresh')}
            >
              <RefreshIcon color="#fff" size="40px" />
            </button>
          </div>

          <div className="tab-header">
            <div className="submission-tabs">
              {visibleTabs.map((tabId) => (
                <button
                  key={tabId}
                  className={`tab-button ${tab === tabId ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab(tabId);
                    setSelectedQueueRowIds([]);
                    setSelectedPasses([]);
                    setFocusedRequestId(null);
                    setViewingDelayed(false);
                  }}
                >
                  {t(`announcement.tabs.${tabId}`)}
                </button>
              ))}
            </div>
          </div>

          {gate?.blocked && (
            <div className="announcement-gate-banner" role="status">
              {t('announcement.gate.banner', {
                time: formatRetryAfter(gate.retryAfterMs || 60_000),
              })}
            </div>
          )}

          <div className="announcement-layout">
            <div className="announcement-main">
              {error && <div className="error-message">{error}</div>}

              <div className="announcement-actions">
                {!viewingDelayed && (
                  <button
                    className="announce-button"
                    onClick={handleAnnounce}
                    disabled={
                      isLoading ||
                      isAnnouncing ||
                      gate?.blocked ||
                      (tab === 'passes'
                        ? selectedPasses.length === 0
                        : selectedQueueRowIds.length === 0)
                    }
                  >
                    {isAnnouncing
                      ? t('announcement.buttons.announcing')
                      : t('announcement.buttons.announce')}
                  </button>
                )}
                {showDelayedToggle && (
                  <button
                    type="button"
                    className={`announcement-delay-toggle${viewingDelayed ? ' is-active' : ''}`}
                    onClick={() => setViewingDelayed(open => !open)}
                    aria-label={
                      viewingDelayed
                        ? t('announcement.buttons.mainList')
                        : t('announcement.buttons.delayedList')
                    }
                    title={
                      viewingDelayed
                        ? t('announcement.buttons.mainList')
                        : t('announcement.buttons.delayedList')
                    }
                  >
                    <TimerIcon color="currentColor" size={22} />
                    {delayedPasses.length > 0 && (
                      <span className="announcement-delay-toggle__count">
                        {delayedPasses.length}
                      </span>
                    )}
                  </button>
                )}
              </div>

              {!viewingDelayed && (
              <div className="announcement-list-bar">
                <button
                  className="select-all-button"
                  onClick={handleSelectAll}
                  disabled={isLoading || listCount === 0}
                >
                  {allSelected
                    ? t('announcement.buttons.deselectAll')
                    : t('announcement.buttons.selectAll')}
                </button>
                <span className="announcement-list-count">
                  {t('announcement.listCount', { count: listCount })}
                </span>
              </div>
              )}
              {viewingDelayed && (
                <div className="announcement-list-bar">
                  <span className="announcement-list-count">
                    {t('announcement.listCount', { count: delayedPasses.length })}
                  </span>
                </div>
              )}

              {!viewingDelayed && tab === 'newLevels' && (
                <NewLevelsTab
                  entries={newLevelEntries}
                  selectedQueueRowIds={selectedQueueRowIds}
                  onCheckboxChange={handleQueueRowCheckboxChange}
                  onRemove={handleRemoveQueueRow}
                  onEdit={handleEditLevel}
                  isLoading={isLoading}
                />
              )}

              {!viewingDelayed && tab === 'rerates' && (
                <ReratesTab
                  entries={rerateEntries}
                  selectedQueueRowIds={selectedQueueRowIds}
                  onCheckboxChange={handleQueueRowCheckboxChange}
                  onRemove={handleRemoveQueueRow}
                  onEdit={handleEditLevel}
                  isLoading={isLoading}
                />
              )}

              {!viewingDelayed && tab === 'curations' && (
                <CurationsTab
                  entries={curationEntries}
                  selectedQueueRowIds={selectedQueueRowIds}
                  onCheckboxChange={handleQueueRowCheckboxChange}
                  onRemove={handleRemoveQueueRow}
                  onEdit={handleEditLevel}
                  isLoading={isLoading}
                  kind="NEW"
                  allowEdit={isSuperAdmin}
                />
              )}

              {!viewingDelayed && tab === 'curationRerates' && (
                <CurationsTab
                  entries={curationRerateEntries}
                  selectedQueueRowIds={selectedQueueRowIds}
                  onCheckboxChange={handleQueueRowCheckboxChange}
                  onRemove={handleRemoveQueueRow}
                  onEdit={handleEditLevel}
                  isLoading={isLoading}
                  kind="RERATE"
                  allowEdit={isSuperAdmin}
                />
              )}

              {viewingDelayed && (
                <PassesTab
                  passes={delayedPasses}
                  selectedPasses={[]}
                  onCheckboxChange={handlePassCheckboxChange}
                  onRemove={handleRemovePass}
                  onOpenDelay={handleOpenDelay}
                  onReturn={handleReturnDelayed}
                  delayedMode
                  isLoading={isLoading}
                  emptyMessage={t('announcement.delay.empty')}
                />
              )}

              {!viewingDelayed && tab === 'passes' && (
                <PassesTab
                  passes={passes}
                  selectedPasses={selectedPasses}
                  onCheckboxChange={handlePassCheckboxChange}
                  onRemove={handleRemovePass}
                  onOpenDelay={handleOpenDelay}
                  isLoading={isLoading}
                />
              )}
            </div>

            <AnnouncementJobsPanel
              open={openJobs}
              recent={recentJobs}
              focusedRequestId={focusedRequestId}
              gate={gate}
              loading={!panelReady}
              onDiscard={handleDiscardRequest}
              discardingRequestId={discardingRequestId}
            />
          </div>
        </div>

        {delayTarget && (
          <AnnouncementDelayPopup
            isOpen
            initialSkip={false}
            initialAnnounceAt={delayTarget.announceAt}
            disableSkip
            onClose={() => setDelayTarget(null)}
            onSave={handleSaveDelay}
          />
        )}

        {editingLevel && isSuperAdmin && (
          <EditLevelPopup
            level={editingLevel}
            onClose={() => setEditingLevel(null)}
            onUpdate={handleLevelUpdate}
            isFromAnnouncementPage={true}
          />
        )}
      </div>
    </>
  );
};

export default AnnouncementPage;
