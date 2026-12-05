// tuf-search: #translationKeyMark #translationHelper
import { encodeTranslationMark } from '@/utils/translationHelper/keyMark';
import {
  getTranslationHighlight,
  TRANSLATION_PREVIEW_LANGUAGE,
} from '@/utils/translationHelper/highlightState';

const keyFromOptions = (key, options) => {
  const resolved = options?.i18nResolved;
  const keyPath = resolved?.exactUsedKey
    || resolved?.usedKey
    || (typeof key === 'string' ? key : null)
    || (Array.isArray(key) ? key[0] : null);
  if (typeof keyPath !== 'string' || !keyPath) return null;
  if (keyPath.includes(':')) return keyPath;
  const namespace = resolved?.usedNS || (Array.isArray(options?.ns) ? options.ns[0] : options?.ns);
  if (typeof namespace !== 'string' || !namespace) return null;
  return `${namespace}:${keyPath}`;
};

export const translationKeyMarkProcessor = {
  type: 'postProcessor',
  name: 'translationKeyMark',
  process(value, key, options, translator) {
    const highlight = getTranslationHighlight();
    if (!highlight.enabled || typeof value !== 'string' || value.includes('\u2063')) return value;
    const fullKey = keyFromOptions(key, options);
    if (!fullKey) return value;
    const splitAt = fullKey.indexOf(':');
    const namespace = fullKey.slice(0, splitAt);
    const keyPath = fullKey.slice(splitAt + 1);
    const resource = highlight.preview && typeof translator?.getResource === 'function'
      ? translator.getResource(TRANSLATION_PREVIEW_LANGUAGE, namespace, keyPath)
      : undefined;
    const missing = highlight.preview && typeof resource !== 'string';
    return value + encodeTranslationMark(fullKey, missing);
  },
};
