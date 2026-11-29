import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '@/utils/api';
import { routes } from '@/api/routes';
import { PopupShell } from '@/components/common/PopupShell';
import { CloseButton } from '@/components/common/buttons';
import { CustomSelect, PlayerInput } from '@/components/common/selectors';
import { CheckmarkIcon, CrossIcon } from '@/components/common/icons';
import { LargeTextarea } from '@/components/common/LargeTextarea';
import { useUnsavedClose } from '@/hooks/useUnsavedClose';
import {
  getLocalVideoPreview,
  getPrimaryVideoLink,
  getVideoEmbedModifierClass,
  getVideoIframeReferrerPolicy,
  getVideoIframeScrolling,
} from '@/utils/videoLink';
import '@/components/requests/levelRequests.css';
import './badgeAwardManagePopup.css';

const STATUSES = ['pending', 'approved', 'rejected', 'withdrawn'];
const AUDIENCES = ['player', 'creator'];

const noneOption = (label) => ({ value: '', label });

const isManualBadge = (row) => row?.grantMode === 'manualLock' && row?.enabled !== false;

const descriptionFromDefinition = (row) => (
  typeof row?.display?.description === 'string' ? row.display.description.trim() : ''
);

const BadgeAwardManagePopup = ({
  request = null,
  definitions = [],
  onClose,
  onSaved,
}) => {
  const { t } = useTranslation(['pages', 'common']);
  const granting = !request?.id;
  const [ownerType, setOwnerType] = useState(request?.ownerType || 'player');
  const [ownerId, setOwnerId] = useState(request?.ownerId ? String(request.ownerId) : '');
  const [playerName, setPlayerName] = useState(request?.ownerType === 'player' ? (request?.ownerName || '') : '');
  const [creatorQuery, setCreatorQuery] = useState('');
  const [creators, setCreators] = useState(
    request?.ownerType === 'creator' && request?.ownerId
      ? [{ id: request.ownerId, name: request.ownerName }]
      : [],
  );
  const [definitionId, setDefinitionId] = useState(request?.definitionId ? String(request.definitionId) : '');
  const [status, setStatus] = useState(request?.status || 'approved');
  const [passId, setPassId] = useState(request?.passId ? String(request.passId) : '');
  const [videoUrl, setVideoUrl] = useState(request?.videoUrl || '');
  const [reason, setReason] = useState(request?.reason || '');
  const [publicNote, setPublicNote] = useState(request?.publicNote || '');
  const [internalNote, setInternalNote] = useState(request?.internalNote || '');
  const [passes, setPasses] = useState(request?.pass ? [request.pass] : []);
  const [saving, setSaving] = useState(false);

  const baseline = useMemo(() => ({
    ownerType: request?.ownerType || 'player',
    ownerId: request?.ownerId ? String(request.ownerId) : '',
    definitionId: request?.definitionId ? String(request.definitionId) : '',
    status: request?.status || 'approved',
    passId: request?.passId ? String(request.passId) : '',
    videoUrl: request?.videoUrl || '',
    reason: request?.reason || '',
    publicNote: request?.publicNote || '',
    internalNote: request?.internalNote || '',
  }), [request]);

  const dirty = ownerType !== baseline.ownerType
    || ownerId !== baseline.ownerId
    || definitionId !== baseline.definitionId
    || status !== baseline.status
    || passId !== baseline.passId
    || videoUrl !== baseline.videoUrl
    || reason !== baseline.reason
    || publicNote !== baseline.publicNote
    || internalNote !== baseline.internalNote;

  const { requestClose } = useUnsavedClose({ isDirty: dirty && !saving, onClose });

  const selectedDefinition = useMemo(
    () => definitions.find((row) => String(row.id) === String(definitionId)) || null,
    [definitionId, definitions],
  );
  const badgeDescription = descriptionFromDefinition(selectedDefinition)
    || (typeof request?.badgeDescription === 'string' ? request.badgeDescription.trim() : '');

  const statusOptions = useMemo(() => STATUSES.map((value) => ({
    value,
    label: t(`badges.admin.status${value[0].toUpperCase()}${value.slice(1)}`, { defaultValue: value }),
  })), [t]);

  const audienceOptions = useMemo(() => AUDIENCES.map((value) => ({
    value,
    label: t(`badges.admin.filter${value[0].toUpperCase()}${value.slice(1)}`, { defaultValue: value }),
  })), [t]);

  const badgeOptions = useMemo(() => {
    const rows = definitions
      .filter((row) => isManualBadge(row) && row.audience === ownerType)
      .map((row) => ({ value: String(row.id), label: row.name || `#${row.id}` }));
    if (definitionId && !rows.some((row) => row.value === definitionId)) {
      rows.unshift({
        value: definitionId,
        label: request?.badgeName || `#${definitionId}`,
      });
    }
    return rows;
  }, [definitionId, definitions, ownerType, request?.badgeName]);

  const creatorOptions = useMemo(() => {
    const rows = creators.map((creator) => ({
      value: String(creator.id),
      label: creator.name || `#${creator.id}`,
    }));
    if (ownerId && ownerType === 'creator' && !rows.some((row) => row.value === ownerId)) {
      rows.unshift({ value: ownerId, label: request?.ownerName || `#${ownerId}` });
    }
    return rows;
  }, [creators, ownerId, ownerType, request?.ownerName]);

  const passOptions = useMemo(() => {
    const none = noneOption(t('badges.request.noPass', { defaultValue: 'No pass' }));
    const rows = passes.map((pass) => {
      const song = pass.song || pass.level?.song || '';
      const artist = pass.artist || pass.level?.artist || '';
      return {
        value: String(pass.id),
        label: `#${pass.id} · ${song} — ${artist}`.trim(),
      };
    });
    if (passId && !rows.some((row) => row.value === passId)) {
      rows.unshift({ value: passId, label: `#${passId}` });
    }
    return [none, ...rows];
  }, [passId, passes, t]);

  useEffect(() => {
    if (!granting) return;
    setDefinitionId((current) => (
      badgeOptions.some((row) => row.value === current) ? current : ''
    ));
  }, [badgeOptions, granting]);

  useEffect(() => {
    const id = Number(ownerId);
    if (!Number.isInteger(id) || id <= 0) {
      setPasses([]);
      return undefined;
    }
    let cancelled = false;
    api.get(routes.admin.badges.reviewPasses(), {
      params: { ownerType, ownerId: id },
    })
      .then((res) => {
        if (!cancelled) setPasses(res.data?.passes ?? []);
      })
      .catch(() => {
        if (!cancelled) setPasses([]);
      });
    return () => {
      cancelled = true;
    };
  }, [ownerId, ownerType]);

  useEffect(() => {
    if (ownerType !== 'creator' || !granting) return undefined;
    const needle = creatorQuery.trim();
    if (needle.length < 1) return undefined;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          page: '1',
          limit: '20',
          search: needle,
          sort: 'NAME_ASC',
        });
        const res = await api.get(`${routes.database.creators.root()}?${params}`);
        if (!cancelled) setCreators(res.data?.results ?? []);
      } catch {
        if (!cancelled) setCreators([]);
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [creatorQuery, granting, ownerType]);

  const embedUrl = videoUrl.trim()
    || request?.embedUrl
    || request?.videoUrl
    || passes.find((pass) => String(pass.id) === passId)?.videoLink
    || request?.pass?.videoLink
    || '';
  const preview = getLocalVideoPreview(embedUrl);

  const payload = () => ({
    ownerType,
    ownerId: ownerId ? Number(ownerId) : null,
    definitionId: definitionId ? Number(definitionId) : null,
    passId: passId ? Number(passId) : null,
    videoUrl: videoUrl.trim(),
    reason: reason.trim(),
    publicNote,
    internalNote,
    decision: status,
  });

  const save = async (nextStatus = status) => {
    if (granting && !ownerId) {
      toast.error(t('badges.admin.pickOwner', { defaultValue: 'Choose who receives the badge' }));
      return;
    }
    if (granting && !definitionId) {
      toast.error(t('badges.admin.pickBadge', { defaultValue: 'Choose a badge' }));
      return;
    }
    const previous = request?.status || '';
    if (previous === 'approved' && nextStatus !== 'approved'
      && !window.confirm(t('badges.admin.undoConfirm', {
        defaultValue: 'This will remove one award from this owner. Continue?',
      }))) {
      return;
    }
    if (granting && nextStatus === 'approved'
      && !window.confirm(t('badges.admin.grantConfirm', { defaultValue: 'Grant this badge now?' }))) {
      return;
    }
    setSaving(true);
    try {
      const body = { ...payload(), decision: nextStatus };
      const response = granting
        ? await api.post(routes.admin.badges.reviews(), body)
        : await api.post(routes.admin.badges.reviewDecision(request.id), body);
      toast.success(granting
        ? t('badges.admin.granted', { defaultValue: 'Badge granted' })
        : t('badges.admin.reviewSaved'));
      onSaved?.(response.data?.review || null);
      onClose();
    } catch (error) {
      toast.error(error?.response?.data?.error || (
        granting
          ? t('badges.admin.grantFailed', { defaultValue: 'Could not grant the badge' })
          : t('badges.admin.reviewFailed')
      ));
    } finally {
      setSaving(false);
    }
  };

  return (
    <PopupShell
      onClose={requestClose}
      panelClassName="level-requests level-requests__popup level-requests__popup--award badge-award-manage"
      ariaLabelledBy="badge-award-manage-title"
    >
      <CloseButton
        variant="floating"
        onClick={requestClose}
        aria-label={t('buttons.close', { ns: 'common', defaultValue: 'Close' })}
      />
      <h2 id="badge-award-manage-title">
        {granting
          ? t('badges.admin.grantTitle', { defaultValue: 'Grant badge' })
          : t('badges.admin.manageTitle', { id: request.id, defaultValue: 'Request #{{id}}' })}
      </h2>
      <div className={`badge-award-manage__embed ${getVideoEmbedModifierClass(embedUrl)}`.trim()}>
        {preview ? (
          <iframe
            src={preview.embed}
            title={request?.badgeName || t('badges.admin.grantTitle', { defaultValue: 'Grant badge' })}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy={getVideoIframeReferrerPolicy(embedUrl)}
            scrolling={getVideoIframeScrolling(embedUrl)}
            allowFullScreen
          />
        ) : embedUrl ? (
          <a
            className="badge-award-manage__embed-fallback"
            href={getPrimaryVideoLink(embedUrl)}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t('badges.admin.watchVideo', { defaultValue: 'Open video' })}
          </a>
        ) : (
          <span className="badge-award-manage__embed-fallback">
            {t('badges.admin.noVideo', { defaultValue: 'No video' })}
          </span>
        )}
      </div>
      <section className="badge-award-manage__section">
        <h3>{t('badges.admin.sectionAward', { defaultValue: 'Award' })}</h3>
        {!granting && (
          <dl className="badge-award-manage__facts">
            <div>
              <dt>{t('badges.admin.badge', { defaultValue: 'Badge' })}</dt>
              <dd>{request.badgeName}</dd>
              {badgeDescription && (
                <p className="badge-award-manage__description">{badgeDescription}</p>
              )}
            </div>
            <div>
              <dt>{t('badges.admin.owner', { defaultValue: 'Owner' })}</dt>
              <dd>{request.ownerName} · {request.ownerType}</dd>
            </div>
            <div>
              <dt>{t('badges.admin.requester', { defaultValue: 'Requester' })}</dt>
              <dd>{request.requesterName}</dd>
            </div>
          </dl>
        )}
        {granting && (
          <>
            <div className="badge-award-manage__row">
              <CustomSelect
                label={t('badges.admin.ownerType', { defaultValue: 'Audience' })}
                options={audienceOptions}
                value={audienceOptions.find((option) => option.value === ownerType) || audienceOptions[0]}
                onChange={(option) => {
                  const next = option?.value || 'player';
                  setOwnerType(next);
                  setOwnerId('');
                  setPlayerName('');
                  setCreatorQuery('');
                  setCreators([]);
                  setPassId('');
                }}
                width="100%"
                isSearchable={false}
              />
              {ownerType === 'player' ? (
                <label className="level-requests__field">
                  <span>{t('badges.admin.owner', { defaultValue: 'Owner' })}</span>
                  <PlayerInput
                    value={playerName}
                    onChange={(name) => {
                      setPlayerName(name);
                      setOwnerId('');
                      setPassId('');
                    }}
                    onSelect={(player) => {
                      setPlayerName(player.name || '');
                      setOwnerId(player.id ? String(player.id) : '');
                    }}
                    allowCreatePlayer={false}
                  />
                </label>
              ) : (
                <CustomSelect
                  label={t('badges.admin.creatorSearch', { defaultValue: 'Creator' })}
                  options={creatorOptions}
                  value={creatorOptions.find((option) => option.value === ownerId) || null}
                  onChange={(option) => {
                    setOwnerId(option?.value || '');
                    setPassId('');
                  }}
                  onInputChange={(input, meta) => {
                    if (meta?.action === 'input-change') setCreatorQuery(input);
                  }}
                  placeholder={t('badges.admin.creatorPlaceholder', { defaultValue: 'Search creators' })}
                  noOptionsMessage={() => t('badges.admin.noCreators', { defaultValue: 'No creators found' })}
                  width="100%"
                  isSearchable
                  isClearable
                  filterOption={() => true}
                />
              )}
            </div>
            <div className="badge-award-manage__badge-field">
              <CustomSelect
                label={t('badges.admin.badge', { defaultValue: 'Badge' })}
                options={badgeOptions}
                value={badgeOptions.find((option) => option.value === definitionId) || null}
                onChange={(option) => setDefinitionId(option?.value || '')}
                placeholder={t('badges.admin.pickBadge', { defaultValue: 'Choose a badge' })}
                noOptionsMessage={() => t('badges.admin.noManualBadges', { defaultValue: 'No manual badges for this audience.' })}
                width="100%"
                isSearchable
              />
              {badgeDescription && (
                <p className="badge-award-manage__description">{badgeDescription}</p>
              )}
            </div>
          </>
        )}
      </section>
      <section className="badge-award-manage__section">
        <h3>{t('badges.admin.sectionEvidence', { defaultValue: 'Evidence' })}</h3>
        <div className="badge-award-manage__row">
          <CustomSelect
            label={t('badges.request.pass', { defaultValue: 'Pass' })}
            options={passOptions}
            value={passOptions.find((option) => option.value === passId) ?? passOptions[0]}
            onChange={(option) => setPassId(option?.value || '')}
            width="100%"
            isSearchable
          />
          <label className="level-requests__field">
            <span>{t('badges.request.video', { defaultValue: 'Video URL' })}</span>
            <input
              type="url"
              value={videoUrl}
              onChange={(event) => setVideoUrl(event.target.value)}
              placeholder="https://"
            />
          </label>
        </div>
      </section>
      <section className="badge-award-manage__section">
        <h3>{t('badges.admin.sectionDecision', { defaultValue: 'Decision' })}</h3>
        <CustomSelect
          label={t('badges.admin.reviewStatus', { defaultValue: 'Status' })}
          options={statusOptions}
          value={statusOptions.find((option) => option.value === status) || statusOptions[0]}
          onChange={(option) => setStatus(option?.value || 'pending')}
          width="100%"
          isSearchable={false}
        />
        <label className="level-requests__field">
          <span>{t('badges.request.reason', { defaultValue: 'Reason' })}</span>
          <LargeTextarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
          />
        </label>
        <div className="badge-award-manage__row">
          <label className="level-requests__field">
            <span>{t('badges.admin.publicNote', { defaultValue: 'Public note' })}</span>
            <LargeTextarea
              value={publicNote}
              onChange={(event) => setPublicNote(event.target.value)}
              rows={3}
            />
          </label>
          <label className="level-requests__field">
            <span>{t('badges.admin.internalNote', { defaultValue: 'Internal note' })}</span>
            <LargeTextarea
              value={internalNote}
              onChange={(event) => setInternalNote(event.target.value)}
              rows={3}
            />
          </label>
        </div>
      </section>
      <div className="badge-award-manage__actions">
        {!granting && status !== 'approved' && (
          <button
            type="button"
            className="level-requests__button level-requests__button--primary"
            onClick={() => save('approved')}
            disabled={saving}
          >
            <CheckmarkIcon size={16} color="currentColor" />
            {t('badges.admin.approve')}
          </button>
        )}
        {!granting && status !== 'rejected' && (
          <button
            type="button"
            className="level-requests__button level-requests__button--danger"
            onClick={() => save('rejected')}
            disabled={saving}
          >
            <CrossIcon size={16} color="currentColor" />
            {t('badges.admin.reject')}
          </button>
        )}
        {!granting && status !== 'pending' && (
          <button
            type="button"
            className="level-requests__button"
            onClick={() => save('pending')}
            disabled={saving}
          >
            {t('badges.admin.reopen', { defaultValue: 'Reopen' })}
          </button>
        )}
        <div className="badge-award-manage__actions-end">
          <button type="button" className="level-requests__button" onClick={requestClose} disabled={saving}>
            {t('buttons.cancel', { ns: 'common', defaultValue: 'Cancel' })}
          </button>
          <button
            type="button"
            className="level-requests__button level-requests__button--primary"
            onClick={() => save()}
            disabled={saving}
          >
            {granting
              ? t('badges.admin.grantBadge', { defaultValue: 'Grant badge' })
              : t('badges.admin.saveDecision', { defaultValue: 'Save' })}
          </button>
        </div>
      </div>
    </PopupShell>
  );
};

export default BadgeAwardManagePopup;
