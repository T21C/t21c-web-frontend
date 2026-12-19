import { routes } from '@/api/routes';
// tuf-search: #SongDetailPage #songDetailPage #song #songDetail — Song - TUF
import React, { useState, useEffect, useMemo } from 'react';
import { Link, useParams, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import { hasFlag, permissionFlags } from '@/utils/UserPermissions';
import { getVerificationClass, isImageUrl } from '@/utils/Utility';
import { formatDuration } from '@/utils/levelHelpers';
import api from '@/utils/api';
import { ArtistGenAiChip, MetaTags } from '@/components/common/display';
import { buildSongMeta } from '@/utils/meta';
import { GalleryInspectPopup } from '@/components/popups/Evidence';
import { EntityActionPopup } from '@/components/popups/Entities';
import { EditIcon, ExternalLinkIcon } from '@/components/common/icons';
import { LevelCard } from '@/components/cards';
import './songDetailPage.css';

const SongDetailPage = () => {
  const { t } = useTranslation('pages');
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const [song, setSong] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [evidenceGalleryIndex, setEvidenceGalleryIndex] = useState(null);
  const [showEditPopup, setShowEditPopup] = useState(false);

  const isSuperAdmin = user && hasFlag(user, permissionFlags.SUPER_ADMIN);
  const ownedArtistIdSet = useMemo(
    () => new Set((user?.artistIds || []).map((artistId) => Number(artistId))),
    [user?.artistIds],
  );
  const isSongOwner = (song?.credits || []).some((credit) =>
    ownedArtistIdSet.has(Number(credit.artistId || credit.artist?.id)),
  );
  const canEditSong = Boolean(isSuperAdmin || isSongOwner);

  useEffect(() => {
    fetchSong();
  }, [id]);

  const songMeta = useMemo(
    () => (song ? buildSongMeta(song, t, { pathname: location.pathname }) : null),
    [song, t, location.pathname],
  );

  const fetchSong = async () => {
    try {
      setLoading(true);
      const response = await api.get(routes.database.songs.byId(id));
      setSong(response.data);
    } catch (error) {
      console.error('Error fetching song:', error);
      if (error.response?.status === 404) {
        setError('notFound');
      } else {
        setError('loadFailed');
      }
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="song-detail-page">
        <div className="loader-shell loader-shell--fill">
          <div className="loader loader-relative" />
        </div>
      </div>
    );
  }

  if (error || !song) {
    return (
      <div className="song-detail-page">
        <div className="error-container">
          <h2>{t(`songDetail.errors.${error || 'notFound'}`)}</h2>
          <Link to="/songs" className="back-button">
            {t('songDetail.backToList')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="song-detail-page">
      {songMeta ? <MetaTags {...songMeta} /> : null}

      <div className="song-detail-container page-content-1000">
        <div className="song-header">
          <div className="song-header-content">
            <div className="song-name-wrapper">
              <h1>{song.name}</h1>
              {canEditSong && (
                <EditIcon className="edit-icon" size={32} onClick={() => setShowEditPopup(true)} />
              )}
            </div>
            <div className="song-verification">
              {song.durationMs > 0 && (
                <span
                  className="song-header-duration"
                  aria-label={t('songDetail.duration.aria', {
                    duration: formatDuration(song.durationMs),
                  })}
                >
                  {formatDuration(song.durationMs)}
                </span>
              )}
              <span className={getVerificationClass(song.verificationState)}>
                {t(`verification.${song.verificationState}`, { ns: 'common' })}
              </span>
              {song.tufVerified && (
                <span className={getVerificationClass('tuf_verified')}>
                  {t('verification.tuf_verified', { ns: 'common' })}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="song-content">
          {/* Aliases */}
          {song.aliases && song.aliases.length > 0 && (
            <div className="song-section">
              <h2>{t('songDetail.sections.aliases')}</h2>
              <div className="aliases-list">
                {song.aliases.map((alias) => (
                  <span key={alias.id} className="alias-tag">{alias.alias}</span>
                ))}
              </div>
            </div>
          )}

          {/* Links */}
          {song.links && song.links.length > 0 && (
            <div className="song-section">
              <h2>{t('songDetail.sections.links')}</h2>
              <div className="links-list">
                {song.links.map((link) => (
                  <a
                    key={link.id}
                    href={link.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link-item"
                  >
                    <span className="link-url">{link.link}</span>
                    <ExternalLinkIcon size={14} className="link-icon" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Artists */}
          {song.credits && song.credits.length > 0 && (
            <div className="song-section">
              <h2>{t('songDetail.sections.artists')}</h2>
              <div className="artists-list">
                {song.credits.map((credit) => (
                  <Link
                    key={credit.id}
                    className="artist-item"
                    to={credit.artist ? `/artists/${credit.artist.id}` : "#"}
                    onClick={(e) => {
                      if (!credit.artist) e.preventDefault();
                    }}
                  >
                    {credit.artist?.avatarUrl && (
                      <img
                        src={credit.artist.avatarUrl}
                        alt={credit.artist.name}
                        className="artist-avatar"
                      />
                    )}
                    <div className="artist-info">
                      <span className="artist-name">
                        {credit.artist?.name || 'Unknown'}
                        <ArtistGenAiChip artist={credit.artist} link={false} />
                      </span>
                      {credit.role && (
                        <span className="artist-role">{credit.role}</span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {song.extraInfo && (
            <div className="song-section">
              <h2>{t('songDetail.sections.extraInfo')}</h2>
              <div className="extra-info-content">{song.extraInfo}</div>
            </div>
          )}

          {/* Evidence */}
          {song.evidences && song.evidences.length > 0 && (
            <div className="song-section">
              <h2>{t('songDetail.sections.evidence')}</h2>
              <div className="evidence-preview">
                {song.evidences.slice(0, 4).map((evidence, index) => {
                  const isImage = isImageUrl(evidence.link);
                  const title = evidence.extraInfo 
                    ? `${evidence.link}\n\n${evidence.extraInfo}` 
                    : evidence.link;
                  return isImage ? (
                    <img
                      key={evidence.id}
                      src={evidence.link}
                      alt={`Evidence ${evidence.id}`}
                      className="evidence-thumbnail"
                      onClick={() => setEvidenceGalleryIndex(index)}
                      title={title}
                    />
                  ) : (
                    <div
                      key={evidence.id}
                      className="evidence-thumbnail evidence-link-thumbnail"
                      onClick={() => setEvidenceGalleryIndex(index)}
                      title={title}
                    >
                      <span className="evidence-link-icon">🔗</span>
                    </div>
                  );
                })}
                {song.evidences.length > 4 && (
                  <div
                    className="evidence-more"
                    onClick={() => setEvidenceGalleryIndex(4)}
                  >
                    +{song.evidences.length - 4}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Levels */}
          {song.levels && song.levels.length > 0 && (
            <div className="song-section">
              <h2>{t('songDetail.sections.levels')}</h2>
              <div className="levels-list">
                {song.levels.map((level) => (
                  <LevelCard
                    key={level.id || level._id}
                    level={level}
                    user={user}
                    displayMode="normal"
                    size="medium"
                    showTags={true}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>



      {evidenceGalleryIndex != null && song.evidences && (
        <GalleryInspectPopup
          evidence={song.evidences}
          initialIndex={evidenceGalleryIndex}
          onClose={() => setEvidenceGalleryIndex(null)}
          showTitleHeader={true}
        />
      )}

      {showEditPopup && song && (
        <EntityActionPopup
          song={song}
          onClose={() => setShowEditPopup(false)}
          onUpdate={() => {
            setShowEditPopup(false);
            fetchSong();
          }}
          type="song"
        />
      )}
    </div>
  );
};

export default SongDetailPage;
