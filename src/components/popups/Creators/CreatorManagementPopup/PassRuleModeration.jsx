import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-hot-toast';
import api from '@/utils/api';
import { routes } from '@/api/routes';
import { LargeTextarea } from '@/components/common/LargeTextarea';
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

  const apply = async () => {
    try {
      const response = await api.post(routes.admin.rules.playerActions(playerId), {
        ruleIds: selected,
        note,
      });
      setHistory(response.data);
      setSelected([]);
      setNote('');
      toast.success(tt('player.clearRules.applied'));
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

  return (
    <section className="pass-rule-moderation">
      <h3>{tt('player.clearRules.title')}</h3>
      {history && (
        <p>
          {tt('player.clearRules.standing', {
            active: history.activePoints,
            pending: history.pendingPoints,
            cap: history.warningCap,
            bans: history.warningBanCount,
          })}
        </p>
      )}
      <div className="pass-rule-moderation__rules">
        {groups.flatMap((group) => group.rules || []).map((rule) => (
          <button
            key={rule.id}
            type="button"
            className="pass-rule-moderation__rule"
            aria-pressed={selected.includes(rule.id)}
            onClick={() => setSelected((current) => (
              current.includes(rule.id)
                ? current.filter((id) => id !== rule.id)
                : [...current, rule.id]
            ))}
          >
            {rule.title}
          </button>
        ))}
      </div>
      <LargeTextarea
        rows={2}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder={tt('player.clearRules.note')}
      />
      <div className="pass-rule-moderation__actions">
        <button type="button" disabled={!selected.length} onClick={apply}>
          {tt('player.clearRules.apply')}
        </button>
        {history && !history.appealUsed && history.isBanned && !history.bannedUntil && (
          <button type="button" onClick={appeal}>{tt('player.clearRules.appeal')}</button>
        )}
      </div>
      <div className="pass-rule-moderation__history">
        {(history?.incidents || []).slice(0, 12).map((incident) => (
          <div key={incident.id} className="pass-rule-moderation__incident">
            <span>{incident.title} · {incident.status} · {incident.pointsApplied}</span>
            {(incident.status === 'pending' || incident.status === 'active') && (
              <button type="button" onClick={() => withdraw(incident)}>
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
