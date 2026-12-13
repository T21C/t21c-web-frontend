// tuf-search: #translationHelper #notepadDiff

import { isFilledTranslation, isTranslationBranch as isBranch } from './translationFiles';

export { isFilledTranslation };

const cloneJson = (value) => JSON.parse(JSON.stringify(value && typeof value === 'object' ? value : {}));

export const formatTranslationJson = (json) => `${JSON.stringify(json ?? {}, null, 2)}\n`;

export const parseTranslationJson = (text) => {
  try {
    const json = JSON.parse(text);
    if (!json || typeof json !== 'object' || Array.isArray(json)) {
      return { ok: false, error: 'Root value must be a JSON object', json: null };
    }
    return { ok: true, error: null, json };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Invalid JSON',
      json: null,
    };
  }
};

export const reorganizeToSource = (source, target) => {
  const src = isBranch(source) ? source : {};
  const tgt = isBranch(target) ? target : {};
  const walk = (srcNode, tgtNode) => {
    if (!isBranch(srcNode)) {
      if (tgtNode == null || typeof tgtNode === 'object') return '';
      return String(tgtNode);
    }
    const out = {};
    Object.keys(srcNode).forEach((key) => {
      const nextTarget = isBranch(tgtNode) ? tgtNode[key] : undefined;
      out[key] = walk(srcNode[key], nextTarget);
    });
    return out;
  };
  return walk(src, tgt);
};

export const tokenizeJsonLine = (text) => {
  if (!text) return [];
  const tokens = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '"') {
      let j = i + 1;
      let escaped = false;
      for (; j < text.length; j += 1) {
        if (escaped) {
          escaped = false;
          continue;
        }
        if (text[j] === '\\') {
          escaped = true;
          continue;
        }
        if (text[j] === '"') {
          j += 1;
          break;
        }
      }
      const raw = text.slice(i, j);
      let k = j;
      while (k < text.length && /\s/.test(text[k])) k += 1;
      tokens.push({ type: text[k] === ':' ? 'key' : 'string', text: raw });
      i = j;
      continue;
    }
    if ('{}[],:'.includes(ch)) {
      tokens.push({ type: 'punct', text: ch });
      i += 1;
      continue;
    }
    if (/\s/.test(ch)) {
      let j = i + 1;
      while (j < text.length && /\s/.test(text[j])) j += 1;
      tokens.push({ type: 'space', text: text.slice(i, j) });
      i = j;
      continue;
    }
    let j = i + 1;
    while (j < text.length && !/[\s"{}[\],:]/.test(text[j])) j += 1;
    tokens.push({ type: 'other', text: text.slice(i, j) });
    i = j;
  }
  return tokens;
};

const pad = (indent) => '  '.repeat(indent);

/** 1-based column of the first character inside a JSON string value. */
const jsonValueColumn = (indentText, keyJson) => indentText.length + keyJson.length + 4;

const hasOwn = (obj, key) => Boolean(obj) && Object.prototype.hasOwnProperty.call(obj, key);

const leafStatus = (srcVal, tgtObj, key, tgtVal) => {
  if (!isFilledTranslation(srcVal)) return 'ok';
  if (!hasOwn(tgtObj, key) || isBranch(tgtVal)) return 'missing';
  return isFilledTranslation(tgtVal) ? 'ok' : 'empty';
};

