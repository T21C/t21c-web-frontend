import { routes } from '@/api/routes';
// tuf-search: #ArtistDetailPage #artistDetailPage #artist #artistDetail — Artist - TUF
import React, { useState, useEffect, useMemo } from 'react';
import { Link, useParams, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import { hasFlag, permissionFlags } from '@/utils/UserPermissions';
import { getVerificationClass, isImageUrl } from '@/utils/Utility';
import api from '@/utils/api';
import { ArtistGenAiChip, MetaTags } from '@/components/common/display';
import { buildArtistMeta } from '@/utils/meta';
import { GalleryInspectPopup } from '@/components/popups/Evidence';
import { EntityActionPopup } from '@/components/popups/Entities';
import { EditIcon, ExternalLinkIcon } from '@/components/common/icons';
import './artistDetailPage.css';

const ArtistDetailPage = () => {
  const { t } = useTranslation('pages');
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const [artist, setArtist] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [evidenceGalleryIndex, setEvidenceGalleryIndex] = useState(null);
  const [showEditPopup, setShowEditPopup] = useState(false);

  const isSuperAdmin = user && hasFlag(user, permissionFlags.SUPER_ADMIN);
  const isOwner = Boolean(
    user?.artistIds?.some((artistId) => Number(artistId) === Number(id)),
  );
  const canEditArtist = Boolean(isSuperAdmin || isOwner);

  useEffect(() => {
    fetchArtist();
  }, [id]);

  const artistMeta = useMemo(
    () => (artist ? buildArtistMeta(artist, t, { pathname: location.pathname }) : null),
    [artist, t, location.pathname],
  );

  const fetchArtist = async () => {
    try {
      setLoading(true);
      const response = await api.get(routes.database.artists.byId(id));
      setArtist(response.data);
    } catch (error) {
      console.error('Error fetching artist:', error);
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
      <div className="artist-detail-page">
        <div className="loader-shell loader-shell--fill">
          <div className="loader loader-relative" />
        </div>
      </div>
    );
  }

  if (error || !artist) {
    return (
      <div className="artist-detail-page">
        <div className="error-container">
          <h2>{t('artistDetail.errors.' + (error || 'notFound'))}</h2>
          <Link to="/artists" className="back-button">
            {t('artistDetail.backToList')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="artist-detail-page">
      {artistMeta ? <MetaTags {...artistMeta} /> : null}

      <div className="artist-detail-container page-content-1000">
        <div className="artist-header">
          {artist.avatarUrl && (
            <div className="artist-avatar-large">
              <img src={artist.avatarUrl} alt={artist.name} />
            </div>
          )}
          <div className="artist-header-content">
            <div className="artist-name-wrapper">
            <h1>{artist.name}</h1>
              {canEditArtist && (
                <EditIcon className="edit-icon" size={24} onClick={() => setShowEditPopup(true)} />
              )}
            </div>
            <div className="artist-verification">
              <span className={getVerificationClass(artist.verificationState)}>
                {t(`verification.${artist.verificationState}`, { ns: 'common' })}
              </span>
              {artist.tufVerified && (
                <span className={getVerificationClass('tuf_verified')}>
                  {t('verification.tuf_verified', { ns: 'common' })}
                </span>
              )}
              <ArtistGenAiChip artist={artist} link={false} />
            </div>
          </div>
        </div>

        <div className="artist-content">

          {isOwner && artist.ownedArtists?.length > 0 && (
            <div className="artist-section">
              <h2>{t('artistDetail.sections.ownedArtists')}</h2>
              <div className="relations-list">
                {artist.ownedArtists.map((ownedArtist) => (
                  <Link
                    key={ownedArtist.id}
                    className="relation-item"
                    to={`/artists/${ownedArtist.id}`}
                  >
                    {ownedArtist.avatarUrl && (
                      <img
                        src={ownedArtist.avatarUrl}
                        alt={ownedArtist.name}
                        className="relation-avatar"
                      />
                    )}
                    <div className="relation-info">
                      <span className="relation-name">{ownedArtist.name}</span>
                      <span className="relation-id">ID: {ownedArtist.id}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Extra Info */}
          {artist.extraInfo && (
            <div className="artist-section">
              <h2>{t('artistDetail.sections.extraInfo')}</h2>
              <div className="extra-info-content">{artist.extraInfo}</div>
            </div>
          )}

          {/* Evidence */}
          {artist.evidences && artist.evidences.length > 0 && (
            <div className="artist-section">
              <h2>{t('artistDetail.sections.evidence')}</h2>
              <div className="evidence-preview">
                {artist.evidences.slice(0, 4).map((evidence, index) => {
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
                      {evidence.extraInfo && (
                        <span className="evidence-extra-info-indicator" title={evidence.extraInfo}>ℹ️</span>
                      )}
                    </div>
                  );
                })}
                {artist.evidences.length > 4 && (
                  <div
                    className="evidence-more"
                    onClick={() => setEvidenceGalleryIndex(4)}
                  >
                    +{artist.evidences.length - 4}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Relations */}
          {artist.relatedArtists && artist.relatedArtists.length > 0 && (
            <div className="artist-section">
              <h2>{t('artistDetail.sections.relations')}</h2>
              <div className="relations-list">
                {artist.relatedArtists.map((relatedArtist) => (
                  <Link
                    key={relatedArtist.id}
                    className="relation-item"
                    to={`/artists/${relatedArtist.id}`}
                  >
                    {relatedArtist.avatarUrl && (
                      <img 
                        src={relatedArtist.avatarUrl} 
                        alt={relatedArtist.name}
                        className="relation-avatar"
                      />
                    )}
                    <div className="relation-info">
                      <span className="relation-name">{relatedArtist.name}</span>
                      <span className="relation-id">ID: {relatedArtist.id}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Aliases */}
          {artist.aliases && artist.aliases.length > 0 && (
            <div className="artist-section">
              <h2>{t('artistDetail.sections.aliases')}</h2>
              <div className="aliases-list">
                {artist.aliases.map((alias) => (
                  <span key={alias.id} className="alias-tag">{alias.alias}</span>
                ))}
              </div>
            </div>
          )}

          {/* Links */}
          {artist.links && artist.links.length > 0 && (
            <div className="artist-section">
              <h2>{t('artistDetail.sections.links')}</h2>
              {artist.links.length > 0 && (
                <div className="links-list">
                {artist.links.map((link) => (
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
              )}
            </div>
          )}

          {/* Songs */}
          {artist.songCredits && artist.songCredits.length > 0 && (
            <div className="artist-section">
              <h2>{t('artistDetail.sections.songs')}</h2>
              <div className="songs-list">
                {artist.songCredits.map((credit) => (
                  <Link
                    key={credit.id}
                    className="song-item"
                    to={credit.song ? `/songs/${credit.song.id}` : "#"}
                    onClick={(e) => {
                      if (!credit.song) e.preventDefault();
                    }}
                  >
                    <span className="song-name">{credit.song?.name || 'Unknown'}</span>
                    {credit.role && (
                      <span className="song-role">{credit.role}</span>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {evidenceGalleryIndex != null && artist.evidences && (
        <GalleryInspectPopup
          evidence={artist.evidences}
          initialIndex={evidenceGalleryIndex}
          onClose={() => setEvidenceGalleryIndex(null)}
          showTitleHeader={true}
        />
      )}

      {showEditPopup && artist && (
        <EntityActionPopup
          artist={artist}
          onClose={() => setShowEditPopup(false)}
          onUpdate={(updatedArtist) => {
            if (updatedArtist) {
              // Update artist state with the updated data (no refetch needed)
              setArtist(updatedArtist);
            } else {
              // Fallback: refetch if no updated artist provided (for other operations)
              fetchArtist();
            }
            setShowEditPopup(false);
          }}
          type="artist"
        />
      )}
    </div>
  );
};

export default ArtistDetailPage;
