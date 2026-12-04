// tuf-search: #translatorViewAll #translationHelper

const listeners = new Set();
let on = false;

export const isTranslatorViewAll = () => on;

export const setTranslatorViewAll = (next) => {
  const value = !!next;
  if (on === value) return;
  on = value;
  listeners.forEach((listener) => listener());
};

export const subscribeTranslatorViewAll = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