const walkObject = (rows, srcObj, tgtObj, indent, pathParts) => {
  const srcKeys = srcObj ? Object.keys(srcObj) : [];
  const tgtKeys = tgtObj ? Object.keys(tgtObj) : [];
  const extras = tgtKeys.filter((key) => !srcKeys.includes(key));
  const items = [
    ...srcKeys.map((key) => ({ key, extra: false })),
    ...extras.map((key) => ({ key, extra: true })),
  ];

  items.forEach((item, index) => {
    const last = index === items.length - 1;
    const comma = last ? '' : ',';
    const keyJson = JSON.stringify(item.key);
    const path = [...pathParts, item.key].join('.');
    const srcVal = srcObj?.[item.key];
    const tgtVal = tgtObj?.[item.key];
    const indentText = pad(indent);

    if (item.extra) {
      if (isBranch(tgtVal)) {
        rows.push({
          id: path,
          kind: 'syntax',
          status: 'extra',
          path,
          sourceGutter: ' ',
          targetGutter: '+',
          sourceText: '',
          targetLead: `${indentText}${keyJson}: {`,
          targetValue: null,
          targetTrail: '',
        });
        walkObject(rows, null, tgtVal, indent + 1, [...pathParts, item.key]);
        rows.push({
          id: `${path}.}`,
          kind: 'syntax',
          status: 'extra',
          path,
          sourceGutter: ' ',
          targetGutter: '+',
          sourceText: '',
          targetLead: `${indentText}}${comma}`,
          targetValue: null,
          targetTrail: '',
        });
        return;
      }
      rows.push({
        id: path,
        kind: 'leaf',
        status: 'extra',
        path,
        sourceGutter: ' ',
        targetGutter: '+',
        sourceText: '',
        sourceValue: '',
        valueColumn: jsonValueColumn(indentText, keyJson),
        targetLead: `${indentText}${keyJson}: `,
        targetValue: tgtVal == null ? '' : String(tgtVal),
        targetTrail: comma,
      });
      return;
    }

    if (isBranch(srcVal)) {
      rows.push({
        id: path,
        kind: 'syntax',
        status: 'ok',
        path,
        sourceGutter: ' ',
        targetGutter: ' ',
        sourceText: `${indentText}${keyJson}: {`,
        targetLead: `${indentText}${keyJson}: {`,
        targetValue: null,
        targetTrail: '',
      });
      walkObject(rows, srcVal, isBranch(tgtVal) ? tgtVal : {}, indent + 1, [...pathParts, item.key]);
      rows.push({
        id: `${path}.}`,
        kind: 'syntax',
        status: 'ok',
        path,
        sourceGutter: ' ',
        targetGutter: ' ',
        sourceText: `${indentText}}${comma}`,
        targetLead: `${indentText}}${comma}`,
        targetValue: null,
        targetTrail: '',
      });
      return;
    }

    const status = leafStatus(srcVal, tgtObj, item.key, tgtVal);
    rows.push({
      id: path,
      kind: 'leaf',
      status,
      path,
      sourceGutter: status === 'ok' ? ' ' : '-',
      targetGutter: status === 'ok' ? ' ' : '-',
      sourceText: `${indentText}${keyJson}: ${JSON.stringify(srcVal == null ? '' : String(srcVal))}${comma}`,
      sourceValue: srcVal == null || typeof srcVal === 'object' ? '' : String(srcVal),
      valueColumn: jsonValueColumn(indentText, keyJson),
      targetLead: `${indentText}${keyJson}: `,
      targetValue: isBranch(tgtVal) || !hasOwn(tgtObj, item.key) ? '' : String(tgtVal),
      targetTrail: comma,
    });
  });
};

export const buildTranslationDiffRows = (source, target) => {
  const rows = [];
  const src = isBranch(source) ? source : {};
  const tgt = isBranch(target) ? target : {};
  rows.push({
    id: '$root',
    kind: 'syntax',
    status: 'ok',
    path: '',
    sourceGutter: ' ',
    targetGutter: ' ',
    sourceText: '{',
    targetLead: '{',
    targetValue: null,
    targetTrail: '',
  });
  walkObject(rows, src, tgt, 1, []);
  rows.push({
    id: '$root.close',
    kind: 'syntax',
    status: 'ok',
    path: '',
    sourceGutter: ' ',
    targetGutter: ' ',
    sourceText: '}',
    targetLead: '}',
    targetValue: null,
    targetTrail: '',
  });
  return rows;
};

export const cloneTranslationJson = cloneJson;
