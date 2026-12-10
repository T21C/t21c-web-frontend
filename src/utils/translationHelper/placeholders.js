// tuf-search: #translationHelper #placeholders

const PLACEHOLDER = /\{\{\s*([^{}]+?)\s*\}\}/g;

const placeholderName = (raw) => String(raw || '').split(',')[0].trim();

export const listPlaceholders = (text) => {
  const found = [];
  const seen = new Set();
  for (const match of String(text || '').matchAll(PLACEHOLDER)) {
    const raw = match[1].trim();
    const name = placeholderName(raw);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    found.push({ name, token: `{{${raw}}}` });
  }
  return found;
};

export const placeholderGap = (sourceText, targetText) => {
  const source = listPlaceholders(sourceText);
  const target = listPlaceholders(targetText);
  const targetNames = new Set(target.map((item) => item.name));
  const sourceNames = new Set(source.map((item) => item.name));
  const missing = source.filter((item) => !targetNames.has(item.name));
  const extra = target.filter((item) => !sourceNames.has(item.name));
  return {
    source,
    missing,
    extra,
    ok: missing.length === 0 && extra.length === 0,
  };
};
