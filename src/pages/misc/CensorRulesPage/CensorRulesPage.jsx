import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MetaTags } from '@/components/common/display';
import { buildStaticPageMeta } from '@/utils/meta';
import RuleCatalogView from '@/components/rules/RuleCatalogView';
import './censorRulesPage.css';

const CensorRulesPage = () => {
  const { t } = useTranslation('pages');
  const location = useLocation();
  const pageMeta = useMemo(
    () => buildStaticPageMeta({
      title: t('rules.censorMetaTitle'),
      description: t('rules.censorMetaDescription'),
      pathname: location.pathname,
      type: 'website',
    }),
    [t, location.pathname],
  );

  return (
    <div className="censor-rules-page">
      <MetaTags {...pageMeta} />
      <header className="censor-rules-page__header">
        <h1>{t('rules.censorTitle')}</h1>
        <p>{t('rules.censorIntro')}</p>
      </header>
      <RuleCatalogView scope="level" showPolicy={false} showGroupNav />
    </div>
  );
};

export default CensorRulesPage;
