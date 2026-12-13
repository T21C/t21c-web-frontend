import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/utils/api';
import { routes } from '@/api/routes';
import { isBuiltinOtherSlug } from '@/utils/ruleOther';
import MarkdownText from '@/components/common/display/MarkdownText/MarkdownText';
import './ruleCatalog.css';

function ladderLabel(months, t) {
  if (months == null) return t('rules.policy.permanent');
  return t('rules.policy.months', { count: months });
}

function samePunishment(groupPunishment, rulePunishment) {
  if (!rulePunishment) return true;
  if (!groupPunishment) return false;
  return groupPunishment.kind === rulePunishment.kind
    && (groupPunishment.warningPoints || 0) === (rulePunishment.warningPoints || 0);
}

function punishmentText(punishment, t) {
  if (!punishment) return '';
  if (punishment.kind === 'warnings') {
    return t('rules.warningPoints', { count: punishment.warningPoints });
  }
  if (punishment.kind === 'permanent') return t('rules.permanent');
  if (punishment.kind === 'decline_only') return t('rules.declineOnly');
  return '';
}

function PunishmentChip({ punishment }) {
  const { t } = useTranslation('pages');
  const label = punishmentText(punishment, t);
  if (!label) return null;
  return (
    <span className={`rule-catalog__punishment rule-catalog__punishment--${punishment.kind}`}>
      {label}
    </span>
  );
}

function PolicyCard({ policy }) {
  const { t } = useTranslation('pages');
  if (!policy) return null;
  const grace = policy.graceHours % 24 === 0
    ? t('rules.policy.days', { count: policy.graceHours / 24 })
    : t('rules.policy.hours', { count: policy.graceHours });
  const steps = (policy.banLadderMonths || []).map((months) => ladderLabel(months, t));
  return (
    <section className="rule-catalog__policy">
      <h3>{t('rules.policy.title')}</h3>
      <ul>
        <li>{t('rules.policy.cap', { count: policy.warningCap, grace, months: policy.warningTtlMonths })}</li>
        <li>{t('rules.policy.ladder', { steps: steps.join(' → ') })}</li>
      </ul>
    </section>
  );
}

const RuleCatalogView = ({ scope = 'pass', showPolicy = true, showGroupNav = false }) => {
  const { t, i18n } = useTranslation('pages');
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setCatalog(null);
    setError(false);
    api.get(routes.rules.catalog(scope, i18n.language))
      .then((response) => {
        if (!cancelled) setCatalog(response.data);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [scope, i18n.language]);

  if (error) return <p className="rule-catalog__error">{t('rules.loadError')}</p>;
  if (!catalog) return <p className="rule-catalog__status">{t('rules.loading')}</p>;

  const groups = (catalog.groups || [])
    .filter((group) => !isBuiltinOtherSlug(group.slug))
    .map((group) => ({
      ...group,
      rules: (group.rules || []).filter((rule) => !isBuiltinOtherSlug(rule.slug)),
    }))
    .filter((group) => group.rules.length > 0 || group.summary || group.punishment);

  return (
    <div className="rule-catalog">
      {showPolicy && scope === 'pass' && <PolicyCard policy={catalog.policy} />}
      {showGroupNav && groups.length > 1 && (
        <nav className="rule-catalog__nav" aria-label={t('rules.groupNav')}>
          {groups.map((group) => (
            <a key={group.id} href={`#rule-group-${group.slug}`}>{group.title}</a>
          ))}
        </nav>
      )}
      {groups.map((group) => (
        <section
          key={group.id}
          id={`rule-group-${group.slug}`}
          className={`rule-catalog__group rule-catalog__group--${group.slug}`}
        >
          <div className="rule-catalog__group-head">
            <h3>{group.title}</h3>
            {group.punishment
              ? <PunishmentChip punishment={group.punishment} />
              : group.summary && <span className="rule-catalog__summary">{group.summary}</span>}
          </div>
          <ul className="rule-catalog__rules">
            {group.rules.map((rule) => {
              const showPunishment = !samePunishment(group.punishment, rule.punishment);
              return (
                <li key={rule.id} className="rule-catalog__rule">
                  <div className="rule-catalog__rule-head">
                    <h4>{rule.title}</h4>
                    {showPunishment && <PunishmentChip punishment={rule.punishment} />}
                  </div>
                  {rule.body && (
                    <MarkdownText className="rule-catalog__body">{rule.body}</MarkdownText>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
};

export default RuleCatalogView;
