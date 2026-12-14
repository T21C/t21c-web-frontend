import { routes } from '@/api/routes';
// tuf-search: #ArtistSelectorPopup #artistSelectorPopup #popups #artists #artistSelector
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/utils/api';
import { CustomSelect } from '@/components/common/selectors';
import { EntityAssignPopup } from '@/components/popups/EntityAssignPopup';
import { normalizeArtistSearchQuery } from '@/utils/normalizeEntitySearchQuery';
import { artistVerificationSelectOptions } from '@/utils/verificationStates';
import { getVerificationClass } from '@/utils/Utility';

function aliasNames(aliases) {
  if (!Array.isArray(aliases)) return [];
  return aliases
    .map((entry) => (typeof entry === 'string' ? entry : entry?.alias))
    .filter(Boolean);
}

function ArtistRow({ artist }) {
  const { t } = useTranslation(['components', 'common']);
  const aliases = aliasNames(artist?.aliases);
  return (
    <>
      {artist?.avatarUrl && (
        <img src={artist.avatarUrl} alt="" className="entity-assign-popup__avatar" />
      )}
      <span className="entity-assign-popup__name">{artist?.name}</span>
      {aliases.length > 0 && (
        <span className="entity-assign-popup__aliases">[{aliases.join(', ')}]</span>
      )}
      {artist?.verificationState && (
        <span className={getVerificationClass(artist.verificationState)}>
          {t(`verification.${artist.verificationState}`, { ns: 'common' })}
        </span>
      )}
      {artist?.tufVerified && (
        <span className={getVerificationClass('tuf_verified')}>
          {t('verification.tuf_verified', { ns: 'common' })}
        </span>
      )}
    </>
  );
}

export const ArtistSelectorPopup = ({
  onClose,
  onSelect,
  initialArtist = null,
  allowCreate = true,
}) => {
  const { t } = useTranslation(['components', 'common']);
  const verificationStateOptions = artistVerificationSelectOptions(t);
  const initialId = initialArtist?.id ?? null;
  const initialName = typeof initialArtist?.name === 'string' ? initialArtist.name : '';
  const committed = initialId != null ? { id: initialId, name: initialName } : null;
  const initialVerification = initialArtist?.verificationState || 'unverified';

  const search = useCallback(async (query, { signal }) => {
    const response = await api.get(routes.database.artists.root(), {
      params: { search: query, page: 1, limit: 20 },
      signal,
    });
    const data = response.data;
    return Array.isArray(data) ? data : (data.artists || data.data || []);
  }, []);

  const loadDetails = useCallback(async (artistId, { signal }) => {
    const response = await api.get(routes.database.artists.byId(artistId), { signal });
    const artist = response.data;
    if (!artist) {
      throw new Error(t('artistSelector.messages.error.artistNotFound'));
    }
    return artist;
  }, [t]);

  const handleAssign = useCallback(
    async (staged, details) => {
      const artist = details || staged;
      await onSelect({
        artistId: staged.id,
        artistName: artist?.name || staged.name,
        isNewRequest: false,
        verificationState: artist?.verificationState || null,
        genAiStance: artist?.genAiStance || 'none',
        genAiConditions: artist?.genAiConditions || '',
      });
    },
    [onSelect],
  );

  const handleCreate = useCallback(
    async ({ name, extras }) => {
      await onSelect({
        artistName: name,
        isNewRequest: true,
        verificationState: extras?.verificationState || 'unverified',
      });
    },
    [onSelect],
  );

  return (
    <EntityAssignPopup
      title={t('artistSelector.title')}
      onClose={onClose}
      committed={committed}
      allowCreate={allowCreate}
      searchPlaceholder={t('artistSelector.search.placeholder')}
      noResultsText={t('artistSelector.search.noResults')}
      currentLabel={t('artistSelector.currentArtist.label')}
      requestNewLabel={t('artistSelector.buttons.createNew')}
      assignLabel={t('artistSelector.buttons.assign')}
      createTitle={t('artistSelector.createForm.title')}
      createNameLabel={t('artistSelector.createForm.name')}
      createNamePlaceholder={t('artistSelector.createForm.namePlaceholder')}
      createSubmitLabel={t('artistSelector.buttons.create')}
      successAssign={t('artistSelector.messages.success.artistAssigned')}
      successCreate={t('artistSelector.messages.success.artistCreated')}
      search={search}
      loadDetails={loadDetails}
      normalizeQuery={normalizeArtistSearchQuery}
      initialDraft={{
        name: initialId ? '' : initialName,
        extras: { verificationState: initialVerification },
      }}
      renderResult={(row) => <ArtistRow artist={row} />}
      renderCurrent={(row, details) => <ArtistRow artist={details || row} />}
      renderDetails={(details) => (
        <div className="entity-assign-popup__stats">
          <h3>{t('artistSelector.stats.title')}</h3>
          <div className="entity-assign-popup__stats-list">
            <span>
              {t('artistSelector.stats.levels')}: {details.levels?.length || 0}
            </span>
            {details.songCredits && details.songCredits.length > 0 && (
              <span>
                {t('artistSelector.stats.songs')}: {details.songCredits.length}
              </span>
            )}
          </div>
        </div>
      )}
      renderCreateExtra={({ extras, setExtras, disabled }) => (
        <CustomSelect
          label={t('artistSelector.createForm.verificationState')}
          options={verificationStateOptions}
          value={
            verificationStateOptions.find((opt) => opt.value === extras.verificationState) ||
            verificationStateOptions[0]
          }
          onChange={(option) =>
            setExtras({ ...extras, verificationState: option?.value || 'unverified' })
          }
          isDisabled={disabled}
          width="100%"
        />
      )}
      onAssign={handleAssign}
      onCreate={handleCreate}
    />
  );
};

export default ArtistSelectorPopup;
