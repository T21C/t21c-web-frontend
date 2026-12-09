// tuf-search: #AdvancedSearch #searchProfiles #searchHelp
import { CREATOR_SEARCH_HELP_SECTIONS } from '@/components/common/SearchHelpPopup/creatorSearchHelpSections';
import { LEVEL_SEARCH_HELP_SECTIONS } from '@/components/common/SearchHelpPopup/levelSearchHelpSections';
import { SONG_SEARCH_HELP_SECTIONS } from '@/components/common/SearchHelpPopup/songSearchHelpSections';
import { PACK_SEARCH_HELP_SECTIONS } from '@/components/common/SearchHelpPopup/packSearchHelpSections';
import { PASS_SEARCH_HELP_SECTIONS } from '@/components/common/SearchHelpPopup/passSearchHelpSections';
import { REQUEST_SEARCH_HELP_SECTIONS } from '@/components/common/SearchHelpPopup/requestSearchHelpSections';
import { TRANSLATION_SEARCH_HELP_SECTIONS } from '@/components/common/SearchHelpPopup/translationSearchHelpSections';

export const SEARCH_PROFILES = {
  level: {
    titleKey: 'level.helpPopup.title',
    subtitleKey: 'level.helpPopup.v2.subtitle',
    closeButtonKey: 'level.helpPopup.closeButton',
    examplesTitleKey: 'level.helpPopup.v2.examplesTitle',
    sections: LEVEL_SEARCH_HELP_SECTIONS,
    defaultOpenSection: 'basics',
    translationNs: 'components',
  },
  pass: {
    titleKey: 'pass.helpPopup.title',
    subtitleKey: 'pass.helpPopup.v2.subtitle',
    closeButtonKey: 'pass.helpPopup.closeButton',
    examplesTitleKey: 'pass.helpPopup.v2.examplesTitle',
    sections: PASS_SEARCH_HELP_SECTIONS,
    defaultOpenSection: 'basics',
    translationNs: 'components',
  },
  creator: {
    titleKey: 'creator.helpPopup.title',
    subtitleKey: 'creator.helpPopup.v2.subtitle',
    closeButtonKey: 'creator.helpPopup.closeButton',
    examplesTitleKey: 'creator.helpPopup.v2.examplesTitle',
    sections: CREATOR_SEARCH_HELP_SECTIONS,
    defaultOpenSection: 'basics',
    translationNs: 'components',
  },
  pack: {
    titleKey: 'packHelpPopup.title',
    subtitleKey: 'packHelpPopup.v2.subtitle',
    closeButtonKey: 'packHelpPopup.closeButton',
    examplesTitleKey: 'packHelpPopup.v2.examplesTitle',
    sections: PACK_SEARCH_HELP_SECTIONS,
    defaultOpenSection: 'basics',
    translationNs: 'components',
  },
  song: {
    titleKey: 'songList.helpPopup.title',
    subtitleKey: 'songList.helpPopup.v2.subtitle',
    closeButtonKey: 'songList.helpPopup.closeButton',
    examplesTitleKey: 'songList.helpPopup.v2.examplesTitle',
    sections: SONG_SEARCH_HELP_SECTIONS,
    defaultOpenSection: 'length',
    translationNs: 'pages',
  },
  request: {
    titleKey: 'levelRequests.helpPopup.title',
    subtitleKey: 'levelRequests.helpPopup.v2.subtitle',
    closeButtonKey: 'levelRequests.helpPopup.closeButton',
    examplesTitleKey: 'levelRequests.helpPopup.v2.examplesTitle',
    sections: REQUEST_SEARCH_HELP_SECTIONS,
    defaultOpenSection: 'basics',
    translationNs: 'pages',
  },
  translation: {
    titleKey: 'translations.helper.helpPopup.title',
    subtitleKey: 'translations.helper.helpPopup.v2.subtitle',
    closeButtonKey: 'translations.helper.helpPopup.closeButton',
    examplesTitleKey: 'translations.helper.helpPopup.v2.examplesTitle',
    sections: TRANSLATION_SEARCH_HELP_SECTIONS,
    defaultOpenSection: 'basics',
    translationNs: 'pages',
  },
};
