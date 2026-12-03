import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '@/utils/api';
import { routes } from '@/api/routes';
import MarkdownText from '@/components/common/display/MarkdownText/MarkdownText';
import './levelCensorReasons.css';

const LevelCensorReasons = ({ levelId, censored }) => {
  const { t, i18n } = useTranslation('pages');
  const [reasons, setReasons] = useState([]);

  useEffect(() => {
    if (!censored || !levelId) {
      setReasons([]);
      return undefined;
    }
    let cancelled = false;
    api.get(`${routes.rules.level(levelId)}?lang=${encodeURIComponent(i18n.language)}`)
      .then((response) => {
        if (!cancelled) setReasons(response.data?.reasons || []);
      })
      .catch(() => {
        if (!cancelled) setReasons([]);
      });
    return () => {
      cancelled = true;
    };
  }, [levelId, censored, i18n.language]);

  if (!censored || !reasons.length) return null;

  return (
    <section className="level-censor-reasons">
      <h2>{t('rules.censorOnLevel')}</h2>
      {reasons.map((reason) => (
        <article key={reason.ruleId} className="level-censor-reasons__item">
          <h3>{reason.title}</h3>
          {reason.body && <MarkdownText>{reason.body}</MarkdownText>}
        </article>
      ))}
      <p><Link to="/rules?tab=censor">{t('rules.censorLink')}</Link></p>
    </section>
  );
};

export default LevelCensorReasons;
