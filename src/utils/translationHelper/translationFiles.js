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

export const parseTranslationRelativePath = (relativePath) => {
  const match = String(relativePath || '').match(/^(common|pages|components)\/([A-Za-z0-9_-]+)\.json$/);
  if (!match) return null;
  return {
    ns: match[1],
    fileName: match[2],
    relativePath: `${match[1]}/${match[2]}.json`,
  };
};

export const isTranslationBranch = (value) => Boolean(value) && typeof value === 'object';

export const flattenTranslationLeaves = (obj, prefix = '') => {
  if (!isTranslationBranch(obj)) return [];
  const leaves = [];
  Object.keys(obj).forEach((key) => {
    const path = prefix ? `${prefix}.${key}` : key;
    const value = obj[key];
    if (isTranslationBranch(value)) {
      leaves.push(...flattenTranslationLeaves(value, path));
      return;
    }
    leaves.push({ path, value: value == null ? '' : String(value) });
  });
  return leaves;
};

export const isFilledTranslation = (value) => {
  if (value == null || typeof value === 'object') return false;
  return String(value).trim() !== '';
};

export const diffTranslationFile = (englishJson, targetJson) => {
  const englishLeaves = flattenTranslationLeaves(englishJson);
  const targetLeaves = flattenTranslationLeaves(targetJson);
  const required = englishLeaves.filter((leaf) => isFilledTranslation(leaf.value));
  const filledPaths = new Set(
    targetLeaves.filter((leaf) => isFilledTranslation(leaf.value)).map((leaf) => leaf.path),
  );
  const englishPaths = new Set(englishLeaves.map((leaf) => leaf.path));
  const missing = required.filter((leaf) => !filledPaths.has(leaf.path));
  const extra = targetLeaves.filter((leaf) => !englishPaths.has(leaf.path));
  const total = required.length;
  const present = total - missing.length;
  const percent = total === 0 ? 100 : present >= total ? 100 : Math.floor((present / total) * 100);
  return { total, present, percent, missing, extra };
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
