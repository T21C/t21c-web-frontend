// tuf-search: #TranslationHelperBridge #translationHelper
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import i18next from '@/translations/config';
import { useAuth } from '@/contexts/AuthContext';
import { hasFlag, permissionFlags } from '@/utils/UserPermissions';
import {
  isTranslatorViewAll,
  setTranslatorViewAll,
  subscribeTranslatorViewAll,
} from '@/utils/translationHelper/translatorViewAll';
import {
  HELLO_INTERVAL_MS,
  HELLO_STALE_MS,
  createTranslationHelperBye,
  createTranslationHelperHello,
  createTranslationHelperPong,
  getTranslationHelperTabId,
  isTranslationHelperEnabled,
  openTranslationHelperChannel,
  parseTranslationHelperMessage,
  registerTranslationIpcPost,
  subscribeTranslationHelperEnabled,
} from '@/utils/translationHelper/channel';
import {
  getTranslationHighlight,
  setTranslationClickIntercept,
  subscribeTranslationHighlight,
} from '@/utils/translationHelper/highlightState';
import {
  applyTranslationPreview,
  disableTranslationHighlight,
  enableTranslationHighlight,
  notifyTranslationSaved,
} from '@/utils/translationHelper/previewBundle';
import { ReferenceIcon } from '@/components/common/icons';
import { TranslationChromePortal } from './TranslationChromePortal';
import './translationHelperBridge.css';

const currentPath = (location) => `${location.pathname}${location.search}`;

