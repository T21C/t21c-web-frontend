// tuf-search: #curationReferenceData #ReferencesPopup #referencesPopup #curation

export const CURATION_TAB_IDS = ['charting', 'vfx'];

export const CURATION_GROUP_TYPE_ORDER = [
  'Balancing issues',
  'Basic patterns / Play method',
  'Planetary',
  'Galactic',
  'Universal',
];

export const CURATION_GUIDELINES = {
  C0: {
    intro: 'The following are general guidelines for determining if a chart is C0:',
    bullets: [
      'Unbalanced charting / Diffspikes',
      'Extremely basic / Repetitive patterns',
      'Overly simple play methods',
      'Charting quality imbalance',
    ],
    examplesIntro: 'Some examples:',
  },
  V0: {
    paragraphs: [
      'Blank charts with no filters or decoration are V0.',
      'Decoration or filters that do not complement the chart or improve its presentation are V0.',
      'If the VFX causes significant eye strain, the chart can still be V0, regardless of how good or complex the VFX is.',
      'A background.png or video.mp4 by itself does not qualify for V1. The visuals should have some interaction with the chart rather than feeling disconnected from it.',
      'Try to avoid purely static scenes that do not contribute to the chart.',
    ],
  },
  V1: {
    paragraphs: [
      "V1 is about improving the player's experience through visual additions.",
      'The VFX does not need to be complex. Even simple filters or decorations can qualify if they meaningfully improve the chart.',
      'VFX should ideally interact with the chart tiles, gameplay, or music to create a more cohesive experience.',
      'The main difference between V0 and V1 is the quality and value the visual additions provide to the player, not how many effects are used.',
    ],
  },
};

export const curationSectionKey = (curationTypeId) => `c:${curationTypeId}`;

export const curationReferenceTab = (name) => {
  const value = String(name || '').trim();
  if (/^C\d+$/i.test(value) || /^O\d+$/i.test(value)) return 'charting';
  if (/^V\d+$/i.test(value)) return 'vfx';
  return null;
};

export const filterCurationReferencesByTab = (items, tab) =>
  (items || []).filter((item) => curationReferenceTab(item?.curationType?.name) === tab);

export const getCurationSectionIds = (items, tab) =>
  filterCurationReferencesByTab(items, tab).map((item) =>
    curationSectionKey(item.curationType.id)
  );

export const compareCurationGroupTypes = (a, b) => {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  const indexA = CURATION_GROUP_TYPE_ORDER.indexOf(a);
  const indexB = CURATION_GROUP_TYPE_ORDER.indexOf(b);
  if (indexA !== -1 || indexB !== -1) {
    return (indexA === -1 ? 1000 : indexA) - (indexB === -1 ? 1000 : indexB);
  }
  return a.localeCompare(b);
};

export const formatCurationReferenceEditValue = (levels) => {
  const groupedByType = (levels || []).reduce((acc, level) => {
    const type = level.type || '';
    if (!acc[type]) acc[type] = [];
    acc[type].push(level.id);
    return acc;
  }, {});
  return Object.keys(groupedByType)
    .sort(compareCurationGroupTypes)
    .map((type) => {
      const levelIds = groupedByType[type].sort((a, b) => a - b);
      return type ? `${type}: ${levelIds.join(', ')}` : levelIds.join(', ');
    })
    .join('\n');
};

export const parseCurationReferenceString = (str) => {
  const lines = String(str || '').split('\n').map((line) => line.trim()).filter(Boolean);
  const references = [];

  for (const line of lines) {
    const colon = line.indexOf(':');
    if (colon > 0) {
      const type = line.slice(0, colon).trim();
      const idsPart = line.slice(colon + 1).trim();
      if (!type || !idsPart) continue;
      const levelIds = idsPart
        .split(',')
        .map((id) => parseInt(id.trim(), 10))
        .filter((id) => Number.isInteger(id) && id > 0);
      levelIds.forEach((levelId) => {
        references.push({ type, levelId });
      });
    } else {
      const levelIds = line
        .split(',')
        .map((id) => parseInt(id.trim(), 10))
        .filter((id) => Number.isInteger(id) && id > 0);
      levelIds.forEach((levelId) => {
        references.push({ type: '', levelId });
      });
    }
  }
  return references;
};
