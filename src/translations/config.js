import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { loadTranslations } from './utils/loadTranslations';
import { translationKeyMarkProcessor } from './translationKeyMark';

import { persistAppLanguage, persistBrowserLanguage, readBootLanguage } from '@/utils/clientPreferences';

const DEFAULT_LANGUAGE = 'en';
const NAMESPACES = ['common', 'pages', 'components'];

export const normalizeLanguage = (lang) => lang === 'us' ? DEFAULT_LANGUAGE : (lang || DEFAULT_LANGUAGE);

export const ensureLanguageLoaded = async (lang) => {
  const normalizedLanguage = normalizeLanguage(lang);

  try {
    const currentBundle = i18next.getResourceBundle(normalizedLanguage);
    const needsToLoad = Object.keys(currentBundle || {}).length === 0;
    if (!needsToLoad) {
      return normalizedLanguage;
    }

    const translationsByNamespace = await loadTranslations(normalizedLanguage);
    Object.keys(translationsByNamespace).forEach(namespace => {
      i18next.addResourceBundle(
        normalizedLanguage,
        namespace,
        translationsByNamespace[namespace] || {},
        true,
        true
      );
    });
  } catch (error) {
    console.error(`Error loading translations for ${normalizedLanguage}:`, error);

    if (normalizedLanguage !== DEFAULT_LANGUAGE) {
      await ensureLanguageLoaded(DEFAULT_LANGUAGE);
      return DEFAULT_LANGUAGE;
    }
  }

  return normalizedLanguage;
};

let languageRequestId = 0;
let languageChangeQueue = Promise.resolve();

/**
 * `persist: true` saves the account preference and this browser.
 * `persist: 'browser'` saves only the manual pick in localStorage.
 * `persist: false` changes the live language and writes neither.
 * A newer call wins if an older load is still in flight.
 */
export const changeAppLanguage = (lang, { persist = true } = {}) => {
  const requestId = ++languageRequestId;
  const requested = normalizeLanguage(lang);
  if (persist === true || persist === 'browser') {
    persistBrowserLanguage(requested);
  }

  const task = languageChangeQueue.then(async () => {
    if (requestId !== languageRequestId) {
      return normalizeLanguage(i18next.resolvedLanguage || i18next.language);
    }

    const normalizedLanguage = await ensureLanguageLoaded(requested);
    
    if (requestId !== languageRequestId) {
      return normalizeLanguage(i18next.resolvedLanguage || i18next.language);
    }

    await i18next.changeLanguage(normalizedLanguage);
    if (requestId !== languageRequestId) return normalizedLanguage;

    if (persist === true || persist === 'browser') {
      persistBrowserLanguage(normalizedLanguage);
    }
    if (persist === true) {
      persistAppLanguage(normalizedLanguage);
    }

    return normalizedLanguage;
  });

  languageChangeQueue = task.then(() => undefined, () => undefined);
  return task;
};

const initializeTranslations = async () => {
  const currentLang = normalizeLanguage(readBootLanguage());

  await i18next
    .use(translationKeyMarkProcessor)
    .use(initReactI18next)
    .init({
      lng: currentLang,
      fallbackLng: DEFAULT_LANGUAGE,
      postProcess: ['translationKeyMark'],
      postProcessPassResolved: true,
      interpolation: {
        escapeValue: false,
        nestingSeparator: '$',
        formatSeparator: ',',
        format: function(value, format) {
          if (format === 'uppercase') return value.toUpperCase();
          if (format === 'lowercase') return value.toLowerCase();
          return value;
        },
      },
      ns: NAMESPACES,
      defaultNS: 'common',
      resources: {},
    });

  await ensureLanguageLoaded(DEFAULT_LANGUAGE);

  if (currentLang !== DEFAULT_LANGUAGE) {
    await ensureLanguageLoaded(currentLang);
  }

  if (languageRequestId !== 0) return;
  await i18next.changeLanguage(currentLang);
};

initializeTranslations().catch(console.error);

export default i18next;