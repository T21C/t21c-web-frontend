// tuf-search: #PassCoreForm #passCoreForm #cores
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useDomFieldSync } from '@/hooks/useDomFieldSync';
import { Tooltip } from '@/components/common/display/Tooltip';
import i18next from 'i18next';
import { formatDate } from '@/utils/Utility';
import { CustomSelect } from '@/components/common/selectors';
import {
  ADOFAI_VERSION,
  ADOFAI_VERSION_SELECT_VALUES,
  canUseXPerfectMode,
  visualAdofaiVersion,
  parseAdofaiVersion,
} from '@/utils/adofaiVersion';
import { applyMidspinPerfectDecrement, willApplyMidspinDecrement } from '@/utils/midspinPerfectDecrement';
import { applyDerivedPerfects } from '@/utils/CalcAcc';
import { formToScoringJudgements } from '@/utils/ParseJudgements';
import { getEffectiveTilecount } from '@/utils/passJudgementHitCount';
import './PassCoreForm.css';
import { JudgementInputs } from './JudgementInputs';
import { getBilibiliCoverUrl } from '@/utils/bilibiliCover';
import { getDouyinCoverUrl } from '@/utils/douyinCover';
import { getVideoEmbedModifierClass, getVideoIframeReferrerPolicy, getVideoIframeScrolling } from '@/utils/videoLink';
import { YoutubeVideoPicker } from '@/components/common/cores/YoutubeVideoPicker/YoutubeVideoPicker';

