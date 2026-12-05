// tuf-search: #translationHelper #highlightState

export const TRANSLATION_PREVIEW_LANGUAGE = 'preview';

const listeners = new Set();
let snapshot = { enabled: false, preview: false, language: null, interceptClicks: false };

const notify = () => {
  listeners.forEach((listener) => listener());
};

export const getTranslationHighlight = () => snapshot;

export const setTranslationHighlight = (next) => {
  const language = next.language || null;
  const enabled = !!next.enabled;
  const interceptClicks = enabled && snapshot.interceptClicks;
  if (
    snapshot.enabled === enabled
    && snapshot.preview === !!next.preview
    && snapshot.language === language
    && snapshot.interceptClicks === interceptClicks
  ) {
    return;
  }
  snapshot = { enabled, preview: !!next.preview, language, interceptClicks };
  notify();
};

export const setTranslationClickIntercept = (interceptClicks) => {
  const next = !!interceptClicks && snapshot.enabled;
  if (snapshot.interceptClicks === next) return;
  snapshot = { ...snapshot, interceptClicks: next };
  notify();
};

export const subscribeTranslationHighlight = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
