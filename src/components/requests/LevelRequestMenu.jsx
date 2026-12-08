import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-hot-toast';
import { routes } from '@/api/routes';
import api from '@/utils/api';
import { PopupShell } from '@/components/common/PopupShell';
import { CloseButton } from '@/components/common/buttons';
import { InfoIcon, RefreshIcon, ShuffleIcon, SparkleIcon } from '@/components/common/icons';
import techIcon from '@/assets/icons/Pseudo RITKnew.png';
import {
  curationMenuType,
  formatRequestCooldown,
  requestCooldownRemainingMs,
  requestErrorMessage,
  userCanEditLevel,
} from './levelRequestShared';
import LevelRequestFormPopup from './LevelRequestFormPopup';
import './levelRequests.css';

const BASE_MENU_REQUEST_TYPES = ['rerate', 'info_change', 'tag'];

function choiceBlock(gate, type, level, now, t) {
  if ((type === 'curation' || type === 'curation_rerate') && level?.toCuration) {
    return { key: 'onCurationPage' };
  }
  if (!gate || gate.allowed) return null;
  if (gate.code === 'open') return { key: gate.own === true ? 'alreadyRequested' : 'alreadySent' };
  if (gate.code === 'unsettled') return { key: 'onRatingPage' };
  if (gate.code === 'on_curation') return { key: 'onCurationPage' };
  if (gate.code === 'reference') return { key: 'referenceLevel' };
  if (gate.code === 'cooldown') {
    const remaining = requestCooldownRemainingMs(gate.availableAt, now);
    if (remaining === 0) return null;
    return { key: 'cooldown', time: formatRequestCooldown(t, gate.availableAt, now) };
  }
  return null;
}

function choiceHint(block, t) {
  if (!block) return '';
  if (block.key !== 'cooldown') return t(`levelRequests.${block.key}`);
  if (block.time) return t('levelRequests.cooldown', { time: block.time });
  return t('levelRequests.cooldownUnknown');
}

const REQUEST_TYPE_ICONS = {
  rerate: <ShuffleIcon size={20} />,
  info_change: <InfoIcon size={20} color="currentColor" />,
  tag: <img src={techIcon} alt="" />,
  curation: <SparkleIcon size={20} />,
  curation_rerate: <SparkleIcon size={20} />,
};

const LevelRequestMenu = ({ level, user }) => {
  const { t } = useTranslation('pages');
  const [open, setOpen] = useState(false);
  const [eligibility, setEligibility] = useState(null);
  const [formType, setFormType] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!open || !level?.id) return undefined;
    let cancelled = false;
    api.get(routes.database.levelRequests.eligibility(level.id))
      .then((response) => {
        if (!cancelled) {
          setEligibility(response.data || {});
          setNow(Date.now());
        }
      })
      .catch((err) => {
        if (!cancelled) toast.error(requestErrorMessage(t, err));
      });
    return () => {
      cancelled = true;
    };
  }, [open, level?.id, t]);

  useEffect(() => {
    if (!open || !eligibility) return undefined;
    const waiting = ['rerate', 'curation_rerate'].some((type) => {
      const gate = eligibility[type];
      return gate?.code === 'cooldown' && requestCooldownRemainingMs(gate.availableAt) > 0;
    });
    if (!waiting) return undefined;
    const id = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, [open, eligibility]);

  if (!user || !level?.id) return null;

  const menuTypes = [...BASE_MENU_REQUEST_TYPES, curationMenuType(level, eligibility)];

  const choose = (type) => {
    const gate = eligibility?.[type];
    const block = choiceBlock(gate, type, level, Date.now(), t);
    if (block) return;
    if (gate && !gate.allowed && gate.code !== 'cooldown') {
      toast.error(t(`levelRequests.errors.${gate.code}`, { defaultValue: t('levelRequests.errors.generic') }));
      return;
    }
    setFormType(type);
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        className="svg-stroke"
        onClick={() => {
          setEligibility(null);
          setOpen(true);
        }}
        title={t('levelRequests.menu')}
        aria-label={t('levelRequests.menu')}
      >
        <RefreshIcon color="#ffffff" size="28px" />
      </button>
      {open && !formType && (
        <PopupShell onClose={() => setOpen(false)} panelClassName="level-requests level-requests__popup level-requests__popup--menu">
          <CloseButton variant="floating" onClick={() => setOpen(false)} />
          <div className="popup-header">
            <h2>{t('levelRequests.menu')}</h2>
          </div>
          <div className="level-requests__choices">
            {menuTypes.map((type) => {
              const block = choiceBlock(eligibility?.[type], type, level, now, t);
              const hint = choiceHint(block, t);
              return (
                <button
                  key={type}
                  type="button"
                  className={`level-requests__choice${block ? ' level-requests__choice--blocked' : ''}`}
                  onClick={() => choose(type)}
                  disabled={!eligibility || Boolean(block)}
                >
                  <span className="level-requests__choice-icon" aria-hidden="true">
                    {REQUEST_TYPE_ICONS[type]}
                  </span>
                  <span className="level-requests__choice-label">{t(`levelRequests.types.${type}`)}</span>
                  {hint && (
                    <span className="level-requests__choice-hint">{hint}</span>
                  )}
                </button>
              );
            })}
          </div>
        </PopupShell>
      )}
      {formType && (
        <LevelRequestFormPopup
          levelId={level.id}
          type={formType}
          level={level}
          levelTags={level.tags}
          canEditChart={userCanEditLevel(user, level)}
          onClose={() => setFormType(null)}
        />
      )}
    </>
  );
};

export default LevelRequestMenu;