export const TranslationHelperBridge = () => {
  const { t } = useTranslation('pages');
  const { user } = useAuth();
  const location = useLocation();
  const pathRef = useRef(currentPath(location));
  const channelRef = useRef(null);
  const [enabled, setEnabled] = useState(() => isTranslationHelperEnabled());
  const [helperConnected, setHelperConnected] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const highlight = useSyncExternalStore(
    subscribeTranslationHighlight,
    getTranslationHighlight,
    getTranslationHighlight,
  );
  const viewAll = useSyncExternalStore(
    subscribeTranslatorViewAll,
    isTranslatorViewAll,
    isTranslatorViewAll,
  );
  const isHelperRoute = location.pathname === '/translation/helper';
  const canViewAll = hasFlag(user, permissionFlags.TRANSLATOR);

  pathRef.current = currentPath(location);

  useEffect(() => subscribeTranslationHelperEnabled(() => {
    setEnabled(isTranslationHelperEnabled());
  }), []);

  useEffect(() => {
    if (!helperConnected) setTranslatorViewAll(false);
  }, [helperConnected]);

  useEffect(() => {
    if (!enabled || isHelperRoute) {
      setHelperConnected(false);
      disableTranslationHighlight();
      return undefined;
    }

    const channel = openTranslationHelperChannel();
    if (!channel) return undefined;

    const tabId = getTranslationHelperTabId();
    const helpers = new Map();
    const unregisterPost = registerTranslationIpcPost((payload) => channel.postMessage(payload));

    const publishConnected = () => {
      const cutoff = Date.now() - HELLO_STALE_MS;
      for (const [id, seenAt] of helpers) {
        if (seenAt < cutoff) helpers.delete(id);
      }
      const alive = helpers.size > 0;
      setHelperConnected((current) => (current === alive ? current : alive));
    };

    const publish = () => {
      channel.postMessage(createTranslationHelperHello('page', tabId, pathRef.current));
    };

    channelRef.current = channel;
    publish();
    const helloTimer = window.setInterval(publish, HELLO_INTERVAL_MS);
    const sweepTimer = window.setInterval(publishConnected, 1000);

    channel.onmessage = (event) => {
      const incoming = parseTranslationHelperMessage(event.data);
      if (!incoming || incoming.tabId === tabId) return;

      if (incoming.type === 'hello' && incoming.role === 'helper') {
        helpers.set(incoming.tabId, Date.now());
        setHelperConnected(true);
        enableTranslationHighlight();
        return;
      }

      if (incoming.type === 'bye' && incoming.role === 'helper') {
        helpers.delete(incoming.tabId);
        const alive = helpers.size > 0;
        setHelperConnected(alive);
        if (!alive) disableTranslationHighlight();
        return;
      }

      if (incoming.type === 'bundle' && incoming.role === 'helper') {
        helpers.set(incoming.tabId, Date.now());
        setHelperConnected(true);
        applyTranslationPreview(incoming);
        return;
      }

      if (incoming.type === 'saved' && incoming.role === 'helper' && incoming.targetId === tabId) {
        notifyTranslationSaved(incoming);
        if (incoming.ok) {
          toast.success(i18next.t('translations.helper.saved', {
            ns: 'pages',
            key: incoming.fullKey,
            applyPostProcessor: false,
          }));
        } else if (incoming.error === 'folder') {
          toast.error(i18next.t('translations.helper.saveNoFolder', { ns: 'pages', applyPostProcessor: false }));
        } else {
          toast.error(i18next.t('translations.helper.saveFailed', {
            ns: 'pages',
            key: incoming.fullKey,
            applyPostProcessor: false,
          }));
        }
        return;
      }

      if (
        incoming.type === 'ping'
        && incoming.role === 'helper'
        && (!incoming.targetId || incoming.targetId === tabId)
      ) {
        toast.success(i18next.t('translations.helper.pingToast', { ns: 'pages' }));
        channel.postMessage(createTranslationHelperPong(tabId, pathRef.current));
      }
    };

    return () => {
      window.clearInterval(helloTimer);
      window.clearInterval(sweepTimer);
      channelRef.current = null;
      unregisterPost();
      channel.postMessage(createTranslationHelperBye('page', tabId));
      channel.close();
      setHelperConnected(false);
      disableTranslationHighlight();
    };
  }, [enabled, isHelperRoute]);

  useEffect(() => {
    const channel = channelRef.current;
    if (!channel || !enabled || isHelperRoute) return;
    channel.postMessage(
      createTranslationHelperHello('page', getTranslationHelperTabId(), pathRef.current),
    );
  }, [enabled, isHelperRoute, location.pathname, location.search]);

  if (!enabled || isHelperRoute) return null;

  if (collapsed) {
    return (
      <TranslationChromePortal>
        <button
          type="button"
          className="translation-helper-bridge__launcher"
          data-tl-skip
          aria-label={t('translations.helper.expand', { applyPostProcessor: false })}
          onClick={() => setCollapsed(false)}
        >
          <ReferenceIcon size={18} color="currentColor" />
        </button>
      </TranslationChromePortal>
    );
  }

  return (
    <TranslationChromePortal>
      <div className="translation-helper-bridge" role="status" data-tl-skip>
      <div className="translation-helper-bridge__header">
        <div className="translation-helper-bridge__copy">
          {helperConnected && (
            <Link className="translation-helper-bridge__link" to="/translation/helper">
              {t('translations.helper.chipConnected', { applyPostProcessor: false })}
            </Link>
          )}
          {helperConnected && highlight.language && (
            <span className="translation-helper-bridge__label">
              {t('translations.helper.chipEditing', { language: highlight.language, applyPostProcessor: false })}
            </span>
          )}
          {!helperConnected && (
            <div className="translation-helper-bridge__waiting">
              <span className="translation-helper-bridge__label">
                {t('translations.helper.chipWaiting', { applyPostProcessor: false })}
              </span>
              <Link className="translation-helper-bridge__link" to="/translation/helper">
                {t('translations.helper.chipOpen', { applyPostProcessor: false })}
              </Link>
            </div>
          )}
        </div>
        <button
          type="button"
          className="translation-helper-bridge__collapse"
          aria-label={t('translations.helper.collapse', { applyPostProcessor: false })}
          onClick={() => setCollapsed(true)}
        >
          −
        </button>
      </div>
      {helperConnected && (
        <div className="translation-helper-bridge__actions">
          <button
            type="button"
            className={`translation-helper-bridge__catch${highlight.interceptClicks ? ' translation-helper-bridge__catch--on' : ''}`}
            aria-pressed={highlight.interceptClicks}
            onClick={() => setTranslationClickIntercept(!highlight.interceptClicks)}
          >
            {highlight.interceptClicks
              ? t('translations.helper.catchingClicks', { applyPostProcessor: false })
              : t('translations.helper.catchClicks', { applyPostProcessor: false })}
          </button>
          {canViewAll && (
            <button
              type="button"
              className={`translation-helper-bridge__catch${viewAll ? ' translation-helper-bridge__catch--on' : ''}`}
              aria-pressed={viewAll}
              onClick={() => setTranslatorViewAll(!viewAll)}
            >
              {viewAll
                ? t('translations.helper.viewingAll', { applyPostProcessor: false })
                : t('translations.helper.viewAll', { applyPostProcessor: false })}
            </button>
          )}
        </div>
      )}
      </div>
    </TranslationChromePortal>
  );
};
