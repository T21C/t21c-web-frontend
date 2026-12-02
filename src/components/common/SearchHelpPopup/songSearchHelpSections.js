// tuf-search: #SearchHelpPopup #songSearchHelpSections #songHelp
export const SONG_SEARCH_HELP_SECTIONS = [
  {
    id: 'basics',
    titleKey: 'songList.helpPopup.v2.groups.basics.title',
    introKey: 'songList.helpPopup.v2.groups.basics.intro',
    fields: [
      { token: ':', titleKey: 'songList.helpPopup.v2.fields.operatorColon.title', descKey: 'songList.helpPopup.v2.fields.operatorColon.desc' },
      { token: ',', titleKey: 'songList.helpPopup.v2.fields.operatorComma.title', descKey: 'songList.helpPopup.v2.fields.operatorComma.desc' },
      { token: '#', titleKey: 'songList.helpPopup.v2.fields.hashtag.title', descKey: 'songList.helpPopup.v2.fields.hashtag.desc' },
    ],
    examples: [
      'songList.helpPopup.v2.groups.basics.examples.name',
      'songList.helpPopup.v2.groups.basics.examples.id',
      'songList.helpPopup.v2.groups.basics.examples.and',
    ],
  },
  {
    id: 'length',
    titleKey: 'songList.helpPopup.v2.groups.length.title',
    introKey: 'songList.helpPopup.v2.groups.length.intro',
    fields: [
      { token: 'time', titleKey: 'songList.helpPopup.v2.fields.time.title', descKey: 'songList.helpPopup.v2.fields.time.desc' },
      { token: '>', titleKey: 'songList.helpPopup.v2.fields.opGt.title', descKey: 'songList.helpPopup.v2.fields.opGt.desc' },
      { token: '\\!', titleKey: 'songList.helpPopup.v2.fields.operatorNot.title', descKey: 'songList.helpPopup.v2.fields.operatorNot.desc' },
    ],
    examples: [
      'songList.helpPopup.v2.groups.length.examples.longer',
      'songList.helpPopup.v2.groups.length.examples.shorter',
      'songList.helpPopup.v2.groups.length.examples.range',
      'songList.helpPopup.v2.groups.length.examples.withName',
      'songList.helpPopup.v2.groups.length.examples.plainMs',
    ],
  },
  {
    id: 'artists',
    titleKey: 'songList.helpPopup.v2.groups.artists.title',
    introKey: 'songList.helpPopup.v2.groups.artists.intro',
    fields: [
      { token: 'artists', titleKey: 'songList.helpPopup.v2.fields.artists.title', descKey: 'songList.helpPopup.v2.fields.artists.desc' },
    ],
    examples: [
      'songList.helpPopup.v2.groups.artists.examples.exact',
      'songList.helpPopup.v2.groups.artists.examples.min',
      'songList.helpPopup.v2.groups.artists.examples.range',
    ],
  },
];
