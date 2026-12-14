// tuf-search: #AnnouncementDelayPopup #announcementDelayPopup #SubmitDelaySplit #popups #passes
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PopupShell } from '@/components/common/PopupShell';
import { CloseButton } from '@/components/common/buttons';
import { CustomSelect } from '@/components/common/selectors';
import { TimerIcon } from '@/components/common/icons';
import {
  computeAnnounceAt,
  formatRemainingDuration,
  toDatetimeLocalValue,
  validateAnnounceAt,
} from '@/utils/announcementDelay';
import './announcementdelaypopup.css';

const DEFAULT_STATE = {
  mode: 'hours',
  minutes: '15',
  hours: '1',
  days: '1',
  datetimeLocal: '',
  skipAnnouncement: false,
};

export function AnnouncementDelayPopup({
  isOpen,
  initialSkip = false,
  initialAnnounceAt = null,
  disableSkip = false,
  subject = 'pass',
  onClose,
  onSave,
}) {
  const { t } = useTranslation('components');
  const [form, setForm] = useState(DEFAULT_STATE);

  useEffect(() => {
    if (!isOpen) return;
    setForm({
      mode: initialAnnounceAt ? 'datetime' : 'hours',
      minutes: '15',
      hours: '1',
      days: '1',
      datetimeLocal: toDatetimeLocalValue(initialAnnounceAt),
      skipAnnouncement: disableSkip ? false : !!initialSkip,
    });
  }, [isOpen, initialSkip, initialAnnounceAt, disableSkip]);

  const modeOptions = useMemo(
    () => [
      { value: 'minutes', label: t('announcementDelayPopup.modes.minutes') },
      { value: 'hours', label: t('announcementDelayPopup.modes.hours') },
      { value: 'days', label: t('announcementDelayPopup.modes.days') },
      { value: 'datetime', label: t('announcementDelayPopup.modes.datetime') },
    ],
    [t],
  );

  const announceAt = form.skipAnnouncement
    ? null
    : computeAnnounceAt(form);
  const timeError = form.skipAnnouncement ? null : validateAnnounceAt(announceAt);
  const preview = form.skipAnnouncement
    ? t(
        subject === 'level'
          ? 'announcementDelayPopup.willNotAnnounceLevel'
          : 'announcementDelayPopup.willNotAnnounce',
      )
    : timeError === 'past'
      ? t('announcementDelayPopup.errors.past')
      : timeError === 'max'
        ? t('announcementDelayPopup.errors.max')
        : timeError === 'invalid'
          ? t('announcementDelayPopup.errors.invalid')
          : announceAt
            ? t('announcementDelayPopup.willAnnounceIn', {
                time: formatRemainingDuration(announceAt, t),
              })
            : t('announcementDelayPopup.previewPlaceholder');

  const canSave = form.skipAnnouncement || !timeError;

  if (!isOpen) return null;

  const handleSave = () => {
    if (!canSave) return;
    onSave({
      skipAnnouncement: !!form.skipAnnouncement,
      announceAt: form.skipAnnouncement ? null : announceAt.toISOString(),
    });
  };

  return (
    <PopupShell
      onClose={onClose}
      overlayClassName="announcement-delay-popup"
      panelClassName="announcement-delay-popup__panel"
      ariaLabelledBy="announcement-delay-popup-title"
    >
      <CloseButton
        variant="floating"
        onClick={onClose}
        aria-label={t('announcementDelayPopup.close')}
      />
      <h2 id="announcement-delay-popup-title" className="announcement-delay-popup__title">
        {t('announcementDelayPopup.title')}
      </h2>

      <label className={`announcement-delay-popup__skip${disableSkip ? ' is-muted' : ''}`}>
        <input
          type="checkbox"
          checked={form.skipAnnouncement}
          disabled={disableSkip}
          onChange={(event) =>
            setForm((prev) => ({ ...prev, skipAnnouncement: event.target.checked }))
          }
        />
        <span>{t('announcementDelayPopup.dontAnnounce')}</span>
      </label>
      {disableSkip && (
        <p className="announcement-delay-popup__skip-hint">
          {t('announcementDelayPopup.dontAnnounceHint')}
        </p>
      )}

      <div className={`announcement-delay-popup__fields${form.skipAnnouncement ? ' is-disabled' : ''}`}>
        <CustomSelect
          options={modeOptions}
          value={modeOptions.find((option) => option.value === form.mode) || modeOptions[0]}
          onChange={(option) =>
            setForm((prev) => ({ ...prev, mode: option?.value || 'hours' }))
          }
          isDisabled={form.skipAnnouncement}
          width="100%"
          placeholder={t('announcementDelayPopup.modes.hours')}
        />

        {form.mode === 'minutes' && (
          <label className="announcement-delay-popup__input">
            <span>{t('announcementDelayPopup.minutesLabel')}</span>
            <input
              type="number"
              min="1"
              step="1"
              value={form.minutes}
              disabled={form.skipAnnouncement}
              onChange={(event) => setForm((prev) => ({ ...prev, minutes: event.target.value }))}
            />
          </label>
        )}

        {form.mode === 'hours' && (
          <label className="announcement-delay-popup__input">
            <span>{t('announcementDelayPopup.hoursLabel')}</span>
            <input
              type="number"
              min="1"
              step="1"
              value={form.hours}
              disabled={form.skipAnnouncement}
              onChange={(event) => setForm((prev) => ({ ...prev, hours: event.target.value }))}
            />
          </label>
        )}

        {form.mode === 'days' && (
          <label className="announcement-delay-popup__input">
            <span>{t('announcementDelayPopup.daysLabel')}</span>
            <input
              type="number"
              min="1"
              step="1"
              value={form.days}
              disabled={form.skipAnnouncement}
              onChange={(event) => setForm((prev) => ({ ...prev, days: event.target.value }))}
            />
          </label>
        )}

        {form.mode === 'datetime' && (
          <label className="announcement-delay-popup__input">
            <span>{t('announcementDelayPopup.datetimeLabel')}</span>
            <input
              type="datetime-local"
              value={form.datetimeLocal}
              disabled={form.skipAnnouncement}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, datetimeLocal: event.target.value }))
              }
            />
          </label>
        )}
      </div>

      <p className="announcement-delay-popup__preview">{preview}</p>

      <div className="announcement-delay-popup__actions">
        <button type="button" className="btn-fill-secondary" onClick={onClose}>
          {t('announcementDelayPopup.cancel')}
        </button>
        <button
          type="button"
          className="btn-fill-primary"
          disabled={!canSave}
          onClick={handleSave}
        >
          {t('announcementDelayPopup.save')}
        </button>
      </div>
    </PopupShell>
  );
}

