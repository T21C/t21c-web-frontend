// tuf-search: #translationHelper #previewBundle
import i18next from '@/translations/config';
import {
  getTranslationHighlight,
  setTranslationHighlight,
  TRANSLATION_PREVIEW_LANGUAGE,
} from '@/utils/translationHelper/highlightState';

const NAMESPACES = ['common', 'pages', 'components'];
const saveListeners = new Set();
let previousLanguage = null;
let revision = 0;

const refreshTranslations = () => {
  if (i18next.isInitialized) i18next.emit('languageChanged', i18next.language);
};

export const enableTranslationHighlight = () => {
  const current = getTranslationHighlight();
  if (current.enabled) return;
  setTranslationHighlight({ enabled: true, preview: false, language: current.language });
  refreshTranslations();
};

export const disableTranslationHighlight = () => {
  setTranslationHighlight({ enabled: false, preview: false, language: null });
  clearTranslationPreview();
};

export const applyTranslationPreview = (bundle) => {
  if (!i18next.isInitialized) return;
  if (!bundle || typeof bundle.revision !== 'number' || typeof bundle.language !== 'string') return;
  if (bundle.revision < revision) return;
  if (bundle.revision === revision && i18next.language === TRANSLATION_PREVIEW_LANGUAGE) return;

  revision = bundle.revision;
  if (!previousLanguage || previousLanguage === TRANSLATION_PREVIEW_LANGUAGE) {
    previousLanguage = i18next.language === TRANSLATION_PREVIEW_LANGUAGE ? 'en' : i18next.language;
  }

  NAMESPACES.forEach((ns) => {
    const resources = bundle.resources?.[ns];
    i18next.removeResourceBundle(TRANSLATION_PREVIEW_LANGUAGE, ns);
    i18next.addResourceBundle(
      TRANSLATION_PREVIEW_LANGUAGE,
      ns,
      resources && typeof resources === 'object' && !Array.isArray(resources) ? resources : {},
      true,
      true,
    );
  });

  setTranslationHighlight({ enabled: true, preview: true, language: bundle.language });
  if (i18next.language !== TRANSLATION_PREVIEW_LANGUAGE) {
    i18next.changeLanguage(TRANSLATION_PREVIEW_LANGUAGE).catch(() => {});
  } else {
    refreshTranslations();
  }
};

export const clearTranslationPreview = () => {
  const restore = previousLanguage;
  previousLanguage = null;
  revision = 0;
  if (!i18next.isInitialized) return;
  NAMESPACES.forEach((ns) => i18next.removeResourceBundle(TRANSLATION_PREVIEW_LANGUAGE, ns));
  if (restore && i18next.language === TRANSLATION_PREVIEW_LANGUAGE) {
    i18next.changeLanguage(restore).catch(() => {});
  }
};

export const subscribeTranslationSaved = (listener) => {
  saveListeners.add(listener);
  return () => saveListeners.delete(listener);
};

export const notifyTranslationSaved = (message) => {
  saveListeners.forEach((listener) => listener(message));
};
