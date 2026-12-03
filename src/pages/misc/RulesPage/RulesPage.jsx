// tuf-search: #RulesPage #rulesPage #misc #rules
import { useMemo } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MetaTags } from '@/components/common/display';
import { buildStaticPageMeta } from '@/utils/meta';
import RuleCatalogView from '@/components/rules/RuleCatalogView';
import './rulesPage.css';

const TABS = ['pass', 'censor'];

const RulesPage = () => {
  const { t } = useTranslation('pages');
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') === 'censor' ? 'censor' : 'pass';

  const pageMeta = useMemo(
    () => buildStaticPageMeta({
      title: tab === 'censor' ? t('rules.censorMetaTitle') : t('rules.passMetaTitle'),
      description: tab === 'censor' ? t('rules.censorMetaDescription') : t('rules.passMetaDescription'),
      pathname: location.pathname,
      type: 'website',
    }),
    [t, location.pathname, tab],
  );

  const setTab = (nextTab) => {
    if (nextTab === 'censor') {
      setSearchParams({ tab: 'censor' }, { replace: true });
      return;
    }
    setSearchParams({}, { replace: true });
  };

  return (
    <div className="rules-page">
      <MetaTags {...pageMeta} />
      <header className="rules-page__header">
        <h1>{t('rules.title')}</h1>
      </header>
      <div className="tab-header">
        <div className="submission-tabs">
          {TABS.map((tabId) => (
            <button
              key={tabId}
              type="button"
              className={`tab-button ${tab === tabId ? 'active' : ''}`}
              onClick={() => setTab(tabId)}
            >
              {t(`rules.tabs.${tabId}`)}
            </button>
          ))}
        </div>
      </div>
      {tab === 'pass' && (
        <RuleCatalogView scope="pass" />
      )}
      {tab === 'censor' && (
        <>
          <p className="rules-page__intro">{t('rules.censorIntro')}</p>
          <RuleCatalogView scope="level" showPolicy={false} showGroupNav />
        </>
      )}
    </div>
  );
};

export default RulesPage;
