import { routes } from '@/api/routes';
// tuf-search: #SongSelectorPopup #songSelectorPopup #popups #songs #songSelector
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/utils/api';
import { EntityAssignPopup } from '@/components/popups/EntityAssignPopup';
import { getVerificationClass } from '@/utils/Utility';
import { normalizeSongSearchQuery } from '@/utils/normalizeEntitySearchQuery';
import { CustomSelect } from '@/components/common/selectors';
import { songVerificationSelectOptions } from '@/utils/verificationStates';

const getSongArtistLabel = (song) => {
  const names = (song?.credits || [])
    .map((credit) => credit?.artist?.name?.trim())
    .filter(Boolean);
  return [...new Set(names)].join(' & ');
};

function aliasNames(aliases) {
  if (!Array.isArray(aliases)) return [];
  return aliases
    .map((entry) => (typeof entry === 'string' ? entry : entry?.alias))
    .filter(Boolean);
}

function existingArtistIds(selectedArtist) {
  if (!selectedArtist) return [];
  if (Array.isArray(selectedArtist)) {
    return selectedArtist
      .filter((artist) => artist.id && !artist.isNewRequest)
      .map((artist) => artist.id);
  }
  if (selectedArtist.artistId && !selectedArtist.isNewRequest) {
    return [selectedArtist.artistId];
  }
  return [];
}

function hasNewArtistRequest(selectedArtist) {
  if (!selectedArtist) return false;
  if (Array.isArray(selectedArtist)) return selectedArtist.some((artist) => artist.isNewRequest);
  return Boolean(selectedArtist.isNewRequest);
}

function SongRow({ song }) {
  const { t } = useTranslation(['components', 'common']);
  const artistLabel = getSongArtistLabel(song);
  const aliases = aliasNames(song?.aliases);
  return (
    <>
      <span className="entity-assign-popup__name">{song?.name}</span>
      {artistLabel && <span className="entity-assign-popup__meta">{artistLabel}</span>}
      {aliases.length > 0 && (
        <span className="entity-assign-popup__aliases">[{aliases.join(', ')}]</span>
      )}
      {song?.verificationState && (
        <span className={getVerificationClass(song.verificationState)}>
          {t(`verification.${song.verificationState}`, { ns: 'common' })}
        </span>
      )}
      {song?.tufVerified && (
        <span className={getVerificationClass('tuf_verified')}>
          {t('verification.tuf_verified', { ns: 'common' })}
        </span>
      )}
    </>
  );
}

export const SongSelectorPopup = ({
  onClose,
  onSelect,
  initialSong = null,
  selectedArtist = null,
  allowCreate = true,
}) => {
  const { t } = useTranslation(['components', 'common']);
  const verificationOptions = songVerificationSelectOptions(t);
  const initialId = initialSong?.id ?? initialSong?.songId ?? null;
  const rawName = initialSong?.name ?? initialSong?.songName;
  const initialName = typeof rawName === 'string' ? rawName : '';
  const createOnly = hasNewArtistRequest(selectedArtist);
  const artistIds = useMemo(() => existingArtistIds(selectedArtist), [selectedArtist]);
  const committed = initialId != null && !createOnly ? { id: initialId, name: initialName } : null;

  const search = useCallback(
    async (query, { signal }) => {
      const params = { search: query, page: 1, limit: 20 };
      if (artistIds.length > 0) {
        params.artistId = artistIds.join(',');
      }
      const response = await api.get(routes.database.songs.root(), { params, signal });
      const data = response.data;
      return Array.isArray(data) ? data : (data.songs || data.data || []);
    },
    [artistIds],
  );

  const loadDetails = useCallback(
    async (songId, { signal }) => {
      const response = await api.get(routes.database.songs.byId(songId), { signal });
      const song = response.data;
      if (!song) {
        throw new Error(t('songSelector.messages.error.songNotFound'));
      }
      if (artistIds.length > 0) {
        const songArtistIds = new Set(
          (song.credits || []).map((credit) => credit.artist?.id).filter(Boolean),
        );
        if (!artistIds.every((id) => songArtistIds.has(id))) {
          throw new Error(t('songSelector.messages.error.songNotByArtist'));
        }
      }
      return song;
    },
    [artistIds, t],
  );

  const handleAssign = useCallback(
    async (staged, details) => {
      const song = details || staged;
      await onSelect({
        songId: staged.id,
        songName: song?.name || staged.name,
        isNewRequest: false,
        verificationState: song?.verificationState || null,
      });
    },
    [onSelect],
  );

  const handleCreate = useCallback(
    async ({ name, extras }) => {
      await onSelect({
        songName: name,
        isNewRequest: true,
        verificationState: extras?.verificationState || 'pending',
        songId: null,
      });
    },
    [onSelect],
  );

  return (
    <EntityAssignPopup
      title={t('songSelector.title')}
      onClose={onClose}
      committed={committed}
      allowCreate={allowCreate}
      createOnly={createOnly}
      searchPlaceholder={t('songSelector.search.placeholder')}
      noResultsText={t('songSelector.search.noResults')}
      currentLabel={t('songSelector.currentSong.label')}
      requestNewLabel={t('songSelector.buttons.createNew')}
      assignLabel={t('songSelector.buttons.assign')}
      createTitle={t('songSelector.createForm.title')}
      createNameLabel={t('songSelector.createForm.name')}
      createNamePlaceholder={t('songSelector.createForm.namePlaceholder')}
      createSubmitLabel={t('songSelector.buttons.create')}
      successAssign={t('songSelector.messages.success.songAssigned')}
      successCreate={t('songSelector.messages.success.songCreated')}
      search={search}
      loadDetails={loadDetails}
      normalizeQuery={normalizeSongSearchQuery}
      initialDraft={{
        name: initialId && !createOnly ? '' : initialName,
        extras: { verificationState: initialSong?.verificationState || 'pending' },
      }}
      renderResult={(row) => <SongRow song={row} />}
      renderCurrent={(row, details) => <SongRow song={details || row} />}
      renderDetails={(details) => (
        <div className="entity-assign-popup__stats">
          <h3>{t('songSelector.stats.title')}</h3>
          <div className="entity-assign-popup__stats-list">
            <span>
              {t('songSelector.stats.levels')}: {details.levels?.length || 0}
            </span>
            {details.credits && details.credits.length > 0 && (
              <span>
                {t('songSelector.stats.artists')}: {details.credits.length}
              </span>
            )}
          </div>
        </div>
      )}
      renderCreateExtra={({ extras, setExtras, disabled }) => (
        <CustomSelect
          label={t('verification.verificationState', { ns: 'common' })}
          options={verificationOptions}
          value={
            verificationOptions.find((opt) => opt.value === extras.verificationState) ||
            verificationOptions[0]
          }
          onChange={(option) =>
            setExtras({ ...extras, verificationState: option?.value || 'pending' })
          }
          isDisabled={disabled}
          width="100%"
          wrapOptions
          direction="auto"
        />
      )}
      onAssign={handleAssign}
      onCreate={handleCreate}
    />
  );
};

export default SongSelectorPopup;
