// tuf-search: #ArtistGenAiChip #artistGenAiChip #display #genAi
import { useId } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { InfoIcon } from '@/components/common/icons';
import { Tooltip } from '@/components/common/display/Tooltip';
import {
  artistGenAiStanceLabel,
  normalizeArtistGenAiStance,
} from '@/utils/verificationStates';
import './artistGenAiChip.css';

const ArtistGenAiChip = ({ artist, link = true, className = '' }) => {
  const { t } = useTranslation('common');
  const tooltipUid = useId().replace(/:/g, '');
  const stance = normalizeArtistGenAiStance(artist?.genAiStance);
  const heading = t('genAi.label', { defaultValue: 'AI Stance' });
  const value = artistGenAiStanceLabel(t, stance);
  const conditions =
    stance === 'conditional' && typeof artist?.genAiConditions === 'string'
      ? artist.genAiConditions.trim()
      : '';
  const tooltipId = `artist-genai-conditions-${artist?.id ?? 'x'}-${tooltipUid}`;
  const badgeClass = [
    'artist-genai-chip__badge',
    `artist-genai-chip__badge--${stance}`,
  ].join(' ');
  const artistId = artist?.id;
  const inner = (
    <>
      <span className="artist-genai-chip__heading">{heading}</span>
      <span className="artist-genai-chip__value">{value}</span>
    </>
  );

  const badge = link && artistId ? (
    <Link
      to={`/artists/${artistId}`}
      className={badgeClass}
      title={`${heading}: ${value}`}
      onClick={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
    >
      {inner}
    </Link>
  ) : (
    <span className={badgeClass} title={`${heading}: ${value}`}>
      {inner}
    </span>
  );

  return (
    <span className={['artist-genai-chip', className].filter(Boolean).join(' ')}>
      {badge}
      {conditions && (
        <>
          <span
            className="artist-genai-chip__info"
            data-tooltip-id={tooltipId}
            role="img"
            aria-label={t('genAi.conditions.tooltipAria', {
              defaultValue: 'View genAI conditions',
            })}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
            onMouseDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
          >
            <InfoIcon color="currentColor" size={18} />
          </span>
          <Tooltip
            id={tooltipId}
            place="bottom"
            className="artist-genai-chip__tooltip"
            style={{ maxWidth: 'min(28rem, 92vw)' }}
          >
            {conditions}
          </Tooltip>
        </>
      )}
    </span>
  );
};

export default ArtistGenAiChip;
