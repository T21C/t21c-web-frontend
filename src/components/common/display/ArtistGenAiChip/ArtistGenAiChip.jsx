// tuf-search: #ArtistGenAiChip #artistGenAiChip #display #genAi
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isRestrictingArtistGenAiStance } from '@/utils/verificationStates';
import './artistGenAiChip.css';

const CHIP_DEFAULTS = {
  conditional: 'GenAI conditional',
  declined: 'No genAI',
};

const ArtistGenAiChip = ({ artist, link = true, className = '' }) => {
  const { t } = useTranslation('common');
  const stance = artist?.genAiStance;
  if (!isRestrictingArtistGenAiStance(stance)) return null;

  const label = t(`genAi.chip.${stance}`, { defaultValue: CHIP_DEFAULTS[stance] });
  const classes = ['artist-genai-chip', `artist-genai-chip--${stance}`, className]
    .filter(Boolean)
    .join(' ');
  const inner = <span className="artist-genai-chip__label">{label}</span>;
  const artistId = artist?.id;

  if (link && artistId) {
    return (
      <Link
        to={`/artists/${artistId}`}
        className={classes}
        title={label}
        onClick={(event) => event.stopPropagation()}
        onMouseDown={(event) => event.stopPropagation()}
      >
        {inner}
      </Link>
    );
  }

  return (
    <span className={classes} title={label}>
      {inner}
    </span>
  );
};

export default ArtistGenAiChip;
