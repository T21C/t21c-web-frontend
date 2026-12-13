import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PopupShell } from '@/components/common/PopupShell';
import { CloseButton } from '@/components/common/buttons';
import { LargeTextarea } from '@/components/common/LargeTextarea';
import api from '@/utils/api';
import { routes } from '@/api/routes';
import { isBuiltinOtherSlug, splitDeclineSelection, withBuiltinOther } from '@/utils/ruleOther';
import './passRuleDeclinePrompt.css';

const PassRuleDeclinePrompt = ({
  isOpen,
  scope = 'pass',
  playerId = null,
  onConfirm,
  onCancel,
}) => {
  const { t, i18n } = useTranslation(['components', 'pages']);
  const promptKey = scope === 'level' ? 'levelSubmissions' : 'passSubmissions';
  const [groups, setGroups] = useState([]);
  const [selected, setSelected] = useState([]);
  const [note, setNote] = useState('');
  const otherLabel = t(`${promptKey}.declinePrompt.other`);

  useEffect(() => {
    if (!isOpen) return undefined;
    setSelected([]);
    setNote('');
    let cancelled = false;
    api.get(routes.rules.catalog(scope, i18n.language))
      .then((response) => {
        if (cancelled) return;
        const loaded = response.data?.groups || [];
        setGroups(scope === 'pass'
          ? loaded.filter((group) => group.role === 'offense')
          : loaded);
      })
      .catch(() => {
        if (!cancelled) setGroups([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, i18n.language, scope]);

  const visibleGroups = useMemo(
    () => withBuiltinOther(groups, scope, otherLabel),
    [groups, otherLabel, scope],
  );
  const selection = useMemo(
    () => splitDeclineSelection(selected, visibleGroups),
    [selected, visibleGroups],
  );
  const needsPlayer = scope === 'pass' && selection.rules.some((rule) => (
    rule.punishment?.kind === 'warnings' || rule.punishment?.kind === 'permanent'
  ));
  const canConfirm = (selection.ruleIds.length > 0 || selection.other)
    && (!selection.other || note.trim().length > 0)
    && (!needsPlayer || playerId);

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
      <h2 id="pass-rule-decline-title">{t(`${promptKey}.declinePrompt.title`)}</h2>
      <p>{t(`${promptKey}.declinePrompt.rulesMessage`)}</p>
      <div className="pass-rule-decline__groups">
        {visibleGroups.map((group) => {
          const heading = isBuiltinOtherSlug(group.slug)
            ? group.summary
            : `${group.title}${group.summary ? ` · ${group.summary}` : ''}`;
          return (
            <section key={group.id}>
              {heading && <h3>{heading}</h3>}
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
          );
        })}
      </div>
      {needsPlayer && !playerId && (
        <p>{t('passSubmissions.declinePrompt.needPlayer')}</p>
      )}
      <LargeTextarea
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder={selection.other
          ? t(`${promptKey}.declinePrompt.otherNotePlaceholder`)
          : t(`${promptKey}.declinePrompt.notePlaceholder`)}
        aria-required={selection.other || undefined}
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
          onClick={() => onConfirm({
            ruleIds: selection.ruleIds,
            other: selection.other,
            note: note.trim(),
            titles: selection.titles,
          })}
        >
          {t(`${promptKey}.buttons.decline`)}
        </button>
      </div>
    </PopupShell>
  );
};

export default PassRuleDeclinePrompt;