export const PASS_CORE_COPY = {
  submit: {
    ns: 'pages',
    title: 'passSubmission.title',
    thumbnailInfo: 'passSubmission.thumbnailInfo',
    levelIdPlaceholder: 'passSubmission.submInfo.levelId',
    levelSongPlaceholder: 'passSubmission.levelInfo.song',
    levelArtistPlaceholder: 'passSubmission.levelInfo.artist',
    levelCharterPlaceholder: 'passSubmission.levelInfo.charter',
    levelFetchingInput: 'passSubmission.levelFetching.input',
    levelFetchingFetching: 'passSubmission.levelFetching.fetching',
    levelFetchingGoto: 'passSubmission.levelFetching.goto',
    levelFetchingNotFound: 'passSubmission.levelFetching.notfound',
    videoLinkPlaceholder: 'passSubmission.videoInfo.videoLink',
    videoTitleLabel: 'passSubmission.videoInfo.title',
    videoChannelLabel: 'passSubmission.videoInfo.channel',
    videoTimestampLabel: 'passSubmission.videoInfo.timestamp',
    videoNoLink: 'passSubmission.videoInfo.nolink',
    videoLinkResolving: 'passSubmission.videoInfo.resolving',
    videoLinkResolved: 'passSubmission.videoInfo.linkResolved',
    speedPlaceholder: 'passSubmission.submInfo.speed',
    keyCountPlaceholder: 'passSubmission.submInfo.keyCount',
    keyCountTooltip: 'passSubmission.keyCountTooltip',
    feelingPlaceholder: 'passSubmission.submInfo.feelDiff',
    feelingTooltip: 'passSubmission.feelingTooltip',
    detailsLabel: 'passSubmission.submInfo.details',
    detailsPlaceholder: 'passSubmission.submInfo.detailsPlaceholder',
    expectedPlaceholder: 'passSubmission.submInfo.expectedDiff',
    expectedTooltip: 'passSubmission.expectedTooltip',
    holdLabel: 'passSubmission.submInfo.nohold',
    holdTooltip: 'passSubmission.holdTooltip',
    adofaiVersionLabel: 'passSubmission.submInfo.adofaiVersion',
    adofaiVersionTooltip: 'passSubmission.adofaiVersionTooltip',
    adofaiVersionLatest: 'passSubmission.adofaiVersion.latest',
    adofaiVersionPre340: 'passSubmission.adofaiVersion.pre340',
    adofaiVersionV2: 'passSubmission.adofaiVersion.v2',
    xPerfectLabel: 'passSubmission.submInfo.isXPerfectMode',
    xPerfectTooltip: 'passSubmission.xPerfectTooltip',
    ePerfect: 'passSubmission.judgements.ePerfect',
    perfectMinus: 'passSubmission.judgements.perfectMinus',
    perfect: 'passSubmission.judgements.perfect',
    xPerfectJudgement: 'passSubmission.judgements.xPerfect',
    perfectPlus: 'passSubmission.judgements.perfectPlus',
    lPerfect: 'passSubmission.judgements.lPerfect',
    tooEarly: 'passSubmission.judgements.tooearly',
    early: 'passSubmission.judgements.early',
    late: 'passSubmission.judgements.late',
    fillRemainder: 'passSubmission.judgements.fillRemainder',
    fillRemainingZero: 'passSubmission.judgements.fillRemainingZero',
    purePerfect: 'passSubmission.judgements.purePerfect',
    purePerfectTooltip: 'passSubmission.judgements.purePerfectTooltip',
    pureXPerfectTooltip: 'passSubmission.judgements.pureXPerfectTooltip',
    combinePerfectsTooltip: 'passSubmission.judgements.combinePerfectsTooltip',
    accPrefix: 'passSubmission.acc',
    scorePrefix: 'passSubmission.scoreCalc',
    scoreNeedId: 'passSubmission.score.needId',
    scoreNeedJudg: 'passSubmission.score.needJudg',
    scoreNeedInfo: 'passSubmission.score.needInfo',
    scoreNoInfo: 'passSubmission.score.noInfo',
  },
  calculator: {
    ns: 'pages',
    title: 'passSubmission.calculator.title',
    thumbnailInfo: 'passSubmission.calculator.thumbnailInfo',
    levelIdPlaceholder: 'passSubmission.submInfo.levelId',
    levelSongPlaceholder: 'passSubmission.levelInfo.song',
    levelArtistPlaceholder: 'passSubmission.levelInfo.artist',
    levelCharterPlaceholder: 'passSubmission.levelInfo.charter',
    levelFetchingInput: 'passSubmission.levelFetching.input',
    levelFetchingFetching: 'passSubmission.levelFetching.fetching',
    levelFetchingGoto: 'passSubmission.levelFetching.goto',
    levelFetchingNotFound: 'passSubmission.levelFetching.notfound',
    videoLinkPlaceholder: 'passSubmission.videoInfo.videoLink',
    videoTitleLabel: 'passSubmission.videoInfo.title',
    videoChannelLabel: 'passSubmission.videoInfo.channel',
    videoTimestampLabel: 'passSubmission.videoInfo.timestamp',
    videoNoLink: 'passSubmission.videoInfo.nolink',
    videoLinkResolving: 'passSubmission.videoInfo.resolving',
    videoLinkResolved: 'passSubmission.videoInfo.linkResolved',
    speedPlaceholder: 'passSubmission.submInfo.speed',
    keyCountPlaceholder: 'passSubmission.submInfo.keyCount',
    keyCountTooltip: 'passSubmission.keyCountTooltip',
    feelingPlaceholder: 'passSubmission.submInfo.feelDiff',
    feelingTooltip: 'passSubmission.feelingTooltip',
    expectedPlaceholder: 'passSubmission.submInfo.expectedDiff',
    expectedTooltip: 'passSubmission.expectedTooltip',
    holdLabel: 'passSubmission.submInfo.nohold',
    holdTooltip: 'passSubmission.holdTooltip',
    adofaiVersionLabel: 'passSubmission.submInfo.adofaiVersion',
    adofaiVersionTooltip: 'passSubmission.adofaiVersionTooltip',
    adofaiVersionLatest: 'passSubmission.adofaiVersion.latest',
    adofaiVersionPre340: 'passSubmission.adofaiVersion.pre340',
    adofaiVersionV2: 'passSubmission.adofaiVersion.v2',
    xPerfectLabel: 'passSubmission.submInfo.isXPerfectMode',
    xPerfectTooltip: 'passSubmission.xPerfectTooltip',
    ePerfect: 'passSubmission.judgements.ePerfect',
    perfectMinus: 'passSubmission.judgements.perfectMinus',
    perfect: 'passSubmission.judgements.perfect',
    xPerfectJudgement: 'passSubmission.judgements.xPerfect',
    perfectPlus: 'passSubmission.judgements.perfectPlus',
    lPerfect: 'passSubmission.judgements.lPerfect',
    tooEarly: 'passSubmission.judgements.tooearly',
    early: 'passSubmission.judgements.early',
    late: 'passSubmission.judgements.late',
    fillRemainder: 'passSubmission.judgements.fillRemainder',
    fillRemainingZero: 'passSubmission.judgements.fillRemainingZero',
    purePerfect: 'passSubmission.judgements.purePerfect',
    purePerfectTooltip: 'passSubmission.judgements.purePerfectTooltip',
    pureXPerfectTooltip: 'passSubmission.judgements.pureXPerfectTooltip',
    combinePerfectsTooltip: 'passSubmission.judgements.combinePerfectsTooltip',
    accPrefix: 'passSubmission.acc',
    scorePrefix: 'passSubmission.scoreCalc',
    scoreNeedId: 'passSubmission.calculator.score.needLevelOrSandbox',
    scoreNeedJudg: 'passSubmission.score.needJudg',
    scoreNeedInfo: 'passSubmission.score.needInfo',
    scoreNoInfo: 'passSubmission.score.noInfo',
  },
  edit: {
    ns: 'components',
    title: 'passPopups.edit.title',
    thumbnailInfo: 'passPopups.edit.thumbnailInfo',
    levelIdPlaceholder: 'passPopups.edit.form.submInfo.levelId',
    levelSongPlaceholder: 'passPopups.edit.form.levelInfo.song',
    levelArtistPlaceholder: 'passPopups.edit.form.levelInfo.artist',
    levelCharterPlaceholder: 'passPopups.edit.form.levelInfo.charter',
    levelFetchingInput: 'passPopups.edit.form.levelFetching.input',
    levelFetchingFetching: 'passPopups.edit.form.levelFetching.fetching',
    levelFetchingGoto: 'passPopups.edit.form.levelFetching.goto',
    levelFetchingNotFound: 'passPopups.edit.form.levelFetching.notfound',
    videoLinkPlaceholder: 'passPopups.edit.form.videoInfo.videoLink',
    videoTitleLabel: 'passPopups.edit.form.videoInfo.title',
    videoChannelLabel: 'passPopups.edit.form.videoInfo.channel',
    videoTimestampLabel: 'passPopups.edit.form.videoInfo.timestamp',
    videoNoLink: 'passPopups.edit.form.videoInfo.nolink',
    videoLinkResolving: 'passPopups.edit.form.videoInfo.resolving',
    videoLinkResolved: 'passPopups.edit.form.videoInfo.linkResolved',
    speedPlaceholder: 'passPopups.edit.form.submInfo.speed',
    keyCountPlaceholder: 'passPopups.edit.form.submInfo.keyCount',
    keyCountTooltip: 'passPopups.edit.keyCountTooltip',
    feelingPlaceholder: 'passPopups.edit.form.submInfo.feelDiff',
    feelingTooltip: 'passPopups.edit.feelingTooltip',
    detailsLabel: 'passPopups.edit.form.submInfo.details',
    detailsPlaceholder: 'passPopups.edit.form.submInfo.detailsPlaceholder',
    expectedPlaceholder: 'passPopups.edit.form.submInfo.expectedDiff',
    expectedTooltip: 'passPopups.edit.expectedTooltip',
    holdLabel: 'passPopups.edit.form.submInfo.nohold',
    holdTooltip: 'passPopups.edit.holdTooltip',
    adofaiVersionLabel: 'passPopups.edit.form.submInfo.adofaiVersion',
    adofaiVersionTooltip: 'passPopups.edit.adofaiVersionTooltip',
    adofaiVersionLatest: 'passPopups.edit.form.adofaiVersion.latest',
    adofaiVersionPre340: 'passPopups.edit.form.adofaiVersion.pre340',
    adofaiVersionV2: 'passPopups.edit.form.adofaiVersion.v2',
    xPerfectLabel: 'passPopups.edit.form.submInfo.isXPerfectMode',
    xPerfectTooltip: 'passPopups.edit.xPerfectTooltip',
    ePerfect: 'passPopups.edit.form.judgements.ePerfect',
    perfectMinus: 'passPopups.edit.form.judgements.perfectMinus',
    perfect: 'passPopups.edit.form.judgements.perfect',
    xPerfectJudgement: 'passPopups.edit.form.judgements.xPerfect',
    perfectPlus: 'passPopups.edit.form.judgements.perfectPlus',
    lPerfect: 'passPopups.edit.form.judgements.lPerfect',
    tooEarly: 'passPopups.edit.form.judgements.tooearly',
    early: 'passPopups.edit.form.judgements.early',
    late: 'passPopups.edit.form.judgements.late',
    fillRemainder: 'passPopups.edit.form.judgements.fillRemainder',
    fillRemainingZero: 'passPopups.edit.form.judgements.fillRemainingZero',
    purePerfect: 'passPopups.edit.form.judgements.purePerfect',
    purePerfectTooltip: 'passPopups.edit.form.judgements.purePerfectTooltip',
    pureXPerfectTooltip: 'passPopups.edit.form.judgements.pureXPerfectTooltip',
    combinePerfectsTooltip: 'passPopups.edit.form.judgements.combinePerfectsTooltip',
    accPrefix: 'passPopups.edit.acc',
    scorePrefix: 'passPopups.edit.scoreCalc',
    scoreNeedId: 'passPopups.edit.form.score.needId',
    scoreNeedJudg: 'passPopups.edit.form.score.needJudg',
    scoreNeedInfo: 'passPopups.edit.form.score.needInfo',
    scoreNoInfo: 'passPopups.edit.form.score.noInfo',
  },
};

