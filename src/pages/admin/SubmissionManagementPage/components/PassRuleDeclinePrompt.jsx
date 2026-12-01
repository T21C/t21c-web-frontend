import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PopupShell } from '@/components/common/PopupShell';
import { CloseButton } from '@/components/common/buttons';
import { LargeTextarea } from '@/components/common/LargeTextarea';
import api from '@/utils/api';
import { routes } from '@/api/routes';
import './passRuleDeclinePrompt.css';

const PassRuleDeclinePrompt = ({
  isOpen,
  playerId = null,
  onConfirm,
  onCancel,
}) => {
  const { t, i18n } = useTranslation(['components', 'pages']);
  const [groups, setGroups] = useState([]);
  const [selected, setSelected] = useState([]);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;
    setSelected([]);
    setNote('');
    let cancelled = false;
    api.get(routes.rules.catalog('pass', i18n.language))
      .then((response) => {
        if (cancelled) return;
        const offense = (response.data?.groups || []).filter((group) => group.role === 'offense');
        setGroups(offense);
      })
      .catch(() => {
        if (!cancelled) setGroups([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, i18n.language]);

  const chosen = useMemo(() => {
    const rules = groups.flatMap((group) => group.rules || []);
    return rules.filter((rule) => selected.includes(rule.id));
  }, [groups, selected]);
  const needsPlayer = chosen.some((rule) => (
    rule.punishment?.kind === 'warnings' || rule.punishment?.kind === 'permanent'
  ));
  const canConfirm = (chosen.length > 0 || note.trim().length > 0) && (!needsPlayer || playerId);

  if (!isOpen) return null;

  const toggle = (id) => {
    setSelected((current) => (
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    ));
  };

  return (
    <PopupShell
      onClose={onCancel}
      overlayClassName="pass-rule-decline"
      panelClassName="pass-rule-decline__panel"
      ariaLabelledBy="pass-rule-decline-title"
      mount="documentBody"
    >
      <CloseButton variant="floating" onClick={onCancel} aria-label={t('buttons.close', { ns: 'common' })} />
      <h2 id="pass-rule-decline-title">{t('passSubmissions.declinePrompt.title')}</h2>
      <p>{t('passSubmissions.declinePrompt.rulesMessage')}</p>
      <div className="pass-rule-decline__groups">
        {groups.map((group) => (
          <section key={group.id}>
            <h3>{group.title}{group.summary ? ` · ${group.summary}` : ''}</h3>
            <div className="pass-rule-decline__rules">
              {(group.rules || []).map((rule) => (
                <button
                  key={rule.id}
                  type="button"
                  className="pass-rule-decline__rule"
                  aria-pressed={selected.includes(rule.id)}
                  onClick={() => toggle(rule.id)}
                >
                  {rule.title}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
      {needsPlayer && !playerId && (
        <p>{t('passSubmissions.declinePrompt.needPlayer')}</p>
      )}
      <LargeTextarea
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder={t('passSubmissions.declinePrompt.notePlaceholder')}
        rows={3}
      />
      <div className="pass-rule-decline__actions">
        <button type="button" className="btn-fill-secondary btn-sm" onClick={onCancel}>
          {t('buttons.cancel', { ns: 'common' })}
        </button>
        <button
          type="button"
          className="btn-fill-danger btn-sm"
          disabled={!canConfirm}
          onClick={() => onConfirm({ ruleIds: selected, note: note.trim() })}
        >
          {t('passSubmissions.buttons.decline')}
        </button>
      </div>
    </PopupShell>
  );
};

export default PassRuleDeclinePrompt;
