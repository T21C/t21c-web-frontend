// tuf-search: #translationFileSearch #translationHelper
import { flattenTranslationLeaves, parseTranslationRelativePath } from './translationFiles';

const FIELD_ALIASES = {
  namespace: 'ns',
  english: 'en',
  content: 'text',
  percent: 'percent',
  status: 'status',
  target: 'tr',
  value: 'text',
  file: 'file',
  path: 'file',
  name: 'file',
  text: 'text',
  key: 'key',
  ns: 'ns',
  en: 'en',
  tr: 'tr',
};

const FIELD_PATTERN = new RegExp(
  `^(${Object.keys(FIELD_ALIASES).sort((a, b) => b.length - a.length).join('|')})([:=])([\\s\\S]+)$`,
  'i',
);

const STATUS_ALIAS = {
  missing: 'missing',
  incomplete: 'missing',
  complete: 'complete',
  done: 'complete',
  finished: 'complete',
  extra: 'extra',
  empty: 'empty',
};

const PERCENT_PATTERN = /^(<=|>=|<|>|=)?\s*(\d+)\s*%?$/;

const clipText = (value) => {
  const clean = String(value || '').replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  if (clean.length <= 120) return { text: clean, title: '' };
  const title = clean.length <= 500 ? clean : `${clean.slice(0, 500)}…`;
  return { text: `${clean.slice(0, 117)}…`, title };
};

const indexLeaves = (json) => {
  const keys = [];
  const values = [];
  flattenTranslationLeaves(json).forEach((leaf) => {
    const value = leaf.value == null ? '' : String(leaf.value);
    keys.push({ path: leaf.path, lower: leaf.path.toLowerCase() });
    values.push({ path: leaf.path, value, lower: value.toLowerCase() });
  });
  return { keys, values };
};

