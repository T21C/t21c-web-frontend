import { routes } from '@/api/routes';
// tuf-search: #PassesTab #passesTab #admin #announcement — Announcements
import '../announcementpage.css';
import api from '@/utils/api';
import { useState } from 'react';
import { TrashIcon, UndoIcon } from '@/components/common/icons';
import { AnnouncementDelayButton } from '@/components/popups/Passes';
import { useTranslation } from 'react-i18next';
import { useDifficultyContext } from '@/contexts/DifficultyContext';
import { formatAccuracyRatio } from '@/utils/statFormatters';
import { toastError, toastSuccess } from '@/utils/toastMessage';
import { formatRemainingDuration } from '@/utils/announcementDelay';
  
const PassesTab = ({
  passes,
  selectedPasses,
  onCheckboxChange,
  isLoading,
  onRemove,
  onOpenDelay,
  delayedMode = false,
  onReturn,
  emptyMessage,
}) => {
  const { t } = useTranslation(['components', 'pages']);
  const { difficultyDict } = useDifficultyContext();

  const [removingIds, setRemovingIds] = useState(new Set());

  const handleSilentRemove = async (pass) => {
    if (delayedMode && !window.confirm(t('announcement.delay.removeConfirm', { ns: 'pages' }))) {
      return;
    }
    try {
      setRemovingIds(prev => new Set([...prev, pass.id]));
      
      // Optimistically remove from UI
      onRemove(pass.id);
      
      // Silently remove from announcement list without announcing
      await api.post(`${routes.webhook.root()}/silent-remove/passes`, {
        passIds: [pass.id]
      });
      if (delayedMode) {
        toastSuccess(t('announcement.success.removed', { ns: 'pages' }));
      }
    } catch (err) {
      console.error('Error silently removing pass:', err);
      toastError(t('passesTab.errors.removePass', { playerName: pass.player?.name }));
    } finally {
      setRemovingIds(prev => {
        const next = new Set(prev);
        next.delete(pass.id);
        return next;
      });
    }
  };

  return (
    <div className="announcement-section">
      <div className="items-list">
        {Array.isArray(passes) && passes.length > 0 ? (
          passes.map(pass => {
            // Skip invalid passes
            if (!pass?.id || !pass?.player?.name || !pass?.level?.song) {
              console.warn(t('passesTab.errors.invalidPass'), pass);
              return null;
            }

            const remaining = pass.announceAt
              ? formatRemainingDuration(pass.announceAt, t)
              : '';
  
            const details = (
              <div className="item-details">
                <div className="item-title">
                  {t('passesTab.card.title', {
                    playerName: pass.player?.name,
                    songName: pass.level?.song
                  })}
                </div>
                <div className="item-subtitle">
                  {pass.scoreV2 !== undefined ?
                    t('passesTab.card.stats.score', { score: pass.scoreV2.toFixed(2) }) :
                    t('passesTab.card.stats.scoreNA')
                  } | {t('passesTab.card.stats.accuracy', {
                    accuracy: formatAccuracyRatio(pass.accuracy || 0, { withPercent: false })
                  })}
                  {difficultyDict[pass.level?.diffId]?.name && t('passesTab.card.stats.difficulty', {
                    difficultyName: difficultyDict[pass.level.diffId].name
                  })}
                  {remaining && t('passesTab.card.stats.scheduledIn', { time: remaining })}
                </div>
              </div>
            );

            return (
              <div key={pass.id} className="announcement-item">
                {delayedMode ? details : (
                  <label className="checkbox-container">
                    <input
                      type="checkbox"
                      checked={selectedPasses.includes(pass.id)}
                      onChange={() => onCheckboxChange(pass.id)}
                      disabled={isLoading || removingIds.has(pass.id)}
                    />
                    <span className="checkmark"></span>
                    {details}
                  </label>
                )}
                <div className="button-group">
                  {delayedMode && (
                    <button
                      type="button"
                      className="edit-button"
                      onClick={() => onReturn?.(pass)}
                      disabled={isLoading || removingIds.has(pass.id)}
                      style={{width: '40px', height: '40px'}}
                      aria-label={t('passesTab.buttons.return')}
                      title={t('passesTab.buttons.return')}
                    >
                      <UndoIcon color="#fff" size="22px" />
                    </button>
                  )}
                  <AnnouncementDelayButton
                    active={Boolean(pass.announceAt)}
                    onClick={() => onOpenDelay?.(pass)}
                    title={t('passesTab.buttons.delay')}
                  />
                  <button 
                    className="trash-button"
                    onClick={() => handleSilentRemove(pass)}
                    disabled={isLoading || removingIds.has(pass.id)}
                    style ={{width: '40px', height: '40px'}}
                    aria-label={t('passesTab.buttons.remove')}
                    title={t('passesTab.buttons.removeTooltip')}
                  >
                    {removingIds.has(pass.id) ? (
                      <svg className="spinner spinner-svg" viewBox="0 0 50 50">
                        <circle cx="25" cy="25" r="20" fill="none" strokeWidth="5"></circle>
                      </svg>
                    ) : (
                      <TrashIcon color="#fff"/>
                    )}
                  </button>
                </div>
              </div>
            );
          }).filter(Boolean)
        ) : (
          <div className="no-items-message">{emptyMessage || t('passesTab.noPasses')}</div>
        )}
      </div>
    </div>
  );
};

export default PassesTab;