export function getPassCoreCopy(mode) {
  return PASS_CORE_COPY[mode] || PASS_CORE_COPY.submit;
}

export function PassCoreForm({
  mode,
  placeholderImage,
  form,
  isFormValidDisplay,
  isValidSpeed,
  isValidFeelingRating,
  isValidExpectedRating,
  isValidKeyCount,
  isValidTimestamp,
  submitAttempt,
  isFormValid,
  holdCheckboxVisibility,
  level,
  levelLoading,
  videoDetail,
  videoLinkResolving = false,
  accuracy,
  score,
  onInputChange,
  onAdofaiVersionChange,
  onLevelIdChange,
  formDomRef,
  levelIdValue,
  renderLevelIdInput,
  renderLevelInfoLeading,
  renderVerified,
  renderGotoLink,
  renderLevelInfoActions,
  renderPrimarySelector,
  renderExtraCheckboxes,
  renderJudgementActions,
  renderBelowJudgements,
  renderSubmitActions,
  onFormSubmit,
  formatCreatorDisplay,
  truncateString,
}) {
  const copy = getPassCoreCopy(mode);
  const { t } = useTranslation([copy.ns, 'common']);
  const ownFormRef = useRef(null);
  const resolvedFormRef = formDomRef ?? ownFormRef;
  const domSyncValues = levelIdValue != null
    ? { ...form, levelId: String(levelIdValue) }
    : form;

  useDomFieldSync(resolvedFormRef, domSyncValues, (patch) => {
    Object.entries(patch).forEach(([name, value]) => {
      const event = { target: { name, value, type: 'text' } };
      if (name === 'levelId' && onLevelIdChange) onLevelIdChange(event);
      else onInputChange?.(event);
    });
  }, { scanOnMount: mode !== 'edit' });
  const holdVisibility = holdCheckboxVisibility ?? 'inherit';
  const isCalculator = mode === 'calculator';
  const adofaiVersion = parseAdofaiVersion(form.adofaiVersion, ADOFAI_VERSION.V3_4_0);
  const showXPerfectToggle = canUseXPerfectMode(adofaiVersion);
  const showXPerfectFields = showXPerfectToggle && !!form.isXPerfectMode;
  const purePerfectCount = getEffectiveTilecount(level?.tilecount, level?.autoTileCount, level?.midspinCount);
  const eraLabelKey = {
    [ADOFAI_VERSION.V3_4_0]: copy.adofaiVersionLatest,
    [ADOFAI_VERSION.PRE_3_4_0]: copy.adofaiVersionPre340,
    [ADOFAI_VERSION.V2]: copy.adofaiVersionV2,
  };
  const eraOptions = ADOFAI_VERSION_SELECT_VALUES.map((value) => ({
    value,
    label: t(eraLabelKey[value], { ns: copy.ns }),
  }));
  const perfectCount = parseInt(form.perfect, 10);
  const derivedPreview = applyDerivedPerfects({
    judgements: formToScoringJudgements(form),
    tilecount: level?.tilecount,
    autoTileCount: level?.autoTileCount,
  });
  const midspinPreview = applyMidspinPerfectDecrement({
    judgements: { perfect: Number.isInteger(perfectCount) ? perfectCount : 0 },
    adofaiVersion,
    passMetaFlags: form.passMetaFlags,
    midspinCount: level?.midspinCount,
  });
  const willSubtractMidspin = willApplyMidspinDecrement({
    adofaiVersion,
    passMetaFlags: form.passMetaFlags,
    midspinCount: level?.midspinCount,
    perfect: Number.isInteger(perfectCount) ? perfectCount : undefined,
  });
  const midspinWarningKey = mode === 'edit' ? 'passPopups.edit.midspinWarning' : 'passSubmission.midspinWarning';
  const midspinWarningNs = mode === 'edit' ? 'components' : 'pages';
  let midspinWarningText = null;
  if (!derivedPreview.applied) {
    if (level && midspinPreview.skippedReason === 'midspin_missing') {
      midspinWarningText = t(`${midspinWarningKey}.missing`, { ns: midspinWarningNs });
    } else if (Number.isInteger(perfectCount) && midspinPreview.skippedReason === 'perfect_lt_midspin') {
      midspinWarningText = t(`${midspinWarningKey}.perfectLt`, { ns: midspinWarningNs });
    } else if (willSubtractMidspin) {
      midspinWarningText = t(`${midspinWarningKey}.willApply`, {
        ns: midspinWarningNs,
        count: midspinPreview.subtracted || Number(level?.midspinCount) || 0,
      });
    }
  }

  const renderRatingField = ({
    name,
    placeholderKey,
    tooltipKey,
    tooltipId,
    isValid,
    autocomplete,
    useDarkInvalidHighlight = false,
  }) => {
    const showInvalid = !isFormValidDisplay[name];
    return (
    <div className="info-input-field rating-field">
      <input
        type="text"
        autoComplete={autocomplete}
        placeholder={t(placeholderKey, { ns: copy.ns })}
        name={name}
        value={form[name] ?? ''}
        onChange={onInputChange}
        className={showInvalid && useDarkInvalidHighlight ? 'field-invalid-dark' : undefined}
        style={
          showInvalid && !useDarkInvalidHighlight
            ? {
                borderColor: 'red',
                backgroundColor: !isValid ? '#ffff0044' : '',
              }
            : undefined
        }
      />
      <div
        className="fr-tooltip-icon"
        data-tooltip-id={!isValid ? tooltipId : ''}
        data-tooltip-content={t(tooltipKey, { ns: copy.ns })}
      >
        <span
          className={
            !isValid && useDarkInvalidHighlight && mode === 'submit'
              ? 'field-invalid-dark-hint'
              : undefined
          }
          style={{
            visibility: !isValid ? 'visible' : 'hidden',
            ...(mode === 'submit' && !useDarkInvalidHighlight
              ? {
                  color: 'red',
                  padding: '0.2rem 0.4rem',
                  borderRadius: '5px',
                }
              : {}),
          }}
        >
          ?
        </span>
        <Tooltip
          className="tooltip"
          id={tooltipId}
          place="bottom-end"
          effect="solid"
          style={{
            maxWidth: '300px',
            zIndex: 100,
            background: 'var(--color-black)',
          }}
        />
      </div>
    </div>
    );
  };

  const videoLinkStatus = videoDetail && (videoDetail.title || videoDetail.channelName || videoDetail.timestamp || mode === 'edit') ? (
    <div className="youtube-info">
      {videoDetail.title ? (
        <div className="yt-info">
          <h4>{t(copy.videoTitleLabel, { ns: copy.ns })}</h4>
          <p style={{ maxWidth: '%' }}>{videoDetail.title}</p>
        </div>
      ) : null}
      {videoDetail.channelName ? (
        <div className="yt-info">
          <h4>{t(copy.videoChannelLabel, { ns: copy.ns })}</h4>
          <p>{videoDetail.channelName}</p>
        </div>
      ) : null}
      {mode === 'edit' || videoDetail.timestamp ? (
        <div className="yt-info">
          <h4>{t(copy.videoTimestampLabel, { ns: copy.ns })}</h4>
          {mode === 'edit' ? (
            <input
              type="text"
              autoComplete="off"
              placeholder="YYYY-MM-DDTHH:MM:SS"
              name="vidUploadTime"
              value={form.vidUploadTime}
              onChange={onInputChange}
              style={{ borderColor: isFormValidDisplay.vidUploadTime ? '' : 'red' }}
            />
          ) : (
            <p>{formatDate(videoDetail.timestamp, i18next?.language)}</p>
          )}
        </div>
      ) : null}
    </div>
  ) : mode === 'edit' ? (
    <div className="youtube-info">
      <div className="yt-info">
        <p style={{ color: '#aaa' }}>{t(copy.videoNoLink, { ns: copy.ns })}</p>
      </div>
      <div className="yt-info">
        <h4>{t(copy.videoTimestampLabel, { ns: copy.ns })}</h4>
        <input
          type="text"
          autoComplete="off"
          placeholder="YYYY-MM-DDTHH:MM:SS"
          name="vidUploadTime"
          value={form.vidUploadTime}
          onChange={onInputChange}
        />
      </div>
    </div>
  ) : !videoDetail ? (
    <div className="yt-info">
      <p style={{ color: '#aaa' }}>
        {videoLinkResolving
          ? t(copy.videoLinkResolving, { ns: copy.ns, defaultValue: 'Resolving video link…' })
          : t(copy.videoNoLink, { ns: copy.ns })}
      </p>
    </div>
  ) : null;

  return (
    <form
      ref={resolvedFormRef}
      className={`form-container pass-core-form ${videoDetail && !isCalculator ? 'shadow' : ''} ${isCalculator ? 'pass-core-form--calculator' : ''}`}
      onSubmit={(event) => {
        event.preventDefault();
        onFormSubmit?.(event);
      }}
      style={{
        backgroundImage: isCalculator
          ? undefined
          : `url("${videoDetail?.image || getBilibiliCoverUrl(form?.videoLink) || getDouyinCoverUrl(form?.videoLink) || placeholderImage}")`,
      }}
    >
      {!isCalculator && (
      <div
        className={`thumbnail-container ${getVideoEmbedModifierClass(form?.videoLink)}`.trim()}
        style={{
          filter: videoDetail ? `drop-shadow(0 0 1rem black)` : '',
        }}
      >
        {videoDetail ? (
          <iframe
            src={videoDetail.embed}
            title="Video player"
            frameBorder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy={getVideoIframeReferrerPolicy(form?.videoLink)}
            scrolling={getVideoIframeScrolling(form?.videoLink)}
            allowFullScreen
          ></iframe>
        ) : (
          <div className="thumbnail-text">
            <h2>{t(copy.thumbnailInfo, { ns: copy.ns })}</h2>
          </div>
        )}
      </div>
      )}

      <div className="info">
        <h1>{t(copy.title, { ns: copy.ns })}</h1>

        <div className="id-input">
          {renderLevelIdInput ? (
            renderLevelIdInput()
          ) : (
            <input
              type="text"
              autoComplete="off"
              placeholder={t(copy.levelIdPlaceholder, { ns: copy.ns })}
              name="levelId"
              value={levelIdValue ?? form.levelId}
              onChange={onLevelIdChange ?? onInputChange}
              style={{ borderColor: isFormValidDisplay.levelId ? '' : 'red' }}
            />
          )}

          <div className="information">
            {level && form.levelId ? (
              <>
                {renderLevelInfoLeading ? renderLevelInfoLeading() : null}
                <div className="level-info">
                  <h2 className="level-info-sub">{truncateString(level.song, 30)}</h2>
                  <div className="level-info-sub">
                    <span>{truncateString(level.artist, 15)}</span>
                    <span>{formatCreatorDisplay(level)}</span>
                  </div>
                </div>
              </>
            ) : (
              <div className="level-info">
                <h2 className="level-info-sub" style={{ color: '#aaa' }}>
                  {t(copy.levelSongPlaceholder, { ns: copy.ns })}
                </h2>
                <div className="level-info-sub">
                  <span style={{ color: '#aaa' }}>{t(copy.levelArtistPlaceholder, { ns: copy.ns })}</span>
                  <span style={{ color: '#aaa' }}>{t(copy.levelCharterPlaceholder, { ns: copy.ns })}</span>
                </div>
              </div>
            )}

            <div className="verified">
              {renderVerified ? renderVerified() : null}
            </div>

            {renderGotoLink ? renderGotoLink() : null}
            {renderLevelInfoActions ? (
              <div className="level-info-actions">{renderLevelInfoActions()}</div>
            ) : null}
          </div>
        </div>

        {!isCalculator && (
        <div className="youtube-input">
          <input
            type="text"
            autoComplete="pass-video-link"
            placeholder={t(copy.videoLinkPlaceholder, { ns: copy.ns })}
            name="videoLink"
            value={form.videoLink}
            onChange={onInputChange}
            style={{ borderColor: isFormValidDisplay.videoLink ? '' : 'red' }}
          />
          {mode === 'submit' ? (
            <YoutubeVideoPicker
              onSelectUrl={(url) => onInputChange?.({ target: { name: 'videoLink', value: url } })}
            >
              {videoLinkStatus}
            </YoutubeVideoPicker>
          ) : videoLinkStatus}
        </div>
        )}

        {renderPrimarySelector ? <div className="info-input">{renderPrimarySelector()}</div> : null}

        <div className={`info-input info-input-grid${isCalculator ? ' info-input-grid--calculator' : ''}`}>
          <input
            type="text"
            autoComplete="off"
            placeholder={t(copy.speedPlaceholder, { ns: copy.ns })}
            name="speed"
            value={form.speed}
            onChange={onInputChange}
            style={{
              borderColor: isFormValidDisplay.speed ? '' : 'red',
              backgroundColor: isValidSpeed ? 'transparent' : '#faa',
            }}
          />

          {!isCalculator && (
          <div className="info-input-field keycount-field">
            <input
              type="number"
              min={1}
              step={1}
              autoComplete="off"
              placeholder={t(copy.keyCountPlaceholder, { ns: copy.ns })}
              name="keyCount"
              value={form.keyCount ?? ''}
              onChange={onInputChange}
              className={!isFormValidDisplay.keyCount ? 'field-invalid-dark' : undefined}
            />
            <div
              className="fr-tooltip-icon"
              data-tooltip-id="keycount-tooltip"
              data-tooltip-content={t(copy.keyCountTooltip, { ns: copy.ns })}
            >
              <span>?</span>
              <Tooltip
                className="tooltip"
                id="keycount-tooltip"
                place="bottom-end"
                effect="solid"
                style={{
                  maxWidth: '300px',
                  zIndex: 100,
                  background: 'var(--color-black)',
                }}
              />
            </div>
          </div>
          )}

          {!isCalculator && renderRatingField({
            name: 'feelingRating',
            placeholderKey: copy.feelingPlaceholder,
            tooltipKey: copy.feelingTooltip,
            tooltipId: 'feeling-rating-tooltip',
            isValid: isValidFeelingRating,
            autocomplete: mode === 'submit' ? 'pass-feeling-rating' : 'off',
            useDarkInvalidHighlight: true,
          })}

          {!isCalculator && renderRatingField({
            name: 'expectedRating',
            placeholderKey: copy.expectedPlaceholder,
            tooltipKey: copy.expectedTooltip,
            tooltipId: 'expected-rating-tooltip',
            isValid: isValidExpectedRating,
            autocomplete: 'off',
            useDarkInvalidHighlight: true,
          })}
        </div>

        {!isCalculator && (
          <label className="pass-core-form__details">
            <span>{t(copy.detailsLabel, { ns: copy.ns })}</span>
            <textarea
              name="details"
              rows={4}
              maxLength={2000}
              value={form.details || ''}
              onChange={onInputChange}
              placeholder={t(copy.detailsPlaceholder, { ns: copy.ns })}
            />
          </label>
        )}

        <div className="checkbox-row">
          {renderExtraCheckboxes ? renderExtraCheckboxes() : null}

          <div className="gameplay-checkboxes">
            <div
              className="hold-checkbox"
              data-tooltip-id="holdTooltip"
              data-tooltip-content={t(copy.holdTooltip, { ns: copy.ns })}
              style={{ display: holdVisibility }}
            >
              <Tooltip id="holdTooltip" place="top-end" effect="solid" />
              <input
                type="checkbox"
                value={form.isNoHold}
                onChange={onInputChange}
                name="isNoHold"
                checked={form.isNoHold}
              />
              <span>{t(copy.holdLabel, { ns: copy.ns })}</span>
            </div>

            {showXPerfectToggle ? (
              <div
                className="hold-checkbox"
                data-tooltip-id="xPerfectTooltip"
                data-tooltip-content={t(copy.xPerfectTooltip, { ns: copy.ns })}
              >
                <input
                  type="checkbox"
                  value={form.isXPerfectMode}
                  onChange={onInputChange}
                  name="isXPerfectMode"
                  checked={!!form.isXPerfectMode}
                />
                <span>{t(copy.xPerfectLabel, { ns: copy.ns })}</span>
                <Tooltip className="tooltip" id="xPerfectTooltip" place="bottom-end" effect="solid" />
              </div>
            ) : null}

            <div
              className="pass-core-form__era-select"
              data-tooltip-id="adofaiVersionTooltip"
              data-tooltip-content={t(copy.adofaiVersionTooltip, { ns: copy.ns })}
            >
              <CustomSelect
                options={eraOptions}
                value={eraOptions.find((o) => o.value === visualAdofaiVersion(adofaiVersion)) ?? eraOptions[0]}
                onChange={(opt) => onAdofaiVersionChange?.(opt?.value)}
                placeholder={t(copy.adofaiVersionLabel, { ns: copy.ns })}
                width="12rem"
              />
              <Tooltip
                className="tooltip"
                id="adofaiVersionTooltip"
                place="bottom-end"
                effect="solid"
                style={{ maxWidth: '300px', whiteSpace: 'normal' }}
              />
            </div>
          </div>
        </div>

        <div className={renderJudgementActions ? 'accuracy-wrap' : undefined}>
          <JudgementInputs
            values={form}
            onChange={onInputChange}
            isValidDisplay={isFormValidDisplay}
            accuracy={accuracy}
            score={score}
            copy={copy}
            showXPerfectFields={showXPerfectFields}
            achievableCount={purePerfectCount}
            purePerfectCount={purePerfectCount}
          />
          {renderJudgementActions ? (
            <div className="judgement-tool-actions">{renderJudgementActions()}</div>
          ) : null}
        </div>

        {midspinWarningText ? (
          <p className="pass-core-form__midspin-warning">{midspinWarningText}</p>
        ) : null}

        {renderBelowJudgements ? renderBelowJudgements() : null}

        {renderSubmitActions ? renderSubmitActions() : null}
      </div>
    </form>
  );
}

