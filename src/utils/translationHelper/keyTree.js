// tuf-search: #translationHelper #keyTree

const BRANCH_MID = '├───';
const BRANCH_END = '└───';
const PIPE = '│   ';
const EMPTY = '    ';

const sanitizeTreeValue = (value) => String(value).replace(/\s+/g, ' ').trim();

const buildKeyTree = (entries, separator) => {
  const root = { children: new Map() };
  (Array.isArray(entries) ? entries : []).forEach((entry) => {
    const path = typeof entry === 'string' ? entry : entry?.path;
    if (!path) return;
    const value = typeof entry === 'string' ? undefined : entry?.value;
    const parts = String(path).split(separator).filter(Boolean);
    if (parts.length === 0) return;
    let node = root;
    parts.forEach((part, index) => {
      if (!node.children.has(part)) {
        node.children.set(part, { children: new Map() });
      }
      node = node.children.get(part);
      if (index === parts.length - 1 && value != null) {
        node.value = value;
      }
    });
  });
  return root;
};

const printKeyTree = (root, { includeValues = true, limit } = {}) => {
  const lines = [];
  let shownLeaves = 0;
  const walk = (node, prefix) => {
    const children = [...node.children.entries()];
    for (let index = 0; index < children.length; index += 1) {
      if (limit && lines.length >= limit) return;
      const [name, child] = children[index];
      const last = index === children.length - 1;
      const branch = last ? BRANCH_END : BRANCH_MID;
      const valueText = includeValues && child.value != null ? sanitizeTreeValue(child.value) : '';
      const label = valueText ? `${name} : ${valueText}` : name;
      lines.push(`${prefix}${branch}${label}`);
      if (child.children.size === 0) shownLeaves += 1;
      walk(child, prefix + (last ? EMPTY : PIPE));
    }
  };
  walk(root, '');
  return { lines, shownLeaves };
};

export const formatTranslationKeyTree = (entries, options = {}) => {
  const includeValues = options.includeValues !== false;
  const separator = options.separator || '.';
  return printKeyTree(buildKeyTree(entries, separator), { includeValues }).lines;
};

export const previewTranslationKeyTree = (entries, limit = 10) => {
  const list = Array.isArray(entries) ? entries : [];
  const { lines, shownLeaves } = printKeyTree(buildKeyTree(list, '.'), {
    includeValues: true,
    limit,
  });
  return {
    lines,
    remainingKeys: Math.max(0, list.length - shownLeaves),
  };
};
