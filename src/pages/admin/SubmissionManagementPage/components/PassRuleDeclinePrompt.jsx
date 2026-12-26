import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PopupShell } from '@/components/common/PopupShell';
import { CloseButton } from '@/components/common/buttons';
import { LargeTextarea } from '@/components/common/LargeTextarea';
import { CustomSelect, StateDisplay } from "@/components/common/selectors";
import api from '@/utils/api';
import { routes } from '@/api/routes';
import { isBuiltinOtherRule, isBuiltinOtherSlug, withBuiltinOther } from '@/utils/ruleOther';
import './passRuleDeclinePrompt.css';

function punishmentText(punishment, t) {
  if (!punishment) return '';
  if (punishment.kind === 'warnings') {
    return t('rules.warningPoints', { count: punishment.warningPoints, ns: 'pages' });
  }
  if (punishment.kind === 'permanent') return t('rules.permanent', { ns: 'pages' });
  if (punishment.kind === 'decline_only') return t('rules.declineOnly', { ns: 'pages' });
  return '';
}

function samePunishment(groupPunishment, rulePunishment) {
  if (!rulePunishment) return true;
  if (!groupPunishment) return false;
  return groupPunishment.kind === rulePunishment.kind
    && (groupPunishment.warningPoints || 0) === (rulePunishment.warningPoints || 0);
}

function GroupRuleSelect({ group, selectedId, onSelect }) {
  const options = group.rules.map((rule) => {
    const showPunishment = !samePunishment(group.punishment, rule.punishment);
    return {
      value: rule.id,
      label: (
        <span className="pass-rule-decline__option">
          <span>{rule.title}</span>
          {showPunishment && <PunishmentChip punishment={rule.punishment} />}
        </span>
      ),
    };
  });

  return (
    <CustomSelect
      width="100%"
      options={options}
      value={options.find((option) => option.value === selectedId) || null}
      onChange={(option) => onSelect(option?.value ?? null)}
    />
  );
}

function PunishmentChip({ punishment }) {
  const { t } = useTranslation('pages');
  const label = punishmentText(punishment, t);
  if (!label) return null;
  return (
    <span className={`pass-rule-decline__punishment pass-rule-decline__punishment--${punishment.kind}`}>
      {label}
    </span>
  );
}

const PassRuleDeclinePrompt = ({
  isOpen,
  scope = 'pass',
  onConfirm,
  onCancel,
}) => {
  const { t, i18n } = useTranslation(['components', 'pages']);
  const promptKey = scope === 'level' ? 'levelSubmissions' : 'passSubmissions';
  const [groups, setGroups] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [note, setNote] = useState('');
  const [addWarningPoints, setAddWarningPoints] = useState('on');
  const otherLabel = t(`${promptKey}.declinePrompt.other`);

  useEffect(() => {
    if (!isOpen) return undefined;
    setSelectedId(null);
    setNote('');
    setAddWarningPoints('on');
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
  const selectedRule = useMemo(
    () => visibleGroups.flatMap((group) => group.rules || []).find((rule) => rule.id === selectedId) || null,
    [selectedId, visibleGroups],
  );
  const showSkipWarning = scope === 'pass' && selectedRule?.punishment?.kind === 'warnings';

  if (!isOpen) return null;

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
        {visibleGroups.map((group) => (
          <section
            key={group.id}
            className={`pass-rule-decline__group${group.slug ? ` pass-rule-decline__group--${group.slug}` : ''}`}
          >
            <div className="pass-rule-decline__group-head">
              <h3>
                {isBuiltinOtherSlug(group.slug) ? group.summary : group.title}
                {!isBuiltinOtherSlug(group.slug) && group.summary && (
                  <span className="pass-rule-decline__summary"> · {group.summary}</span>
                )}
              </h3>
              {group.punishment && <PunishmentChip punishment={group.punishment} />}
            </div>
            <GroupRuleSelect
              group={group}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          </section>
        ))}
      </div>
      <LargeTextarea
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder={t(`${promptKey}.declinePrompt.notePlaceholder`)}
        rows={3}
      />
      {showSkipWarning && (
        <StateDisplay
          className="pass-rule-decline__skip-points"
          label={t(`${promptKey}.declinePrompt.addWarningPoints`)}
          states={['off', 'on']}
          currentState={addWarningPoints}
          onChange={setAddWarningPoints}
          activeStates={['on']}
        />
      )}
      <div className="pass-rule-decline__actions">
        <span className="pass-rule-decline__selected-rule">
          <span>{selectedRule?.title}</span> <PunishmentChip punishment={selectedRule?.punishment} />
        </span>
        <button type="button" className="btn-fill-secondary btn-sm" onClick={onCancel}>
          {t('buttons.cancel', { ns: 'common' })}
        </button>
        <button
          type="button"
          className="btn-fill-danger btn-sm"
          disabled={!selectedRule}
          onClick={() => {
            const other = isBuiltinOtherRule(selectedRule);
            onConfirm({
              ruleIds: other || !Number.isInteger(selectedRule.id) ? [] : [selectedRule.id],
              other,
              note: note.trim(),
              titles: selectedRule.title ? [selectedRule.title] : [],
              skipWarningPoints: showSkipWarning && addWarningPoints === 'off',
            });
          }}
        >
          {t(`${promptKey}.buttons.decline`)}
        </button>
      </div>
    </PopupShell>
  );
};

export default PassRuleDeclinePrompt;