export function AnnouncementDelayButton({
  active = false,
  onClick,
  title,
  ariaLabel,
  className = '',
}) {
  return (
    <button
      type="button"
      className={`announcement-delay-button${active ? ' is-active' : ''}${className ? ` ${className}` : ''}`}
      onClick={onClick}
      title={title}
      aria-label={ariaLabel || title}
    >
      <TimerIcon color="currentColor" size={22} />
    </button>
  );
}

export function SubmitDelaySplit({
  submitLabel,
  submitting = false,
  disabled = false,
  submitType = 'submit',
  submitClassName = 'submit btn-fill-primary alt',
  onSubmitClick,
  delayActive = false,
  delayDisabled = false,
  onDelayClick,
  delayTitle,
  className = '',
}) {
  return (
    <div className={`submit-delay-split${className ? ` ${className}` : ''}`}>
      <button
        type={submitType}
        className={`submit-delay-split__primary ${submitClassName}`}
        disabled={disabled || submitting}
        onClick={onSubmitClick}
      >
        {submitLabel}
      </button>
      <button
        type="button"
        className={`submit-delay-split__secondary btn-fill-primary alt${delayActive ? ' is-active' : ''}`}
        onClick={onDelayClick}
        disabled={delayDisabled || submitting}
        title={delayTitle}
        aria-label={delayTitle}
      >
        <TimerIcon color="currentColor" size={22} />
      </button>
    </div>
  );
}
