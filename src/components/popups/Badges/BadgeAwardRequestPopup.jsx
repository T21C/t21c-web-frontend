import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '@/utils/api';
import { routes } from '@/api/routes';
import { PopupShell } from '@/components/common/PopupShell';
import { CloseButton } from '@/components/common/buttons';
import { CustomSelect } from '@/components/common/selectors';
import { useUnsavedClose } from '@/hooks/useUnsavedClose';
import './badgeAwardRequestPopup.css';

const noneOption = (label) => ({ value: '', label });

const BadgeAwardRequestPopup = ({
  audience,
  ownerId,
  badge,
  request = null,
  onClose,
  onSaved,
}) => {
  const { t } = useTranslation(['pages', 'common']);
  const [passes, setPasses] = useState([]);
  const [passId, setPassId] = useState(request?.passId ? String(request.passId) : '');
  const [videoUrl, setVideoUrl] = useState(request?.videoUrl || '');
  const [reason, setReason] = useState(request?.reason || '');
  const [saving, setSaving] = useState(false);
  const baseline = useMemo(() => ({
    passId: request?.passId ? String(request.passId) : '',
    videoUrl: request?.videoUrl || '',
    reason: request?.reason || '',
  }), [request]);
  const dirty = passId !== baseline.passId || videoUrl !== baseline.videoUrl || reason !== baseline.reason;
  const { requestClose } = useUnsavedClose({ isDirty: dirty && !saving, onClose });

  useEffect(() => {
    let cancelled = false;
    const route = audience === 'creator'
      ? routes.badgesV3.creatorPasses(ownerId)
      : routes.badgesV3.playerPasses(ownerId);
    api.get(route)
      .then((res) => {
        if (!cancelled) setPasses(res.data?.passes ?? []);
      })
      .catch(() => {
        if (!cancelled) setPasses([]);
      });
    return () => {
      cancelled = true;
    };
  }, [audience, ownerId]);

  const passOptions = useMemo(() => {
    const none = noneOption(t('badges.request.noPass', { defaultValue: 'No pass' }));
    const rows = passes.map((pass) => ({
      value: String(pass.id),
      label: `#${pass.id} · ${pass.song || ''} — ${pass.artist || ''}`.trim(),
    }));
    if (passId && !rows.some((row) => row.value === passId)) {
      rows.unshift({ value: passId, label: `#${passId}` });
    }
    return [none, ...rows];
  }, [passId, passes, t]);

  const withdraw = async () => {
    if (!request?.id) return;
    if (!window.confirm(t('badges.request.withdrawConfirm', { defaultValue: 'Withdraw this request?' }))) return;
    setSaving(true);
    try {
      await api.post(routes.badgesV3.withdraw(request.id));
      toast.success(t('badges.request.withdrawn', { defaultValue: 'Request withdrawn' }));
      onSaved?.();
      onClose();
    } catch (error) {
      toast.error(error?.response?.data?.error || t('badges.request.withdrawFailed', { defaultValue: 'Could not withdraw the request' }));
    } finally {
      setSaving(false);
    }
  };

  const submit = async () => {
    if (!reason.trim()) {
      toast.error(t('badges.request.reasonRequired', { defaultValue: 'Add a reason' }));
      return;
    }
    if (!passId && !videoUrl.trim()) {
      toast.error(t('badges.request.evidenceRequired', { defaultValue: 'Choose a pass, a video, or both' }));
      return;
    }
    if (!window.confirm(t('badges.request.confirm', { defaultValue: 'Submit this badge request?' }))) {
      return;
    }
    setSaving(true);
    try {
      const body = {
        definitionId: badge.id,
        passId: passId ? Number(passId) : null,
        videoUrl: videoUrl.trim(),
        reason: reason.trim(),
      };
      if (request?.id) {
        await api.put(routes.badgesV3.request(request.id), body);
        toast.success(t('badges.request.updated', { defaultValue: 'Request updated' }));
      } else {
        const route = audience === 'creator'
          ? routes.badgesV3.creatorRequests(ownerId)
          : routes.badgesV3.playerRequests(ownerId);
        await api.post(route, body);
        toast.success(t('badges.request.submitted', { defaultValue: 'Request submitted' }));
      }
      onSaved?.();
      onClose();
    } catch (error) {
      toast.error(error?.response?.data?.error || t('badges.request.failed', { defaultValue: 'Could not submit the request' }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <PopupShell
      onClose={requestClose}
      overlayClassName="badge-award-request-popup"
      panelClassName="badge-award-request-popup__panel"
      ariaLabelledBy="badge-award-request-title"
    >
      <CloseButton
        variant="floating"
        onClick={requestClose}
        aria-label={t('buttons.close', { ns: 'common', defaultValue: 'Close' })}
      />
      <h2 id="badge-award-request-title">
        {t('badges.request.title', { name: badge.name, defaultValue: 'Request {{name}}' })}
      </h2>
      <p className="badge-award-request-popup__hint">
        {t('badges.request.hint', { defaultValue: 'Choose a pass, a separate video, or both. The clear video needs to show a webcam.' })}
      </p>
      <div className="form-group">
        <CustomSelect
          label={t('badges.request.pass', { defaultValue: 'Pass' })}
          options={passOptions}
          value={passOptions.find((option) => option.value === passId) ?? passOptions[0]}
          onChange={(option) => setPassId(option?.value || '')}
          width="100%"
          isSearchable
        />
      </div>
      <div className="form-group">
        <label htmlFor="badge-award-video">{t('badges.request.video', { defaultValue: 'Video URL' })}</label>
        <input
          id="badge-award-video"
          type="url"
          value={videoUrl}
          onChange={(event) => setVideoUrl(event.target.value)}
          placeholder="https://"
        />
      </div>
      <div className="form-group">
        <label htmlFor="badge-award-reason">{t('badges.request.reason', { defaultValue: 'Reason' })}</label>
        <textarea
          id="badge-award-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={5}
          required
        />
      </div>
      <div className="modal-actions">
        {request?.id && (
          <button type="button" className="btn-fill-ghost" onClick={withdraw} disabled={saving}>
            {t('badges.request.withdraw', { defaultValue: 'Withdraw' })}
          </button>
        )}
        <div className="badge-award-request-popup__footer-end">
          <button type="button" className="btn-fill-ghost" onClick={requestClose} disabled={saving}>
            {t('buttons.cancel', { ns: 'common', defaultValue: 'Cancel' })}
          </button>
          <button type="button" className="btn-fill-primary" onClick={submit} disabled={saving}>
            {request?.id
              ? t('badges.request.save', { defaultValue: 'Save request' })
              : t('badges.request.submit', { defaultValue: 'Submit request' })}
          </button>
        </div>
      </div>
    </PopupShell>
  );
};

export default BadgeAwardRequestPopup;
