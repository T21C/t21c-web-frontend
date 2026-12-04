// tuf-search: #translationHelper #translationFiles

const NAMESPACES = new Set(['common', 'pages', 'components']);
const FILE_NAME = /^[A-Za-z0-9_-]+$/;

export const locateTranslationKey = (fullKey) => {
  if (typeof fullKey !== 'string' || fullKey.length > 500) return null;
  const splitAt = fullKey.indexOf(':');
  if (splitAt <= 0) return null;
  const ns = fullKey.slice(0, splitAt);
  const keyPath = fullKey.slice(splitAt + 1);
  if (!NAMESPACES.has(ns) || !keyPath || keyPath.includes('..') || keyPath.startsWith('.')) return null;

  if (ns === 'common') {
    return {
      ns,
      relativePath: 'common/main.json',
      fileName: 'main',
      innerPath: keyPath,
      resourcePath: keyPath,
    };
  }

  const dot = keyPath.indexOf('.');
  if (dot <= 0) return null;
  const fileName = keyPath.slice(0, dot);
  const innerPath = keyPath.slice(dot + 1);
  if (!FILE_NAME.test(fileName) || !innerPath) return null;
  return {
    ns,
    relativePath: `${ns}/${fileName}.json`,
    fileName,
    innerPath,
    resourcePath: keyPath,
  };
};

export const setNestedValue = (root, path, value) => {
  const parts = path.split('.');
  let cursor = root;
  parts.forEach((part, index) => {
    const last = index === parts.length - 1;
    if (last) {
      if (Array.isArray(cursor) && /^\d+$/.test(part)) cursor[Number(part)] = value;
      else cursor[part] = value;
      return;
    }
    const current = cursor[part];
    if (Array.isArray(current)) {
      cursor = current;
      return;
    }
    if (!current || typeof current !== 'object') {
      cursor[part] = /^\d+$/.test(parts[index + 1]) ? [] : {};
    }
    cursor = cursor[part];
  });
  return root;
};
