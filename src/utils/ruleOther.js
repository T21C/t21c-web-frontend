/** Reserved catalog slugs for the staff "Other" decline reason. */
export const BUILTIN_OTHER_SLUG = {
  pass: 'pass-other',
  level: 'level-other',
};

export function isBuiltinOtherSlug(slug) {
  return slug === BUILTIN_OTHER_SLUG.pass || slug === BUILTIN_OTHER_SLUG.level;
}

export function isBuiltinOtherRule(rule) {
  return isBuiltinOtherSlug(rule?.slug);
}

function otherPunishment(scope) {
  return scope === 'pass' ? { kind: 'decline_only', warningPoints: 0 } : null;
}

/** Keep one Other choice, last, even when the catalog omitted it. */
export function withBuiltinOther(groups, scope, title) {
  const slug = BUILTIN_OTHER_SLUG[scope];
  const list = Array.isArray(groups) ? groups : [];
  if (!slug) return list;
  const rest = [];
  let catalogRule = null;
  let summary = null;
  for (const group of list) {
    const rules = group?.rules || [];
    if (group?.slug === slug) {
      summary = group.summary || summary;
      catalogRule = rules.find((rule) => rule?.slug === slug) || catalogRule;
      continue;
    }
    const pulled = rules.find((rule) => rule?.slug === slug);
    if (pulled) catalogRule = catalogRule || pulled;
    const kept = rules.filter((rule) => rule?.slug !== slug);
    if (kept.length > 0) rest.push({ ...group, rules: kept });
    else if (!pulled) rest.push(group);
  }
  return [...rest, {
    id: slug,
    slug,
    role: scope === 'pass' ? 'offense' : 'prose',
    title: catalogRule?.title || title,
    summary,
    rules: [{
      id: slug,
      slug,
      title: catalogRule?.title || title,
      punishment: catalogRule?.punishment || otherPunishment(scope),
    }],
  }];
}

export function splitDeclineSelection(selectedIds, groups) {
  const selected = new Set(selectedIds || []);
  const rules = (groups || []).flatMap((group) => group.rules || []);
  const chosen = rules.filter((rule) => selected.has(rule.id));
  const listed = chosen.filter((rule) => !isBuiltinOtherRule(rule));
  return {
    other: chosen.some((rule) => isBuiltinOtherRule(rule)),
    ruleIds: listed
      .map((rule) => rule.id)
      .filter((id) => Number.isInteger(id) && id > 0),
    rules: listed,
    titles: chosen.map((rule) => rule.title).filter(Boolean),
  };
}

export function formatListedDeclineReason(titles, note) {
  const lines = (Array.isArray(titles) ? titles : [])
    .map((title) => (typeof title === 'string' ? title.trim() : ''))
    .filter(Boolean);
  const extra = typeof note === 'string' ? note.trim() : '';
  return [lines.join('\n'), extra].filter(Boolean).join('\n\n');
}
