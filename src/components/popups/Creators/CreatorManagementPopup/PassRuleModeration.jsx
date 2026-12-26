import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-hot-toast';
import api from '@/utils/api';
import { routes } from '@/api/routes';
import { LargeTextarea } from '@/components/common/LargeTextarea';
import { CustomSelect, StateDisplay } from '@/components/common/selectors';
import { CrossIcon } from '@/components/common/icons';
import { splitDeclineSelection, withBuiltinOther } from '@/utils/ruleOther';
import './passRuleModeration.css';

function apiError(error, fallback) {
  return error?.response?.data?.error || fallback;
}

const PassRuleModeration = ({ playerId }) => {
  const { t, i18n } = useTranslation(['components', 'pages']);
  const tt = (key, opts) => t(`creatorManagementPopup.${key}`, opts);
  const [history, setHistory] = useState(null);
  const [groups, setGroups] = useState([]);
  const [selected, setSelected] = useState([]);
  const [note, setNote] = useState('');
  const [addWarningPoints, setAddWarningPoints] = useState('on');

  const load = useCallback(async () => {
    const [standing, catalog] = await Promise.all([
      api.get(routes.admin.rules.player(playerId)),
      api.get(routes.rules.catalog('pass', i18n.language)),
    ]);
    setHistory(standing.data);
    setGroups((catalog.data?.groups || []).filter((group) => group.role === 'offense'));
  }, [playerId, i18n.language]);

  useEffect(() => {
    let cancelled = false;
    load().catch((error) => {
      if (!cancelled) toast.error(apiError(error, tt('player.clearRules.loadError')));
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  const otherLabel = t('creatorManagementPopup.player.clearRules.other');
  const visibleGroups = useMemo(
    () => withBuiltinOther(groups, 'pass', otherLabel),
    [groups, otherLabel],
  );

  const allRules = useMemo(
    () => visibleGroups.flatMap((group) => group.rules || []),
    [visibleGroups],
  );

  const ruleById = useMemo(() => {
    const map = new Map();
    allRules.forEach((rule) => map.set(rule.id, rule));
    return map;
  }, [allRules]);

  const pickOptions = useMemo(
    () => allRules
      .filter((rule) => !selected.includes(rule.id))
      .map((rule) => ({ value: rule.id, label: rule.title })),
    [allRules, selected],
  );

  const removeRule = (ruleId) => {
    setSelected((current) => current.filter((id) => id !== ruleId));
  };

  const selection = useMemo(
    () => splitDeclineSelection(selected, visibleGroups),
    [selected, visibleGroups],
  );

  const selectedHasWarnings = useMemo(
    () => selected.some((id) => ruleById.get(id)?.punishment?.kind === 'warnings'),
    [ruleById, selected],
  );
  const skipWarningPoints = selectedHasWarnings && addWarningPoints === 'off';

  const apply = async () => {
    if (selection.other && !note.trim()) {
      toast.error(tt('player.clearRules.otherNote'));
      return;
    }
    try {
      const response = await api.post(routes.admin.rules.playerActions(playerId), {
        ruleIds: selection.ruleIds,
        other: selection.other,
        note,
        skipWarningPoints,
      });
      setHistory(response.data);
      setSelected([]);
      setNote('');
      setAddWarningPoints('on');
      toast.success(tt('player.clearRules.applied'));
      if (response.data?.warningsSkipped === 'cooldown') {
        toast(tt('player.clearRules.warningsSkippedCooldown'));
      } else if (response.data?.warningsSkipped === 'opt_out') {
        toast(tt('player.clearRules.warningsSkippedOptOut'));
      }
    } catch (error) {
      toast.error(apiError(error, tt('player.clearRules.applyError')));
    }
  };

  const withdraw = async (incident) => {
    try {
      await api.post(routes.admin.rules.withdraw(incident.id), {});
      await load();
      toast.success(tt('player.clearRules.withdrawn'));
    } catch (error) {
      toast.error(apiError(error, tt('player.clearRules.withdrawError')));
    }
  };

  const appeal = async () => {
    try {
      const response = await api.post(routes.admin.rules.appeal(playerId), {});
      setHistory(response.data);
      toast.success(tt('player.clearRules.appealed'));
    } catch (error) {
      toast.error(apiError(error, tt('player.clearRules.appealError')));
    }
  };

  const showAppeal = history && !history.appealUsed && history.isBanned && !history.bannedUntil;

  return (
    <section className="pass-rule-moderation">
      <h3>{tt('player.clearRules.title')}</h3>
      {history && (
        <p>
          {tt('player.clearRules.standing', {
            active: history.activePoints,
            cap: history.warningCap,
            bans: history.warningBanCount,
          })}
        </p>
      )}
      <div className="pass-rule-moderation__pick">
        {pickOptions.length > 0 && (
          <CustomSelect
            options={pickOptions}
            value={null}
            onChange={(option) => {
              if (!option?.value) return;
              setSelected((current) => (
                current.includes(option.value) ? current : [...current, option.value]
              ));
            }}
            placeholder={tt('player.clearRules.pickPlaceholder')}
            width="100%"
            wrapOptions
            direction="auto"
            isSearchable
            isClearable={false}
          />
        )}
        {selected.length > 0 && (
          <div className="pass-rule-moderation__selected">
            {selected.map((id) => {
              const rule = ruleById.get(id);
              if (!rule) return null;
              return (
                <div key={id} className="pass-rule-moderation__chip">
                  <span className="pass-rule-moderation__chip-label">{rule.title}</span>
                  <button
                    type="button"
                    className="pass-rule-moderation__chip-remove"
                    onClick={() => removeRule(id)}
                    aria-label={tt('player.clearRules.removeRule', { title: rule.title })}
                  >
                    <CrossIcon size={12} color="currentColor" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {selectedHasWarnings && (
        <StateDisplay
          className="pass-rule-moderation__skip-points"
          label={tt('player.clearRules.addWarningPoints')}
          states={['off', 'on']}
          currentState={addWarningPoints}
          onChange={setAddWarningPoints}
          activeStates={['on']}
        />
      )}
      <LargeTextarea
        className="pass-rule-moderation__note"
        rows={2}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder={selection.other ? tt('player.clearRules.otherNote') : tt('player.clearRules.note')}
      />
      <div className="pass-rule-moderation__actions popup-btn-grid">
        <button
          type="button"
          className="action-button"
          disabled={!selected.length || (selection.other && !note.trim())}
          onClick={apply}
        >
          {tt('player.clearRules.apply')}
        </button>
        {showAppeal && (
          <button type="button" className="mode-btn" onClick={appeal}>
            {tt('player.clearRules.appeal')}
          </button>
        )}
      </div>
      <div className="pass-rule-moderation__history">
        {(history?.incidents || []).slice(0, 12).map((incident) => (
          <div key={incident.id} className="pass-rule-moderation__incident">
            <span>{incident.title} · {incident.status} · {incident.pointsApplied}</span>
            {(incident.status === 'pending' || incident.status === 'active') && (
              <button type="button" className="mode-btn" onClick={() => withdraw(incident)}>
                {tt('player.clearRules.withdraw')}
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
};

export default PassRuleModeration;
