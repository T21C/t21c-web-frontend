// tuf-search: #TranslationHelperPage #translationHelper
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { MetaTags } from '@/components/common/display';
import { buildStaticPageMeta } from '@/utils/meta';
import {
  HELLO_INTERVAL_MS,
  HELLO_STALE_MS,
  createTranslationBundle,
  createTranslationHelperBye,
  createTranslationHelperHello,
  createTranslationHelperPing,
  createTranslationSaved,
  getTranslationHelperTabId,
  openTranslationHelperChannel,
  parseTranslationHelperMessage,
  setTranslationHelperEnabled,
} from '@/utils/translationHelper/channel';
import {
  createLanguageFile,
  initializeEmptyLanguageFolder,
  readLanguageFolder,
  writeLanguageFile,
} from '@/utils/translationHelper/languageFolder';
import { locateTranslationKey, setNestedValue } from '@/utils/translationHelper/translationFiles';
import './translationHelperPage.css';

const TranslationHelperPage = () => {
  const { t } = useTranslation('pages');
  const location = useLocation();
  const channelRef = useRef(null);
  const tabIdRef = useRef(getTranslationHelperTabId());
  const folderRef = useRef(null);
  const filesRef = useRef(new Map());
  const resourcesRef = useRef({ common: {}, pages: {}, components: {} });
  const revisionRef = useRef(0);
  const languageRef = useRef('');
  const publishBundleRef = useRef(() => {});
  const [active, setActive] = useState(true);
  const [unsupported, setUnsupported] = useState(false);
  const [pages, setPages] = useState({});
  const [folderLanguage, setFolderLanguage] = useState('');
  const [openingFolder, setOpeningFolder] = useState(false);

  const pageMeta = useMemo(
    () => buildStaticPageMeta({
      title: t('translations.helper.metaTitle'),
      description: t('translations.helper.metaDescription'),
      pathname: location.pathname,
      image: '/og-image.jpg',
      type: 'website',
      noindex: true,
    }),
    [t, location.pathname],
  );

  const pageList = useMemo(
    () => Object.entries(pages)
      .map(([tabId, page]) => ({ tabId, path: page.path }))
      .sort((left, right) => left.path.localeCompare(right.path) || left.tabId.localeCompare(right.tabId)),
    [pages],
  );

  publishBundleRef.current = () => {
    const channel = channelRef.current;
    if (!channel || !languageRef.current) return;
    channel.postMessage(createTranslationBundle({
      tabId: tabIdRef.current,
      revision: revisionRef.current,
      language: languageRef.current,
      resources: resourcesRef.current,
    }));
  };

  useEffect(() => {
    if (!active) return undefined;

    const channel = openTranslationHelperChannel();
    if (!channel) {
      setUnsupported(true);
      setTranslationHelperEnabled(false);
      return undefined;
    }

    setUnsupported(false);
    setTranslationHelperEnabled(true);
    channelRef.current = channel;
    const tabId = tabIdRef.current;

    const publish = () => {
      channel.postMessage(createTranslationHelperHello('helper', tabId, '/translation/helper'));
    };

    const remember = (tabIdToRemember, path) => {
      setPages((current) => ({
        ...current,
        [tabIdToRemember]: { path, seenAt: Date.now() },
      }));
    };

    publish();
    publishBundleRef.current();
    const helloTimer = window.setInterval(publish, HELLO_INTERVAL_MS);
    const sweepTimer = window.setInterval(() => {
      const cutoff = Date.now() - HELLO_STALE_MS;
      setPages((current) => {
        let changed = false;
        const next = {};
        Object.entries(current).forEach(([id, page]) => {
          if (page.seenAt >= cutoff) next[id] = page;
          else changed = true;
        });
        return changed ? next : current;
      });
    }, 1000);

    const replySaved = (targetId, fullKey, ok, error = null) => {
      channel.postMessage(createTranslationSaved({
        tabId,
        targetId,
        fullKey,
        ok,
        error,
      }));
    };

    const saveValue = async (incoming) => {
      const located = locateTranslationKey(incoming.fullKey);
      if (!located || incoming.value.length > 20000) {
        replySaved(incoming.tabId, incoming.fullKey, false, 'key');
        return;
      }
      if (!folderRef.current) {
        replySaved(incoming.tabId, incoming.fullKey, false, 'folder');
        return;
      }
      try {
        let record = filesRef.current.get(located.relativePath);
        if (!record) {
          record = await createLanguageFile(folderRef.current, located);
          filesRef.current.set(located.relativePath, record);
          if (located.ns === 'common') Object.assign(resourcesRef.current.common, record.json);
          else resourcesRef.current[located.ns][located.fileName] = record.json;
        }
        setNestedValue(record.json, located.innerPath, incoming.value);
        setNestedValue(resourcesRef.current[located.ns], located.resourcePath, incoming.value);
        await writeLanguageFile(record);
        revisionRef.current += 1;
        publishBundleRef.current();
        replySaved(incoming.tabId, incoming.fullKey, true);
      } catch {
        replySaved(incoming.tabId, incoming.fullKey, false, 'write');
      }
    };

    channel.onmessage = (event) => {
      const incoming = parseTranslationHelperMessage(event.data);
      if (!incoming || incoming.tabId === tabId) return;

      if (incoming.type === 'hello' && incoming.role === 'page') {
        remember(incoming.tabId, incoming.path);
        publish();
        publishBundleRef.current();
        return;
      }

      if (incoming.type === 'pong' && incoming.role === 'page') {
        remember(incoming.tabId, incoming.path);
        return;
      }

      if (incoming.type === 'save' && incoming.role === 'page') {
        saveValue(incoming);
        return;
      }

      if (incoming.type === 'bye' && incoming.role !== 'helper') {
        setPages((current) => {
          if (!current[incoming.tabId]) return current;
          const next = { ...current };
          delete next[incoming.tabId];
          return next;
        });
      }
    };

    return () => {
      window.clearInterval(helloTimer);
      window.clearInterval(sweepTimer);
      channelRef.current = null;
      channel.postMessage(createTranslationHelperBye('helper', tabId));
      channel.close();
    };
  }, [active]);

  const ping = (targetId) => {
    const channel = channelRef.current;
    if (!channel) return;
    channel.postMessage(createTranslationHelperPing(tabIdRef.current, targetId));
  };

  const stop = () => {
    setTranslationHelperEnabled(false);
    setPages({});
    setActive(false);
  };

  const start = () => {
    setPages({});
    setActive(true);
  };

  const openFolder = async () => {
    if (typeof window.showDirectoryPicker !== 'function') {
      toast.error(t('translations.helper.folderUnsupported'));
      return;
    }
    setOpeningFolder(true);
    try {
      const root = await window.showDirectoryPicker({
        id: 'tuf-translation-folder',
        mode: 'readwrite',
      });
      let loaded = await readLanguageFolder(root);
      let initialized = false;
      if (!loaded.fileCount) {
        const proceed = window.confirm(t('translations.helper.folderInitializeConfirm', {
          language: root.name,
        }));
        if (!proceed) return;
        await initializeEmptyLanguageFolder(root);
        loaded = await readLanguageFolder(root);
        initialized = true;
      }
      folderRef.current = root;
      filesRef.current = loaded.files;
      resourcesRef.current = loaded.resources;
      languageRef.current = root.name;
      revisionRef.current += 1;
      setFolderLanguage(root.name);
      publishBundleRef.current();
      toast.success(initialized
        ? t('translations.helper.folderInitialized', { language: root.name })
        : t('translations.helper.folderReady', { language: root.name }));
    } catch (error) {
      if (error?.name === 'AbortError') return;
      const detail = error instanceof Error && error.message.includes('/') ? error.message : '';
      toast.error(detail
        ? t('translations.helper.folderErrorFile', { file: detail })
        : t('translations.helper.folderError'));
    } finally {
      setOpeningFolder(false);
    }
  };

  return (
    <div className="translation-helper" data-tl-skip>
      <MetaTags meta={pageMeta} />
      <div className="translation-helper__container">
        <h1 className="translation-helper__title">{t('translations.helper.title')}</h1>
        <p className="translation-helper__body">{t('translations.helper.body')}</p>

        <section className="translation-helper__section">
          <h2>{t('translations.helper.filesTitle')}</h2>
          <p className="translation-helper__body">{t('translations.helper.filesBody')}</p>
          {folderLanguage && (
            <p className="translation-helper__waiting">
              {t('translations.helper.folderReady', { language: folderLanguage })}
            </p>
          )}
          {!folderLanguage && (
            <p className="translation-helper__waiting">{t('translations.helper.folderWaiting')}</p>
          )}
          <div className="translation-helper__actions">
            <button
              type="button"
              className="btn-fill-primary btn-sm"
              onClick={openFolder}
              disabled={openingFolder}
            >
              {t('translations.helper.openFolder')}
            </button>
          </div>
        </section>

        {unsupported && (
          <p className="translation-helper__warning">{t('translations.helper.unsupported')}</p>
        )}

        {active && !unsupported && pageList.length === 0 && (
          <p className="translation-helper__waiting">{t('translations.helper.waiting')}</p>
        )}

        {!active && (
          <p className="translation-helper__waiting">{t('translations.helper.stopped')}</p>
        )}

        {active && pageList.length > 0 && (
          <section className="translation-helper__section">
            <h2>{t('translations.helper.connectedTitle')}</h2>
            <ul className="translation-helper__tabs">
              {pageList.map((page) => (
                <li key={page.tabId} className="translation-helper__tab">
                  <code className="translation-helper__path">{page.path}</code>
                  <button
                    type="button"
                    className="btn-fill-primary btn-sm"
                    onClick={() => ping(page.tabId)}
                  >
                    {t('translations.helper.ping')}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="translation-helper__actions">
          {active && !unsupported && (
            <button type="button" className="btn-fill-secondary btn-sm" onClick={stop}>
              {t('translations.helper.stop')}
            </button>
          )}
          {!active && (
            <button type="button" className="btn-fill-primary btn-sm" onClick={start}>
              {t('translations.helper.start')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default TranslationHelperPage;
