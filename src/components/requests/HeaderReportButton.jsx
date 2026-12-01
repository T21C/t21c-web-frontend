import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-hot-toast';
import { routes } from '@/api/routes';
import api from '@/utils/api';
import { useAuth } from '@/contexts/AuthContext';
import { WarningIcon } from '@/components/common/icons';
import { requestErrorMessage } from './levelRequestShared';
import LevelRequestFormPopup from './LevelRequestFormPopup';
import './headerReportButton.css';

const HeaderReportButton = ({
  style = {},
  levelId,
  level = null,
  passId = null,
  type = 'level_report',
}) => {
  const { t } = useTranslation('pages');
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const label = type === 'pass_report'
    ? t('passDetail.actions.report')
    : t('levelDetail.buttons.report');

  if (!user || !levelId) return null;

  const openForm = () => {
    api.get(routes.database.levelRequests.eligibility(levelId, passId))
      .then((response) => {
        const gate = response.data?.[type];
        if (gate && !gate.allowed) {
          const item = type === 'pass_report' ? 'pass' : 'level';
          toast.error(t(`levelRequests.errors.${gate.code}`, {
            defaultValue: t('levelRequests.errors.generic'),
            item: t(`levelRequests.errors.reportItems.${item}`),
          }));
          return;
        }
        setOpen(true);
      })
      .catch((err) => {
        toast.error(requestErrorMessage(t, err));
      });
  };

  return (
    <>
      <button
        type="button"
        className="header-report-button"
        onClick={openForm}
        title={label}
        aria-label={label}
        style={style}
      >
        <WarningIcon color="currentColor" size="20px" />
      </button>
      {open && (
        <LevelRequestFormPopup
          levelId={levelId}
          type={type}
          passId={passId}
          level={level}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
};

export default HeaderReportButton;
