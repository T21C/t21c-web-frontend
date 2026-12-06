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
  clearTranslationFolderHandle,
  getFolderPermission,
  loadTranslationFolderHandle,
  pickTranslationFolder,
  requestFolderPermission,
  saveTranslationFolderHandle,
} from '@/utils/translationHelper/folderMemory';
import { watchLanguageFolder } from '@/utils/translationHelper/folderWatch';
import {
  createLanguageFile,
  initializeEmptyLanguageFolder,
  loadEnglishTranslationCatalog,
  readLanguageFolder,
  writeLanguageFile,
} from '@/utils/translationHelper/languageFolder';
import { previewTranslationKeyTree } from '@/utils/translationHelper/keyTree';
import {
  diffTranslationFile,
  locateTranslationKey,
  parseTranslationRelativePath,
  setNestedValue,
} from '@/utils/translationHelper/translationFiles';
import TranslationNotepad from './TranslationNotepad';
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
  const catalogRef = useRef([]);
  const englishByPathRef = useRef(new Map());
  const refreshFileProgressRef = useRef(() => {});
  const attachFolderRef = useRef(async () => false);
  const rememberedHandleRef = useRef(null);
  const ownWriteUntilRef = useRef(0);
  const reloadFromDiskRef = useRef(async () => {});
  const [folderEpoch, setFolderEpoch] = useState(0);
  const [active, setActive] = useState(true);
  const [unsupported, setUnsupported] = useState(false);
  const [pages, setPages] = useState({});
  const [folderLanguage, setFolderLanguage] = useState('');
  const [rememberedName, setRememberedName] = useState('');
  const [openingFolder, setOpeningFolder] = useState(false);
  const [fileProgress, setFileProgress] = useState([]);
  const [selectedFile, setSelectedFile] = useState('');
  const [notepad, setNotepad] = useState(null);
  const [savingNotepad, setSavingNotepad] = useState(false);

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

  const overall = useMemo(() => {
    const total = fileProgress.reduce((sum, row) => sum + row.total, 0);
    const present = fileProgress.reduce((sum, row) => sum + row.present, 0);
    const percent = total === 0 ? 0 : present >= total ? 100 : Math.floor((present / total) * 100);
    return { total, present, percent };
  }, [fileProgress]);

  const selectedProgress = useMemo(
    () => fileProgress.find((row) => row.relativePath === selectedFile) || null,
    [fileProgress, selectedFile],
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

  const markOwnWrite = () => {
    ownWriteUntilRef.current = Date.now() + 2000;
  };

  refreshFileProgressRef.current = (relativePath, json) => {
    const englishJson = englishByPathRef.current.get(relativePath);
    if (!englishJson) return;
    const diff = diffTranslationFile(englishJson, json);
    setFileProgress((current) => current.map((row) => (
      row.relativePath === relativePath ? { relativePath, ...diff } : row
    )));
  };

  useEffect(() => {
    let cancelled = false;
    loadEnglishTranslationCatalog()
      .then((catalog) => {
        if (cancelled) return;
        catalogRef.current = catalog;
        englishByPathRef.current = new Map(catalog.map((doc) => [doc.relativePath, doc.json]));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof window.showDirectoryPicker !== 'function') return undefined;
    let cancelled = false;
    (async () => {
      const handle = await loadTranslationFolderHandle();
      if (cancelled || !handle) return;
      rememberedHandleRef.current = handle;
      const permission = await getFolderPermission(handle);
      if (cancelled) return;
      if (permission === 'granted') {
        setOpeningFolder(true);
        try {
          await attachFolderRef.current(handle, { silent: true, skipEmptyConfirm: true });
        } finally {
          if (!cancelled) setOpeningFolder(false);
        }
        return;
      }
      if (permission === 'denied') {
        rememberedHandleRef.current = null;
        setRememberedName('');
        await clearTranslationFolderHandle();
        return;
      }
      setRememberedName(handle.name);
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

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
          markOwnWrite();
          record = await createLanguageFile(folderRef.current, located);
          filesRef.current.set(located.relativePath, record);
          if (located.ns === 'common') Object.assign(resourcesRef.current.common, record.json);
          else resourcesRef.current[located.ns][located.fileName] = record.json;
        }
        setNestedValue(record.json, located.innerPath, incoming.value);
        setNestedValue(resourcesRef.current[located.ns], located.resourcePath, incoming.value);
        markOwnWrite();
        await writeLanguageFile(record);
        revisionRef.current += 1;
        publishBundleRef.current();
        refreshFileProgressRef.current(located.relativePath, record.json);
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

  const applyFolderProgress = (files) => {
    setFileProgress(catalogRef.current.map((doc) => ({
      relativePath: doc.relativePath,
      ...diffTranslationFile(doc.json, files.get(doc.relativePath)?.json),
    })));
  };

  reloadFromDiskRef.current = async () => {
    const root = folderRef.current;
    if (!root || Date.now() < ownWriteUntilRef.current) return;
    try {
      const loaded = await readLanguageFolder(root, filesRef.current);
      let changed = loaded.files.size !== filesRef.current.size;
      if (!changed) {
        loaded.files.forEach((record, path) => {
          const previous = filesRef.current.get(path);
          if (!previous || JSON.stringify(previous.json) !== JSON.stringify(record.json)) {
            changed = true;
          }
        });
      }
      if (!changed) return;
      filesRef.current = loaded.files;
      resourcesRef.current = loaded.resources;
      revisionRef.current += 1;
      applyFolderProgress(loaded.files);
      publishBundleRef.current();
      setNotepad((current) => {
        if (!current) return current;
        const next = loaded.files.get(current.relativePath);
        if (!next || JSON.stringify(next.json) === JSON.stringify(current.json)) return current;
        return { ...current, json: next.json, stamp: Date.now() };
      });
      toast.success(t('translations.helper.folderDiskReload'));
    } catch {
      // Ignore transient invalid JSON while an editor is saving.
    }
  };

  useEffect(() => {
    if (!folderLanguage || !folderRef.current) return undefined;
    return watchLanguageFolder({
      root: folderRef.current,
      getFiles: () => filesRef.current,
      isOwnWrite: () => Date.now() < ownWriteUntilRef.current,
      onExternalChange: () => {
        reloadFromDiskRef.current();
      },
    });
  }, [folderLanguage, folderEpoch]);

  const forgetRememberedFolder = async () => {
    rememberedHandleRef.current = null;
    setRememberedName('');
    await clearTranslationFolderHandle();
  };

  attachFolderRef.current = async (root, { silent = false, skipEmptyConfirm = false } = {}) => {
    try {
      await root.entries().next();
      if (!catalogRef.current.length) {
        const catalog = await loadEnglishTranslationCatalog();
        catalogRef.current = catalog;
        englishByPathRef.current = new Map(catalog.map((doc) => [doc.relativePath, doc.json]));
      }
      let loaded = await readLanguageFolder(root);
      let initialized = false;
      if (!loaded.fileCount && !skipEmptyConfirm) {
        const proceed = window.confirm(t('translations.helper.folderInitializeConfirm', {
          language: root.name,
        }));
        if (!proceed) return false;
        await initializeEmptyLanguageFolder(root);
        loaded = await readLanguageFolder(root);
        initialized = true;
      }
      folderRef.current = root;
      filesRef.current = loaded.files;
      resourcesRef.current = loaded.resources;
      languageRef.current = root.name;
      revisionRef.current += 1;
      rememberedHandleRef.current = root;
      setRememberedName('');
      setFolderLanguage(root.name);
      setSelectedFile('');
      setNotepad(null);
      applyFolderProgress(loaded.files);
      publishBundleRef.current();
      setFolderEpoch((current) => current + 1);
      if (!silent) {
        toast.success(initialized
          ? t('translations.helper.folderInitialized', { language: root.name })
          : t('translations.helper.folderReady', { language: root.name }));
      }
      return true;
    } catch (error) {
      if (error?.name === 'AbortError') return false;
      if (error?.name === 'NotFoundError') await forgetRememberedFolder();
      const detail = error instanceof Error && error.message.includes('/') ? error.message : '';
      toast.error(detail
        ? t('translations.helper.folderErrorFile', { file: detail })
        : t('translations.helper.folderError'));
      return false;
    }
  };

  const openFolder = async () => {
    if (typeof window.showDirectoryPicker !== 'function') {
      toast.error(t('translations.helper.folderUnsupported'));
      return;
    }
    setOpeningFolder(true);
    try {
      const root = await pickTranslationFolder(folderRef.current || rememberedHandleRef.current);
      const attached = await attachFolderRef.current(root);
      if (attached) await saveTranslationFolderHandle(root);
    } catch (error) {
      if (error?.name === 'AbortError') return;
      if (error?.name === 'NotSupportedError') {
        toast.error(t('translations.helper.folderUnsupported'));
        return;
      }
      toast.error(t('translations.helper.folderError'));
    } finally {
      setOpeningFolder(false);
    }
  };

  const reconnectFolder = async () => {
    const handle = rememberedHandleRef.current;
    if (!handle) return;
    setOpeningFolder(true);
    try {
      const permission = await requestFolderPermission(handle);
      if (permission !== 'granted') {
        toast.error(t('translations.helper.folderReconnectFailed'));
        return;
      }
      const attached = await attachFolderRef.current(handle, { skipEmptyConfirm: true });
      if (attached) await saveTranslationFolderHandle(handle);
    } finally {
      setOpeningFolder(false);
    }
  };

  const toggleFile = (relativePath) => {
    setSelectedFile((current) => (current === relativePath ? '' : relativePath));
  };

  const applyFileToResources = (relativePath, json) => {
    const parsed = parseTranslationRelativePath(relativePath);
    if (!parsed) return;
    if (parsed.ns === 'common') {
      resourcesRef.current.common = json;
      return;
    }
    resourcesRef.current[parsed.ns][parsed.fileName] = json;
  };

  const openNotepad = async (relativePath) => {
    const parsed = parseTranslationRelativePath(relativePath);
    if (!parsed || !folderRef.current) {
      toast.error(t('translations.helper.notepadError'));
      return;
    }
    try {
      if (!catalogRef.current.length) {
        const catalog = await loadEnglishTranslationCatalog();
        catalogRef.current = catalog;
        englishByPathRef.current = new Map(catalog.map((doc) => [doc.relativePath, doc.json]));
      }
      let record = filesRef.current.get(relativePath);
      if (!record) {
        markOwnWrite();
        record = await createLanguageFile(folderRef.current, parsed);
        filesRef.current.set(relativePath, record);
        applyFileToResources(relativePath, record.json);
      }
      setSelectedFile(relativePath);
      setNotepad({ relativePath, json: record.json });
    } catch {
      toast.error(t('translations.helper.notepadError'));
    }
  };

  const saveNotepad = async (json) => {
    if (!notepad) return;
    const record = filesRef.current.get(notepad.relativePath);
    if (!record || !json || typeof json !== 'object' || Array.isArray(json)) {
      toast.error(t('translations.helper.notepadError'));
      return;
    }
    setSavingNotepad(true);
    try {
      record.json = json;
      applyFileToResources(notepad.relativePath, json);
      markOwnWrite();
      await writeLanguageFile(record);
      revisionRef.current += 1;
      publishBundleRef.current();
      refreshFileProgressRef.current(notepad.relativePath, json);
      setNotepad((current) => (
        current && current.relativePath === notepad.relativePath
          ? { ...current, json }
          : current
      ));
      toast.success(t('translations.helper.notepadSaved', { file: notepad.relativePath }));
    } catch {
      toast.error(t('translations.helper.saveFailed', { key: notepad.relativePath }));
    } finally {
      setSavingNotepad(false);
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
          {!folderLanguage && rememberedName && (
            <p className="translation-helper__waiting">
              {t('translations.helper.folderRemembered', { language: rememberedName })}
            </p>
          )}
          {!folderLanguage && !rememberedName && (
            <p className="translation-helper__waiting">{t('translations.helper.folderWaiting')}</p>
          )}
          <div className="translation-helper__actions">
            {rememberedName && !folderLanguage && (
              <button
                type="button"
                className="btn-fill-primary btn-sm"
                onClick={reconnectFolder}
                disabled={openingFolder}
              >
                {t('translations.helper.reconnectFolder', { language: rememberedName })}
              </button>
            )}
            <button
              type="button"
              className={rememberedName && !folderLanguage
                ? 'btn-fill-secondary btn-sm'
                : 'btn-fill-primary btn-sm'}
              onClick={openFolder}
              disabled={openingFolder}
            >
              {folderLanguage || rememberedName
                ? t('translations.helper.changeFolder')
                : t('translations.helper.openFolder')}
            </button>
          </div>
        </section>

        {folderLanguage && (
          <section className="translation-helper__section">
            <h2>{t('translations.helper.progressTitle')}</h2>
            <p className="translation-helper__waiting">
              {t('translations.helper.progressOverall', {
                present: overall.present,
                total: overall.total,
                percent: overall.percent,
              })}
            </p>
            <div className="translation-helper__overall" aria-hidden>
              <span style={{ width: `${overall.percent}%` }} />
            </div>
            <ul className="translation-helper__files">
              {fileProgress.map((row) => {
                const open = selectedFile === row.relativePath;
                const missingPreview = open && selectedProgress?.missing?.length
                  ? previewTranslationKeyTree(selectedProgress.missing)
                  : null;
                return (
                  <li key={row.relativePath} className="translation-helper__file">
                    <div className="translation-helper__file-row">
                      <button
                        type="button"
                        className="translation-helper__file-main"
                        aria-expanded={open}
                        onClick={() => toggleFile(row.relativePath)}
                      >
                        <code className="translation-helper__path">{row.relativePath}</code>
                        <span className="translation-helper__bar" aria-hidden>
                          <span style={{ width: `${row.percent}%` }} />
                        </span>
                        <span className="translation-helper__percent">{row.percent}%</span>
                      </button>
                      <button
                        type="button"
                        className="btn-fill-secondary btn-sm"
                        onClick={() => openNotepad(row.relativePath)}
                      >
                        {t('translations.helper.openNotepad')}
                      </button>
                    </div>
                    {open && selectedProgress && (
                      <div className="translation-helper__missing">
                        <p className="translation-helper__missing-title">
                          {t('translations.helper.missingTitle', { file: row.relativePath })}
                        </p>
                        {selectedProgress.missing.length === 0 && (
                          <p className="translation-helper__waiting">
                            {t('translations.helper.missingEmpty')}
                          </p>
                        )}
                        {missingPreview && (
                          <div className="translation-helper__tree-box">
                            <pre className="translation-helper__tree">
                              {missingPreview.lines.join('\n')}
                            </pre>
                            {missingPreview.remainingKeys > 0 && (
                              <p className="translation-helper__tree-more">
                                {t('translations.helper.missingMore', {
                                  count: missingPreview.remainingKeys,
                                })}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {notepad && (
          <TranslationNotepad
            key={`${notepad.relativePath}:${notepad.stamp || 0}`}
            relativePath={notepad.relativePath}
            sourceJson={englishByPathRef.current.get(notepad.relativePath)}
            initialJson={notepad.json}
            saving={savingNotepad}
            onSave={saveNotepad}
            onClose={() => setNotepad(null)}
          />
        )}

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
