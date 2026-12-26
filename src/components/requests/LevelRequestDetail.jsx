import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-hot-toast';
import { CommentFormatter } from '@/components/misc';
import { CheckmarkIcon, CopyIcon, CrossIcon, DiscordIcon, EditIcon, ShieldIcon, TrashIcon } from '@/components/common/icons';
import { Tooltip } from '@/components/common/display/Tooltip';
import UserAvatar from '@/components/layout/UserAvatar/UserAvatar';
import { userAvatarUrls } from '@/utils/playerAvatarDisplay';
import { useDifficultyContext } from '@/contexts/DifficultyContext';
import { formatAccuracyRatio } from '@/utils/statFormatters';
import { formatCreatorDisplay, ICON_SIZE, selectIconSize } from '@/utils/Utility';
import { hasFlag, permissionFlags } from '@/utils/UserPermissions';
import { LargeTextarea } from '@/components/common/LargeTextarea';
import { PIPELINE_ACTIONS, actionButtonClass, canManageRequestType, curationRequestDiff, isBanAppealRequestType, isEvidenceRequestType, isReportRequestType, reportEvidenceUrls, requestErrorMessage, songRequestLabel, storedRequestIssue, tagRequestDiff, tagRequestTargetIds, userCanOpenAdminLevelEditor, userOwnsPendingRequest } from './levelRequestShared';
import LevelRequestCurationTypes, { LevelRequestCurationDiff } from './LevelRequestCurationTypes';
import LevelRequestScoreTargets from './LevelRequestScoreTargets';
import { LevelRequestCreditDiff } from './LevelRequestInfoFields';
import { LevelRequestTagDiff } from './LevelRequestTags';
import DiscordThreadPingPopup from '@/components/discord/DiscordThreadPingPopup';
import { LevelSelectionPopup } from '@/components/popups/Levels';
import { GalleryInspectPopup } from '@/components/popups/Evidence';
import api from '@/utils/api';
import { routes } from '@/api/routes';
import './levelRequests.css';

const DiffMark = ({ icon, name }) => {
  const src = icon ? selectIconSize(icon, ICON_SIZE.SMALL) : null;
  return (
    <span className="level-requests__diff-mark">
      {src && <img src={src} alt="" />}
      <span>{name || '—'}</span>
    </span>
  );
};

const RequesterClearMeta = ({ request }) => {
  const { t } = useTranslation('pages');
  const { difficulties } = useDifficultyContext();
  const topDiff = request.requester?.topDiff;
  const topIcon = topDiff?.icon
    || (topDiff?.name
      ? difficulties.find((diff) => diff.name?.toLowerCase() === String(topDiff.name).toLowerCase())?.icon
      : null)
    || (topDiff?.id
      ? difficulties.find((diff) => Number(diff.id) === Number(topDiff.id))?.icon
      : null);
  const topSrc = topIcon ? selectIconSize(topIcon, ICON_SIZE.SMALL) : null;
  const cleared = Boolean(request.bestPass);
  const tooltipId = `request-clear-${request.id}`;
  const accuracy = request.bestPass?.accuracy != null ? formatAccuracyRatio(request.bestPass.accuracy) : null;
  const hint = cleared
    ? t('levelRequests.detail.clearedHint', { accuracy: accuracy || '—' })
    : t('levelRequests.detail.neverClearedHint');
  const statusClass = cleared
    ? 'level-requests__clear-status level-requests__clear-status--yes'
    : 'level-requests__clear-status level-requests__clear-status--no';
  const statusLabel = cleared ? t('levelRequests.detail.cleared') : t('levelRequests.detail.uncleared');

  return (
    <div className="level-requests__player-clear">
      <span>{t('levelRequests.detail.topClear')}:</span>
      {topSrc ? (
        <img className="level-requests__player-clear-icon" src={topSrc} alt={topDiff?.name || ''} />
      ) : (
        <span>—</span>
      )}
      <span className="level-requests__player-clear-sep" aria-hidden="true">|</span>
      {cleared && request.bestPass?.id ? (
        <Link
          className={statusClass}
          to={`/passes/${request.bestPass.id}`}
          target="_blank"
          rel="noopener noreferrer"
          data-tooltip-id={tooltipId}
        >
          {statusLabel}
        </Link>
      ) : (
        <span className={statusClass} data-tooltip-id={tooltipId}>{statusLabel}</span>
      )}
      <Tooltip id={tooltipId} place="top" noArrow>{hint}</Tooltip>
    </div>
  );
};

