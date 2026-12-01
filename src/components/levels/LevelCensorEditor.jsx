import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-hot-toast';
import api from '@/utils/api';
import { routes } from '@/api/routes';
import './levelCensorReasons.css';

const LevelCensorEditor = ({ levelId }) => {
  const { t, i18n } = useTranslation('pages');
  const [rules, setRules] = useState([]);
  const [selected, setSelected] = useState([]);

  useEffect(() => {
    if (!levelId) return undefined;
    let cancelled = false;
    Promise.all([
      api.get(routes.rules.catalog('level', i18n.language)),
      api.get(routes.admin.rules.level(levelId)),
    ]).then(([catalog, current]) => {
      if (cancelled) return;
      setRules((catalog.data?.groups || []).flatMap((group) => group.rules || []));
      setSelected((current.data?.reasons || []).map((reason) => reason.ruleId));
    }).catch(() => {
      if (!cancelled) toast.error(t('rules.censorLoadError'));
    });
    return () => {
      cancelled = true;
    };
  }, [levelId, i18n.language, t]);

  const save = async () => {
    try {
      const response = await api.put(routes.admin.rules.level(levelId), { ruleIds: selected });
      setSelected((response.data?.reasons || []).map((reason) => reason.ruleId));
      toast.success(t('rules.censorSaved'));
    } catch (error) {
      toast.error(error?.response?.data?.error || t('rules.censorSaveError'));
    }
  };

  return (
    <section className="level-censor-editor">
      <h3>{t('rules.censorEditorTitle')}</h3>
      <p>{t('rules.censorEditorHint')}</p>
      <div className="level-censor-editor__choices">
        {rules.map((rule) => (
          <button
            key={rule.id}
            type="button"
            className="level-censor-editor__choice"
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
      <button type="button" onClick={save}>{t('rules.censorSave')}</button>
    </section>
  );
};

export default LevelCensorEditor;