const splitOutsideQuotes = (input, separator) => {
  const parts = [];
  let current = '';
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (char === '"') {
      quoted = !quoted;
      current += char;
      continue;
    }
    if (!quoted && char === separator) {
      parts.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  parts.push(current);
  return parts;
};

const unwrapQuotes = (value) => {
  const trimmed = String(value || '').trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
};

const parseTerm = (raw) => {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  const isNot = trimmed.startsWith('\\!');
  const body = (isNot ? trimmed.slice(2) : trimmed).trim();
  if (!body) return null;
  if (body.length >= 2 && body.startsWith('"') && body.endsWith('"')) {
    const value = unwrapQuotes(body);
    if (!value) return null;
    return { field: 'any', value, exact: false, isNot };
  }
  const match = body.match(FIELD_PATTERN);
  if (match) {
    const field = FIELD_ALIASES[match[1].toLowerCase()];
    const value = unwrapQuotes(match[3]);
    if (field && value) {
      return { field, value, exact: match[2] === '=', isNot };
    }
  }
  return { field: 'any', value: body, exact: false, isNot };
};

export const parseTranslationFileQuery = (query) => {
  const trimmed = String(query || '').trim();
  if (!trimmed) return [];
  return splitOutsideQuotes(trimmed, '|')
    .map((group) => ({
      terms: splitOutsideQuotes(group, ',')
        .map((part) => parseTerm(part))
        .filter(Boolean),
    }))
    .filter((group) => group.terms.length > 0);
};

export const buildTranslationFileSearchDoc = (row, englishJson, targetJson, size = 0) => {
  const parsed = parseTranslationRelativePath(row?.relativePath);
  const fileName = parsed?.fileName || '';
  return {
    row,
    relativePath: row?.relativePath || '',
    ns: parsed?.ns || '',
    fileNameLower: fileName.toLowerCase(),
    pathLower: String(row?.relativePath || '').toLowerCase(),
    percent: row?.percent || 0,
    present: row?.present || 0,
    total: row?.total || 0,
    missingCount: row?.missing?.length || 0,
    extraCount: row?.extra?.length || 0,
    size: Number.isFinite(size) && size > 0 ? size : 0,
    english: indexLeaves(englishJson),
    target: indexLeaves(targetJson),
  };
};

const allKeys = (doc) => [...doc.english.keys, ...doc.target.keys];

const findKey = (keys, needle, exact) => {
  const normalized = needle.toLowerCase();
  return keys.find((item) => (
    exact ? item.lower === normalized : item.lower.includes(normalized)
  )) || null;
};

const findValue = (values, needle, exact) => {
  const normalized = needle.toLowerCase();
  return values.find((item) => (
    exact ? item.lower.trim() === normalized : item.lower.includes(normalized)
  )) || null;
};

const matchFile = (doc, needle, exact) => {
  const normalized = needle.toLowerCase();
  if (!normalized) return false;
  if (!exact) return doc.pathLower.includes(normalized);
  return doc.pathLower === normalized
    || doc.fileNameLower === normalized
    || `${doc.fileNameLower}.json` === normalized
    || `${doc.ns}/${doc.fileNameLower}` === normalized;
};

const matchNs = (doc, needle, exact) => {
  const normalized = needle.toLowerCase();
  const ns = doc.ns.toLowerCase();
  return exact ? ns === normalized : ns.includes(normalized);
};

const statusesOf = (doc) => {
  const names = [];
  if (doc.missingCount > 0) names.push('missing');
  else names.push('complete');
  if (doc.extraCount > 0) names.push('extra');
  if (doc.present === 0) names.push('empty');
  return names;
};

const matchStatus = (doc, needle, exact) => {
  const normalized = needle.toLowerCase();
  const names = statusesOf(doc);
  const alias = STATUS_ALIAS[normalized];
  if (exact || alias) return names.includes(alias || normalized);
  return names.some((name) => name.includes(normalized));
};

const matchPercent = (percent, needle) => {
  const match = String(needle || '').trim().match(PERCENT_PATTERN);
  if (!match) return false;
  const op = match[1] || '=';
  const target = Number(match[2]);
  if (op === '<') return percent < target;
  if (op === '>') return percent > target;
  if (op === '<=') return percent <= target;
  if (op === '>=') return percent >= target;
  return percent === target;
};

const matchPositive = (doc, term) => {
  if (term.field === 'file') return matchFile(doc, term.value, term.exact);
  if (term.field === 'ns') return matchNs(doc, term.value, term.exact);
  if (term.field === 'key') return Boolean(findKey(allKeys(doc), term.value, term.exact));
  if (term.field === 'text') {
    return Boolean(findValue(doc.target.values, term.value, term.exact)
      || findValue(doc.english.values, term.value, term.exact));
  }
  if (term.field === 'en') return Boolean(findValue(doc.english.values, term.value, term.exact));
  if (term.field === 'tr') return Boolean(findValue(doc.target.values, term.value, term.exact));
  if (term.field === 'status') return matchStatus(doc, term.value, term.exact);
  if (term.field === 'percent') return matchPercent(doc.percent, term.value);
  return matchFile(doc, term.value, term.exact)
    || Boolean(findKey(allKeys(doc), term.value, term.exact))
    || Boolean(findValue(doc.target.values, term.value, term.exact))
    || Boolean(findValue(doc.english.values, term.value, term.exact));
};

const termMatches = (doc, term) => {
  if (!term.value) return true;
  const matched = matchPositive(doc, term);
  return term.isNot ? !matched : matched;
};

const valueHint = (source, leaf) => {
  const clipped = clipText(leaf.value);
  return {
    source,
    path: leaf.path,
    value: clipped?.text || '',
    title: clipped?.title || '',
  };
};

const keyHint = (doc, path) => {
  const target = doc.target.values.find((item) => item.path === path && item.value.trim());
  if (target) return valueHint('tr', target);
  const english = doc.english.values.find((item) => item.path === path && item.value.trim());
  if (english) return valueHint('en', english);
  return { source: 'key', path, value: '', title: '' };
};

const hintForTerm = (doc, term) => {
  if (term.field === 'en') {
    const leaf = findValue(doc.english.values, term.value, term.exact);
    return leaf ? valueHint('en', leaf) : null;
  }
  if (term.field === 'tr') {
    const leaf = findValue(doc.target.values, term.value, term.exact);
    return leaf ? valueHint('tr', leaf) : null;
  }
  if (term.field === 'text' || term.field === 'any') {
    const target = findValue(doc.target.values, term.value, term.exact);
    if (target) return valueHint('tr', target);
    const english = findValue(doc.english.values, term.value, term.exact);
    if (english) return valueHint('en', english);
    if (term.field === 'text') return null;
  }
  if (term.field === 'key' || term.field === 'any') {
    const key = findKey(allKeys(doc), term.value, term.exact);
    if (key) return keyHint(doc, key.path);
  }
  return null;
};

const hintForGroup = (doc, group) => {
  for (let index = 0; index < group.terms.length; index += 1) {
    const term = group.terms[index];
    if (term.isNot || !term.value) continue;
    const hint = hintForTerm(doc, term);
    if (hint) return hint;
  }
  return null;
};

const passMode = (mode, active) => {
  if (mode === 'only') return active;
  if (mode === 'hide') return !active;
  return true;
};

export const filterTranslationFiles = (docs, {
  query = '',
  namespace = 'all',
  missing = 'show',
  extra = 'show',
} = {}) => {
  const groups = parseTranslationFileQuery(query);
  const shown = [];
  docs.forEach((doc) => {
    if (namespace && namespace !== 'all' && doc.ns !== namespace) return;
    if (!passMode(missing, doc.missingCount > 0)) return;
    if (!passMode(extra, doc.extraCount > 0)) return;
    if (!groups.length) {
      shown.push({ row: doc.row, match: null, size: doc.size });
      return;
    }
    const group = groups.find((candidate) => candidate.terms.every((term) => termMatches(doc, term)));
    if (!group) return;
    shown.push({ row: doc.row, match: hintForGroup(doc, group), size: doc.size });
  });
  return shown;
};

const comparePaths = (left, right) => String(left?.row?.relativePath || '').localeCompare(
  String(right?.row?.relativePath || ''),
  undefined,
  { numeric: true, sensitivity: 'base' },
);

const completeness = (entry) => {
  const total = entry?.row?.total || 0;
  if (total <= 0) return 1;
  return (entry.row.present || 0) / total;
};

export const sortTranslationFiles = (entries, { field = 'name', direction = 'asc' } = {}) => {
  const factor = direction === 'desc' ? -1 : 1;
  return [...entries].sort((left, right) => {
    let cmp = 0;
    if (field === 'percent') cmp = completeness(left) - completeness(right);
    else if (field === 'size') cmp = (left.size || 0) - (right.size || 0);
    else cmp = comparePaths(left, right);
    if (cmp === 0) return comparePaths(left, right);
    return cmp * factor;
  });
};
