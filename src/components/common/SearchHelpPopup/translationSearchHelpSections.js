// tuf-search: #SearchHelpPopup #translationSearchHelpSections #translationHelper
export const TRANSLATION_SEARCH_HELP_SECTIONS = [
  {
    id: 'basics',
    titleKey: 'translations.helper.helpPopup.v2.groups.basics.title',
    introKey: 'translations.helper.helpPopup.v2.groups.basics.intro',
    fields: [
      { token: ':', titleKey: 'translations.helper.helpPopup.v2.fields.operatorColon.title', descKey: 'translations.helper.helpPopup.v2.fields.operatorColon.desc' },
      { token: '=', titleKey: 'translations.helper.helpPopup.v2.fields.operatorEquals.title', descKey: 'translations.helper.helpPopup.v2.fields.operatorEquals.desc' },
      { token: ',', titleKey: 'translations.helper.helpPopup.v2.fields.operatorComma.title', descKey: 'translations.helper.helpPopup.v2.fields.operatorComma.desc' },
      { token: '|', titleKey: 'translations.helper.helpPopup.v2.fields.operatorPipe.title', descKey: 'translations.helper.helpPopup.v2.fields.operatorPipe.desc' },
      { token: '\\!', titleKey: 'translations.helper.helpPopup.v2.fields.operatorNot.title', descKey: 'translations.helper.helpPopup.v2.fields.operatorNot.desc' },
    ],
    examples: [
      'translations.helper.helpPopup.v2.groups.basics.examples.plain',
      'translations.helper.helpPopup.v2.groups.basics.examples.and',
      'translations.helper.helpPopup.v2.groups.basics.examples.or',
    ],
  },
  {
    id: 'fields',
    titleKey: 'translations.helper.helpPopup.v2.groups.fields.title',
    introKey: 'translations.helper.helpPopup.v2.groups.fields.intro',
    fields: [
      { token: 'file', titleKey: 'translations.helper.helpPopup.v2.fields.file.title', descKey: 'translations.helper.helpPopup.v2.fields.file.desc' },
      { token: 'ns', titleKey: 'translations.helper.helpPopup.v2.fields.ns.title', descKey: 'translations.helper.helpPopup.v2.fields.ns.desc' },
      { token: 'key', titleKey: 'translations.helper.helpPopup.v2.fields.key.title', descKey: 'translations.helper.helpPopup.v2.fields.key.desc' },
      { token: 'text', titleKey: 'translations.helper.helpPopup.v2.fields.text.title', descKey: 'translations.helper.helpPopup.v2.fields.text.desc' },
      { token: 'en', titleKey: 'translations.helper.helpPopup.v2.fields.en.title', descKey: 'translations.helper.helpPopup.v2.fields.en.desc' },
      { token: 'tr', titleKey: 'translations.helper.helpPopup.v2.fields.tr.title', descKey: 'translations.helper.helpPopup.v2.fields.tr.desc' },
      { token: 'status', titleKey: 'translations.helper.helpPopup.v2.fields.status.title', descKey: 'translations.helper.helpPopup.v2.fields.status.desc' },
      { token: 'percent', titleKey: 'translations.helper.helpPopup.v2.fields.percent.title', descKey: 'translations.helper.helpPopup.v2.fields.percent.desc' },
    ],
    examples: [
      'translations.helper.helpPopup.v2.groups.fields.examples.file',
      'translations.helper.helpPopup.v2.groups.fields.examples.text',
      'translations.helper.helpPopup.v2.groups.fields.examples.status',
      'translations.helper.helpPopup.v2.groups.fields.examples.percent',
    ],
  },
  {
    id: 'filters',
    titleKey: 'translations.helper.helpPopup.v2.groups.filters.title',
    introKey: 'translations.helper.helpPopup.v2.groups.filters.intro',
    bullets: [
      'translations.helper.helpPopup.v2.groups.filters.bullets.namespace',
      'translations.helper.helpPopup.v2.groups.filters.bullets.missing',
      'translations.helper.helpPopup.v2.groups.filters.bullets.extra',
      'translations.helper.helpPopup.v2.groups.filters.bullets.combined',
      'translations.helper.helpPopup.v2.groups.filters.bullets.sort',
    ],
  },
];