const LevelRequestDetail = ({
  request,
  user,
  mode = 'mine',
  onEdit,
  onEditLevel,
  onWithdraw,
  onNotes,
  onAction,
  onBan,
  onUpdated,
  busy = false,
}) => {
  const { t } = useTranslation('pages');
  const { difficulties, tags: catalogTags } = useDifficultyContext();
  const [decisionAction, setDecisionAction] = useState(null);
  const [choosingChart, setChoosingChart] = useState(false);
  const [rejectNote, setRejectNote] = useState(request.publicNote || '');
  const isReport = isReportRequestType(request.type);
  const isBanAppeal = isBanAppealRequestType(request.type);
  const isEvidence = isEvidenceRequestType(request.type);
  const [threadPrompt, setThreadPrompt] = useState(null);
  const discordThreadTeam = request.type === 'curation' || request.type === 'curation_rerate' ? 'curation' : 'rating';
  const [evidenceGalleryIndex, setEvidenceGalleryIndex] = useState(null);
  const payload = request.payload || {};
  const evidenceUrls = isEvidence ? reportEvidenceUrls(payload) : [];
  const evidenceGallery = evidenceUrls.map((link) => ({ id: link, link }));
  const downloadAttached = payload.kind === 'download' && Boolean(payload.fileId);
  const downloadNeedsChart = downloadAttached && payload.requiresLevelSelection === true && !payload.targetLevel;
  const payloadIssue = (request.status === 'pending' || request.status === 'accepted')
    ? storedRequestIssue(request.type, payload, request.level, catalogTags)
    : null;
  const iconForName = (name) => {
    if (!name) return null;
    return difficulties.find((diff) => diff.name?.toLowerCase() === String(name).toLowerCase())?.icon || null;
  };
  const currentIcon = request.level?.difficulty?.icon || null;
  const ownerView = mode === 'mine';
  const isOwner = Boolean(user?.id && request.requester?.id != null && String(request.requester.id) === String(user.id));
  const pending = request.status === 'pending';
  const canEditRequest = Boolean(onEdit) && userOwnsPendingRequest(user, request);
  const canEditLevel = Boolean(onEditLevel)
    && !ownerView
    && Boolean(request.level?.id)
    && !request.level?.missing
    && userCanOpenAdminLevelEditor(user);
  const manageable = !ownerView && canManageRequestType(user, request.type);
  const availableActions = ownerView
    ? []
    : PIPELINE_ACTIONS.filter((action) => (request.availableActions || []).includes(action));

  useEffect(() => {
    setDecisionAction(null);
    setRejectNote(request.publicNote || '');
    setThreadPrompt(null);
  }, [request.id, request.publicNote]);

  const copyReason = async () => {
    try {
      await navigator.clipboard.writeText(request.reason || '');
      toast.success(t('levelRequests.detail.copied'));
    } catch {
      toast.error(t('levelRequests.detail.copyFailed'));
    }
  };

  const showBan = !ownerView && request.type === 'rerate' && hasFlag(user, permissionFlags.SUPER_ADMIN);
  const requesterName = request.requester?.nickname || request.requester?.username || request.requester?.id;
  const levelTitle = isBanAppeal
    ? requesterName
    : request.level?.missing
      ? `${t('levelRequests.detail.levelMissing')} #${request.level?.id}`
      : [request.level?.song || `#${request.level?.id}`, request.type === 'rerate' ? request.level?.artist : null]
          .filter(Boolean)
          .join(' - ');
  const creatorLine = request.type === 'rerate'
    ? formatCreatorDisplay(request.level)
    : '';
  const showCreators = creatorLine && creatorLine !== 'No credits';

  return (
    <div className="level-requests__detail">
      <span className="level-requests__corner level-requests__corner--id">#{request.id}</span>
      <span className="level-requests__corner level-requests__corner--status">
        {request.lastActor && (
          <>
            {request.lastActor.playerId ? (
              <Link
                className="level-requests__last-actor"
                to={`/profile/${request.lastActor.playerId}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <UserAvatar className="level-requests__avatar" {...userAvatarUrls(request.lastActor)} />
                <span className="level-requests__last-actor-name">{request.lastActor.nickname || request.lastActor.username}</span>
              </Link>
            ) : (
              <span className="level-requests__last-actor">
                <UserAvatar className="level-requests__avatar" {...userAvatarUrls(request.lastActor)} />
                <span className="level-requests__last-actor-name">{request.lastActor.nickname || request.lastActor.username}</span>
              </span>
            )}
            <span className="level-requests__player-clear-sep" aria-hidden="true">|</span>
          </>
        )}
        <span className="level-requests__status-label">{t(`levelRequests.statuses.${request.status}`)}</span>
      </span>
      <section className="level-requests__section">
        <div className="level-requests__headline">
          {currentIcon && (
            <img className="level-requests__diff" src={selectIconSize(currentIcon, ICON_SIZE.MEDIUM)} alt="" />
          )}
          <div className="level-requests__headline-text">
            {/*{<strong>{t(`levelRequests.types.${request.type}`)}</strong>*/}
            <div className="level-requests__level-line">
              <div className="level-requests__level-title">
                {isBanAppeal || request.level?.missing || !request.level?.id ? (
                  <strong>{levelTitle}</strong>
                ) : (
                  <Link to={`/levels/${request.level?.id}`} target="_blank" rel="noopener noreferrer"><strong>{levelTitle}</strong></Link>
                )}
                {(request.type === 'curation' || request.type === 'curation_rerate') && (
                  (request.level?.curationTypeIds || []).length > 0
                    && <LevelRequestCurationTypes ids={request.level.curationTypeIds} variant="icons" />
                )}
              </div>
              {request.type !== 'rerate' && !isBanAppeal && request.level?.artist && <span>{request.level.artist}</span>}
            </div>
            {request.type === 'rerate' && showCreators && (
              <span className="level-requests__creators">{creatorLine}</span>
            )}
            <div className="level-requests__requester-row">
              {request.requester?.playerId ? (
                <Link
                  className="level-requests__requester level-requests__requester-profile"
                  to={`/profile/${request.requester.playerId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <UserAvatar className="level-requests__avatar" {...userAvatarUrls(request.requester)} />
                  <span className="level-requests__requester-name">{request.requester?.nickname || request.requester?.username || request.requester?.id}</span>
                </Link>
              ) : (
                <div className="level-requests__requester">
                  <UserAvatar className="level-requests__avatar" {...userAvatarUrls(request.requester)} />
                  <span className="level-requests__requester-name">{request.requester?.nickname || request.requester?.username || request.requester?.id}</span>
                </div>
              )}
              {showBan && (
                <button
                  type="button"
                  className="level-requests__button level-requests__button--icon"
                  onClick={onBan}
                  aria-label={t('levelRequests.detail.ban')}
                  title={t('levelRequests.detail.ban')}
                >
                  <ShieldIcon size={16} color="currentColor" />
                </button>
              )}
            </div>
            {request.requester?.playerId && !isBanAppeal && (
              <RequesterClearMeta request={request} />
            )}
          </div>
        </div>
      </section>
      {request.type === 'rerate' && (
        <section className="level-requests__section level-requests__facts">
          <div>
            <span>{t('levelRequests.detail.requested')}</span>
            <DiffMark icon={iconForName(payload.requestedRating)} name={payload.requestedRating} />
          </div>
          <div>
            <span>{t('levelRequests.detail.difficultyAtSubmit')}</span>
            <DiffMark icon={iconForName(payload.frozenDiffName)} name={payload.frozenDiffName} />
          </div>
          <div>
            <span>{t('levelRequests.detail.current')}</span>
            <DiffMark icon={currentIcon} name={request.level?.difficulty?.name} />
          </div>
        </section>
      )}
      {request.type === 'rerate' && (
        <LevelRequestScoreTargets payload={payload} level={request.level} />
      )}
      {request.type === 'info_change' && payload.kind && (
        <section className="level-requests__section">
          <strong>{t(`levelRequests.kinds.${payload.kind}`)}</strong>
          {payload.kind === 'credits' && Array.isArray(payload.credits) && (
            <LevelRequestCreditDiff
              level={request.level}
              credits={payload.credits || []}
              team={payload.team ?? null}
            />
          )}
          {payload.kind !== 'credits' && (payload.songName || payload.suffix || payload.artistName || payload.value) && (
            <div className="level-requests__tag-diff-row">
              <span className="level-requests__tag-diff-label">{t('levelRequests.form.changeTo')}</span>
              <span className="level-requests__change-values">
                {payload.kind === 'song'
                  ? songRequestLabel(payload.songName, payload.suffix)
                  : payload.kind === 'artist'
                    ? payload.artistName
                    : payload.kind === 'download' && payload.fileId
                      ? (payload.originalName || payload.value)
                      : payload.value}
              </span>
            </div>
          )}
          {payload.kind === 'download' && payload.fileId && (
            <div className="level-requests__download-file">
              <a className="level-requests__download-link" href={payload.value} target="_blank" rel="noopener noreferrer">
                {t('levelRequests.detail.downloadFile')}
              </a>
              {payload.targetLevel && (
                <span className="level-requests__hint">
                  {t('levelRequests.detail.selectedChart', { chart: payload.targetLevel })}
                </span>
              )}
              {downloadNeedsChart && (
                <span className="level-requests__hint level-requests__hint--issue">
                  {t('levelRequests.detail.chartRequired')}
                </span>
              )}
              {mode === 'mine' && isOwner && pending && downloadNeedsChart && Array.isArray(payload.levelFiles) && (
                <button
                  type="button"
                  className="level-requests__button"
                  onClick={() => setChoosingChart(true)}
                  disabled={busy}
                >
                  {t('levelRequests.detail.chooseChart')}
                </button>
              )}
            </div>
          )}
        </section>
      )}
      {request.type === 'tag' && (
        <section className="level-requests__section">
          <LevelRequestTagDiff
            {...tagRequestDiff(
              tagRequestTargetIds(payload, request.level?.tagIds),
              request.level?.tagIds,
            )}
          />
        </section>
      )}
      {request.type === 'curation_rerate' && (
        <section className="level-requests__section">
          <LevelRequestCurationDiff
            {...curationRequestDiff(payload, request.level?.curationTypeIds)}
          />
        </section>
      )}
      {request.type === 'curation' && (payload.curationTypeIds || []).length > 0 && (
        <section className="level-requests__section">
          <LevelRequestCurationTypes ids={payload.curationTypeIds} variant="display" />
        </section>
      )}
      {isEvidence && (
        <section className="level-requests__section">
          {isReport && (
            <>
              <strong>{t('levelRequests.detail.rule')}</strong>
              <div>{payload.ruleTitle || payload.ruleSlug || t('levelRequests.form.ruleOther')}</div>
            </>
          )}
          {request.type === 'pass_report' && Number(payload.passId) > 0 && (
            <div className="level-requests__tag-diff-row">
              <span className="level-requests__tag-diff-label">{t('levelRequests.detail.reportedPass')}</span>
              <Link to={`/passes/${payload.passId}`} target="_blank" rel="noopener noreferrer">
                #{payload.passId}
                {request.reportedPass?.player?.name ? ` — ${request.reportedPass.player.name}` : ''}
              </Link>
            </div>
          )}
          {evidenceUrls.length > 0 && (
            <>
              <strong>{t('levelRequests.detail.evidence')}</strong>
              <div className="level-requests__evidence-list">
                {evidenceUrls.map((url, index) => (
                  <button
                    key={url}
                    type="button"
                    className="level-requests__evidence-item"
                    onClick={() => setEvidenceGalleryIndex(index)}
                    aria-label={t('levelRequests.detail.evidence')}
                  >
                    <img src={url} alt="" />
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      )}
      {payloadIssue && (
        <span className="level-requests__hint level-requests__hint--issue">{t(`levelRequests.errors.${payloadIssue}`)}</span>
      )}
      {(request.comparisons || []).length > 0 && (
        <section className="level-requests__section">
          <strong>{t('levelRequests.detail.comparisons')}</strong>
          {request.comparisons.map((row) => {
            const credits = formatCreatorDisplay({team: row.team, levelCredits: row.credits});
            const showCredits = credits && credits !== 'No credits';
            return (
              <Link
                className="level-requests__comparison"
                key={row.levelId}
                to={`/levels/${row.levelId}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {row.currentIcon && (
                  <img src={selectIconSize(row.currentIcon, ICON_SIZE.SMALL)} alt={row.currentDiffName || ''} />
                )}
                <span className="level-requests__comparison-main">
                  <span className="level-requests__comparison-song">
                    {row.missing
                      ? `${t('levelRequests.detail.levelMissing')}`
                      : (row.song || `#${row.levelId}`)}
                  </span>
                  {!row.missing && (row.artist || showCredits) && (
                    <span className="level-requests__comparison-artist">
                      {row.artist}
                      {showCredits && <span className="level-requests__comparison-credits">{credits}</span>}
                    </span>
                  )}
                </span>
                <span className="level-requests__comparison-id">#{row.levelId}</span>
              </Link>
            );
          })}
        </section>
      )}
      {request.reason && (
        <section className="level-requests__section">
          <CommentFormatter>{request.reason}</CommentFormatter>
        </section>
      )}
      {(request.publicNote || (!ownerView && (request.internalNote || request.discordPostError))) && (
        <section className="level-requests__section">
          {request.publicNote && (
            <div className="level-requests__note">
              <span className="level-requests__note-label">{t('levelRequests.detail.publicNote')}</span>
              <div className="level-requests__note-content">{request.publicNote}</div>
            </div>
          )}
          {!ownerView && request.internalNote && (
            <div className="level-requests__note">
              <span className="level-requests__note-label">{t('levelRequests.detail.internalNote')}</span>
              <div className="level-requests__note-content">{request.internalNote}</div>
            </div>
          )}
          {!ownerView && request.discordPostError && (
            <div>{t('levelRequests.detail.discordError')}: {request.discordPostError}</div>
          )}
        </section>
      )}
      <div className="level-requests__actions">
        {request.reason && (
          <button type="button" className="level-requests__button" onClick={copyReason}>
            <CopyIcon size={16} color="currentColor" />
            {t('levelRequests.detail.copyReason')}
          </button>
        )}
        {canEditRequest && (
          <button type="button" className="level-requests__button" onClick={onEdit} disabled={busy}>
            <EditIcon size="16px" color="currentColor" />
            {t('levelRequests.detail.edit')}
          </button>
        )}
        {canEditLevel && (
          <button type="button" className="level-requests__button" onClick={onEditLevel} disabled={busy}>
            <EditIcon size="16px" color="currentColor" />
            {t('levelRequests.detail.editLevel')}
          </button>
        )}
        {canEditRequest && Boolean(onWithdraw) && (
          <button type="button" className="level-requests__button" onClick={onWithdraw} disabled={busy}>
            {t('levelRequests.detail.withdraw')}
          </button>
        )}
        {manageable && (
          <button type="button" className="level-requests__button" onClick={onNotes} disabled={busy}>
            {t('levelRequests.detail.notes')}
          </button>
        )}
        {request.type === 'rerate' && request.discordMessageUrl && (
          <a
            className="level-requests__button"
            href={request.discordMessageUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <DiscordIcon size={16} color="currentColor" />
            {t(request.discordThreadClosed ? 'levelRequests.detail.threadClosed' : 'levelRequests.detail.thread')}
          </a>
        )}
        {!decisionAction && availableActions.map((action) => (
          <button
            key={action}
            type="button"
            className={`level-requests__button ${actionButtonClass(action)}`.trim()}
            onClick={() => {
              if (action === 'reject' || (action === 'complete' && isReport) || (isBanAppeal && action === 'accept')) {
                setDecisionAction(action);
                return;
              }
              const opensThreadPrompt = action === 'discord_vote'
                || action === 'retry_discord'
                || action === 'reopen_discord'
                || (action === 'delete_discord' && request.type === 'rerate');
              if (opensThreadPrompt) {
                setThreadPrompt(action);
                return;
              }
              onAction?.(action);
            }}
            disabled={busy || (action === 'accept' && downloadNeedsChart)}
          >
            {(action === 'accept' || action === 'complete' || action === 'add_to_rating') && (
              <CheckmarkIcon size={16} color="currentColor" />
            )}
            {(action === 'discord_vote' || action === 'retry_discord' || action === 'reopen_discord' || (action === 'delete_discord' && request.type === 'rerate')) && (
              <DiscordIcon size={16} color="currentColor" />
            )}
            {action === 'delete_discord' && request.type !== 'rerate' && (
              <TrashIcon size={16} color="currentColor" />
            )}
            {action === 'reject' && (
              <CrossIcon size={16} color="currentColor" />
            )}
            {t(action === 'delete_discord' && request.type === 'rerate'
              ? 'levelRequests.pipeline.close_discord'
              : isBanAppeal && action === 'accept'
                ? 'levelRequests.pipeline.pardon'
                : isBanAppeal && action === 'reject'
                  ? 'levelRequests.pipeline.keepBan'
                  : action === 'accept' && downloadAttached
                    ? 'levelRequests.pipeline.acceptDownload'
                    : action === 'reject' && downloadAttached
                      ? 'levelRequests.pipeline.rejectDownload'
                      : action === 'complete' && isReport
                        ? 'levelRequests.pipeline.confirm'
                        : `levelRequests.pipeline.${action}`)}
          </button>
        ))}
      </div>
      {decisionAction && (
        <div className="level-requests__reject">
          <label className="level-requests__field">
            <span>{t('levelRequests.pipeline.rejectNote')}</span>
            <LargeTextarea
              value={rejectNote}
              onChange={(event) => setRejectNote(event.target.value)}
            />
          </label>
          <div className="level-requests__actions">
            <button
              type="button"
              className={`level-requests__button ${actionButtonClass(decisionAction)}`.trim()}
              onClick={() => onAction?.(decisionAction, { publicNote: rejectNote })}
              disabled={busy}
            >
              {decisionAction === 'reject' ? (
                <CrossIcon size={16} color="currentColor" />
              ) : (
                <CheckmarkIcon size={16} color="currentColor" />
              )}
              {t(isBanAppeal && decisionAction === 'accept'
                ? 'levelRequests.pipeline.pardonConfirm'
                : isBanAppeal && decisionAction === 'reject'
                  ? 'levelRequests.pipeline.keepBanConfirm'
                  : decisionAction === 'complete'
                    ? 'levelRequests.pipeline.confirmConfirm'
                    : (downloadAttached ? 'levelRequests.pipeline.rejectDownloadConfirm' : 'levelRequests.pipeline.rejectConfirm'))}
            </button>
            <button type="button" className="level-requests__button" onClick={() => setDecisionAction(null)} disabled={busy}>
              {t('levelRequests.form.cancel')}
            </button>
          </div>
        </div>
      )}
      {threadPrompt && (
        <DiscordThreadPingPopup
          action={threadPrompt === 'reopen_discord' ? 'reopen' : threadPrompt === 'delete_discord' ? 'close' : 'create'}
          team={discordThreadTeam}
          onClose={() => setThreadPrompt(null)}
          onConfirm={(ping) => {
            const action = threadPrompt;
            setThreadPrompt(null);
            onAction?.(action, {ping});
          }}
        />
      )}
      {evidenceGalleryIndex != null && evidenceGallery.length > 0 && (
        <GalleryInspectPopup
          evidence={evidenceGallery}
          initialIndex={evidenceGalleryIndex}
          onClose={() => setEvidenceGalleryIndex(null)}
          showTitleHeader
        />
      )}
      {choosingChart && Array.isArray(payload.levelFiles) && (
        <LevelSelectionPopup
          isOpen
          levelFiles={payload.levelFiles}
          onSelect={async (selectedLevel) => {
            try {
              const response = await api.post(routes.database.levelRequests.selectLevel(request.id), { selectedLevel });
              setChoosingChart(false);
              toast.success(t('levelRequests.detail.chartChosen'));
              onUpdated?.(response.data?.request);
            } catch (err) {
              toast.error(requestErrorMessage(t, err));
            }
          }}
          onClose={() => setChoosingChart(false)}
        />
      )}
    </div>
  );
};

export default LevelRequestDetail;
