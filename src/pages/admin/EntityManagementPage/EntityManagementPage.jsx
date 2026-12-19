// tuf-search: #EntityManagementPage #entityManagementPage #admin #entityManagement
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import { useArtistContext } from '@/contexts/ArtistContext';
import { useSongContext } from '@/contexts/SongContext';
import { AccessDenied, MetaTags } from '@/components/common/display';
import { hasFlag, permissionFlags } from '@/utils/UserPermissions';
import { SearchField } from '@/components/common/SearchField';
import { CustomSelect } from '@/components/common/selectors';
import { EntityActionPopup } from '@/components/popups/Entities';
import { PopupShell } from '@/components/common/PopupShell';
import api from '@/utils/api';
import { routes } from '@/api/routes';
import { getCdnErrorMessage } from '@/utils/uploadErrors';
import { toast } from 'react-hot-toast';
import { VirtualList } from '@/components/common/VirtualList';
import './entityManagementPage.css';
import { Link, useLocation } from 'react-router-dom';
import { buildStaticPageMeta } from '@/utils/meta';
import { getVerificationClass, isCdnUrl, isImageUrl } from '@/utils/Utility';
import {
  artistVerificationSelectOptions,
  songVerificationSelectOptions,
  tufVerifiedFilterSelectOptions,
  tufVerifiedYesNoSelectOptions,
} from '@/utils/verificationStates';
import { GalleryInspectPopup } from '@/components/popups/Evidence';
import { CDN_IMAGE_ACCEPT } from '@/config/constants/cdnImageAccept';
import {
  normalizeArtistSearchQuery,
  normalizeSongSearchQuery,
} from '@/utils/normalizeEntitySearchQuery';

const EntityManagementPage = ({ type = 'artist' }) => {
  const { t } = useTranslation(['pages', 'common']);
  const tEntity = (key, params = {}) => {
    const translationKey = type === 'song' ? `songManagement.${key}` : `artistManagement.${key}`;
    return t(translationKey, params);
  };
  const { user } = useAuth();
  const artistContext = useArtistContext();
  const songContext = useSongContext();
  const location = useLocation();
  const pageMeta = useMemo(
    () =>
      buildStaticPageMeta({
        title: tEntity('meta.title'),
        description: tEntity('meta.description'),
        pathname: location.pathname,
        noindex: true,
      }),
    [tEntity, location.pathname],
  );

  // Use context values based on type
  const context = type === 'song' ? songContext : artistContext;
  const searchQuery = context.searchQuery;
  const sortBy = context.sortBy;
  const verificationFilter = context.verificationState;
  const tufVerifiedFilter = context.tufVerified;
  const setSearchQuery = context.setSearchQuery;
  const setSortBy = context.setSortBy;
  const setVerificationFilter = context.setVerificationState;
  const setTufVerifiedFilter = context.setTufVerified;

  const [entities, setEntities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [selectedEntity, setSelectedEntity] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newEntityData, setNewEntityData] = useState({
    name: '',
    verificationState: type === 'song' ? 'pending' : 'unverified',
    tufVerified: false,
    aliases: []
  });
  const [newAlias, setNewAlias] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [showEvidenceGallery, setShowEvidenceGallery] = useState(false);
  const [evidenceGalleryIndex, setEvidenceGalleryIndex] = useState(0);
  
  // Cancel token ref for race condition prevention
  const abortControllerRef = useRef(null);

  useEffect(() => {
    if (user && hasFlag(user, permissionFlags.SUPER_ADMIN)) {
      fetchEntities(true);
    }
    
    // Cleanup: abort any pending requests when component unmounts or dependencies change
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [searchQuery, sortBy, verificationFilter, tufVerifiedFilter, user, type]);

  const fetchEntities = async (reset = false) => {
    // Cancel previous request if it exists
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    
    // Create new abort controller for this request
    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    
    try {
      if (reset) {
        setLoading(true);
        setPage(1);
        setEntities([]);
      }

      const currentPage = reset ? 1 : page;
      const params = {
        page: currentPage,
        limit: 50,
        search: searchQuery,
        sort: sortBy
      };

      if (verificationFilter && verificationFilter !== '') {
        params.verificationState = verificationFilter;
      }
      if (tufVerifiedFilter === true) {
        params.tufVerified = true;
      }

      const endpoint = type === 'song' ? routes.database.songs.root() : routes.database.artists.root();
      const response = await api.get(endpoint, { 
        params,
        signal: abortController.signal
      });
      
      // Check if request was aborted
      if (abortController.signal.aborted) {
        return;
      }
      
      const data = response.data;
      const items = type === 'song' ? (data.songs || []) : (data.artists || []);
      
      if (reset) {
        setEntities(items);
      } else {
        setEntities(prev => [...prev, ...items]);
      }

      // If no items returned, there's no more data regardless of hasMore flag
      setHasMore(items.length > 0 && (data.hasMore || false));
      setPage(currentPage + 1);
    } catch (error) {
      // Don't show error if request was cancelled
      if (api.isCancel && api.isCancel(error)) {
        return;
      }
      console.error(`Error fetching ${type}s:`, error);
      toast.error(tEntity('errors.fetchFailed'));
    } finally {
      // Only update loading state if request wasn't aborted
      if (!abortController.signal.aborted) {
        setLoading(false);
      }
    }
  };

  const handleLoadMore = () => {
    if (!loading && hasMore) {
      fetchEntities(false);
    }
  };

  const handleCreate = async () => {
    if (!newEntityData.name.trim()) {
      toast.error(tEntity('errors.nameRequired'));
      return;
    }

    setIsCreating(true);
    try {
      const endpoint = type === 'song' ? routes.database.songs.root() : routes.database.artists.root();
      
      if (type === 'artist') {
        const formData = new FormData();
        formData.append('name', newEntityData.name.trim());
        formData.append('verificationState', newEntityData.verificationState);
        formData.append('tufVerified', newEntityData.tufVerified ? 'true' : 'false');
        
        if (avatarFile) {
          formData.append('avatar', avatarFile);
        }
        
        if (newEntityData.aliases.length > 0) {
          formData.append('aliases', JSON.stringify(newEntityData.aliases));
        }

        await api.post(endpoint, formData, {
          headers: {
            'Content-Type': 'multipart/form-data'
          }
        });
      } else {
        await api.post(endpoint, newEntityData);
      }
      
      toast.success(tEntity('messages.created'));
      setShowAddForm(false);
      setNewEntityData({
        name: '',
        verificationState: type === 'song' ? 'pending' : 'unverified',
        tufVerified: false,
        aliases: []
      });
      setNewAlias('');
      setAvatarFile(null);
      setAvatarPreview(null);
      fetchEntities(true);
    } catch (error) {
      toast.error(getCdnErrorMessage(error, tEntity('errors.createFailed')));
    } finally {
      setIsCreating(false);
    }
  };


  const openEvidenceGallery = (entity, index = 0) => {
    setEvidenceGalleryIndex(index);
    setShowEvidenceGallery(entity.evidences);
  };
  const handleDelete = async (entityId) => {
    if (!window.confirm(tEntity('confirmDelete'))) return;

    try {
      const endpoint = type === 'song' ? routes.database.songs.byId(entityId) : routes.database.artists.byId(entityId);
      await api.delete(endpoint);
      toast.success(tEntity('messages.deleted'));
      fetchEntities(true);
    } catch (error) {
      toast.error(error.response?.data?.error || tEntity('errors.deleteFailed'));
    }
  };

  const verificationStateFormOptions = type === 'song'
    ? songVerificationSelectOptions(t)
    : artistVerificationSelectOptions(t);

  const verificationStateOptions = [
    { value: '', label: tEntity('filter.all') },
    ...verificationStateFormOptions,
  ];
  const tufVerifiedFilterOptions = tufVerifiedFilterSelectOptions(t);
  const tufVerifiedFormOptions = tufVerifiedYesNoSelectOptions(t); 

  const sortOptions = [
    { value: 'NAME_ASC', label: tEntity('sort.nameAsc') },
    { value: 'NAME_DESC', label: tEntity('sort.nameDesc') },
    { value: 'ID_ASC', label: tEntity('sort.idAsc') },
    { value: 'ID_DESC', label: tEntity('sort.idDesc') }
  ];

  const noResultsKey = type === 'song' ? 'noSongs' : 'noArtists';

  if (user?.permissionFlags === undefined) {
    return (
      <div className="entity-management-page">
        <MetaTags {...pageMeta} />
        <div className="loader-shell loader-shell--fill">
          <div className="loader loader-relative" />
        </div>
      </div>
    );
  }

  if (!hasFlag(user, permissionFlags.SUPER_ADMIN)) {
    return (
      <AccessDenied
        metaTitle={tEntity('meta.title')}
        metaDescription={tEntity('meta.description')}
      />
    );
  }

  return (
    <div className="entity-management-page">
      <MetaTags {...pageMeta} />

      <div className="entity-management-container page-content">
        <h1>{tEntity('title')}</h1>

        <div className="controls">
          <div className="search-container">
            <SearchField
              type="text"
              className="search-input"
              placeholder={tEntity('search.placeholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(
                type === 'song'
                  ? normalizeSongSearchQuery(e.target.value)
                  : normalizeArtistSearchQuery(e.target.value),
              )}
            />
          </div>

          <div className="filter-container">
            <CustomSelect
              label={tEntity('filter.verification')}
              options={verificationStateOptions}
              value={verificationStateOptions.find(opt => opt.value === verificationFilter) || verificationStateOptions[0]}
              onChange={(option) => setVerificationFilter(option?.value || '')}
              width="12rem"
            />
          </div>

          <div className="filter-container">
            <CustomSelect
              label={tEntity('filter.tufVerified')}
              options={tufVerifiedFilterOptions}
              value={tufVerifiedFilterOptions.find(opt => opt.value === tufVerifiedFilter) || tufVerifiedFilterOptions[0]}
              onChange={(option) => setTufVerifiedFilter(option?.value === true ? true : null)}
              width="12rem"
            />
          </div>

          <div className="sort-container">
            <CustomSelect
              label={tEntity('sort.label')}
              options={sortOptions}
              value={sortOptions.find(opt => opt.value === sortBy) || sortOptions[0]}
              onChange={(option) => setSortBy(option?.value || 'NAME_ASC')}
              width="12rem"
            />
          </div>

          <button className="add-button" onClick={() => setShowAddForm(true)}>
            {t('buttons.add', { ns: 'common' })}
          </button>
        </div>

        {loading && entities.length === 0 ? (
          <div className="loader-shell loader-shell--tall">
            <div className="loader loader-relative" />
          </div>
        ) : (
          <VirtualList
            style={{ paddingBottom: "7rem", overflow: "visible" }}
            items={entities}
            loadMore={handleLoadMore}
            hasMore={hasMore}
            listClassName="entities-list"
            loader={<div className="loader loader-relative"></div>}
            endMessage={
              entities.length > 0 && (
                <p className="end-message">
                  <b>{tEntity('infScroll.end')}</b>
                </p>
              )
            }
            renderItem={(entity) => (
              <div className="entity-item">
                <div className="entity-info">
                  {type === 'artist' && entity.avatarUrl && (
                    <img src={entity.avatarUrl} alt={entity.name} className="entity-avatar" />
                  )}
                  <div className="entity-details">
                    <Link to={`/${type}s/${entity.id}`} className="entity-name-link">
                      {entity.name} (ID: {entity.id})
                    </Link>
                    <div className="entity-meta">
                      <span className={getVerificationClass(entity.verificationState)}>
                        {t(`verification.${entity.verificationState}`, { ns: 'common' })}
                      </span>
                      {entity.tufVerified && (
                        <span className={getVerificationClass('tuf_verified')}>
                          {t('verification.tuf_verified', { ns: 'common' })}
                        </span>
                      )}
                      {entity.aliases && entity.aliases.length > 0 && (
                        <span className="aliases-count">
                          {entity.aliases.length} {tEntity('aliases')}
                        </span>
                      )}
                      {type === 'song' && entity.credits && entity.credits.length > 0 && (
                        <div className="entity-credits">
                          {entity.credits.map((credit, index) => (
                            <span key={credit.id} className="entity-credit-tag">
                              {credit.artist?.name || 'Unknown'}
                              {index < entity.credits.length - 1 && <span className="entity-credit-separator">, </span>}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div className="evidence-list">
                  {entity.evidences && entity.evidences.length > 0 && (
                    <div className="evidence-list">
                      {entity.evidences.map((evidence, index) => {
                        const isImage = isImageUrl(evidence.link);
                        const isCdn = isCdnUrl(evidence.link);
                        return (
                          <div
                            key={evidence.id}
                            className="evidence-item"
                            onClick={() => openEvidenceGallery(entity, index)}
                          >
                            {isImage ? (
                              <img src={evidence.link} alt="Evidence" />
                            ) : (
                              <div className="evidence-link-item">
                                <span className="evidence-link-icon">🔗</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div className="entity-actions">
                  <button
                    className="edit-button"
                    onClick={() => setSelectedEntity(entity)}
                  >
                    {t('buttons.edit', { ns: 'common' })}
                  </button>
                  <button
                    className="delete-button btn-fill-danger"
                    onClick={() => handleDelete(entity.id)}
                  >
                    {t('buttons.delete', { ns: 'common' })}
                  </button>
                </div>
              </div>
            )}
            computeItemKey={(index, entity) => entity?.id ?? index}
          />
        )}

        {!loading && entities.length === 0 && (
          <div className="no-results">{tEntity(noResultsKey)}</div>
        )}

      {selectedEntity && (
        <EntityActionPopup
          {...(type === 'song' ? { song: selectedEntity } : { artist: selectedEntity })}
          onClose={() => setSelectedEntity(null)}
          onUpdate={(updatedEntity) => {
            if (updatedEntity) {
              // Update the entity in the list without refetching
              setEntities(prev => prev.map(entity => 
                entity.id === updatedEntity.id ? updatedEntity : entity
              ));
              // Update selected entity to reflect changes in popup
              setSelectedEntity(updatedEntity);
            } else {
              // Fallback: refetch if no updated entity provided (for other operations)
              fetchEntities(true);
            }
          }}
          type={type}
        />
      )}

      {showEvidenceGallery && (
        <GalleryInspectPopup
          evidence={showEvidenceGallery}
          initialIndex={evidenceGalleryIndex}
          onClose={() => setShowEvidenceGallery(null)}
          showTitleHeader={true}
        />
      )}

      {showAddForm && (
        <PopupShell
          onClose={() => setShowAddForm(false)}
          closeDisabled={isCreating}
          overlayClassName="add-form-overlay"
          panelClassName="add-form"
        >
            <h3>{tEntity('form.title')}</h3>
            <div className="form-group">
              <label>{tEntity('form.name')}</label>
              <input
                type="text"
                value={newEntityData.name}
                onChange={(e) => setNewEntityData(prev => ({...prev, name: e.target.value}))}
                placeholder={tEntity('form.namePlaceholder')}
              />
            </div>
            {type === 'artist' && (
              <div className="form-group">
                <label>{tEntity('form.avatarUrl')}</label>
                <div className="avatar-section">
                  {avatarPreview && (
                    <div className="avatar-preview">
                      <img src={avatarPreview} alt="Avatar preview" />
                      <button 
                        type="button"
                        onClick={() => {
                          setAvatarFile(null);
                          setAvatarPreview(null);
                        }}
                        className="delete-avatar-btn"
                      >
                        {tEntity('form.removeAvatar')}
                      </button>
                    </div>
                  )}
                  <div className="avatar-upload">
                    <input
                      type="file"
                      accept={CDN_IMAGE_ACCEPT}
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        setAvatarFile(file);
                        if (file) {
                          const reader = new FileReader();
                          reader.onloadend = () => {
                            setAvatarPreview(reader.result);
                          };
                          reader.readAsDataURL(file);
                        } else {
                          setAvatarPreview(null);
                        }
                      }}
                      id="avatar-upload-create"
                      style={{ display: 'none' }}
                    />
                    <label htmlFor="avatar-upload-create" className="upload-label">
                      {tEntity('form.selectAvatarFile')}
                    </label>
                  </div>
                </div>
              </div>
            )}
            <div className="form-group">
              <CustomSelect
                label={tEntity('form.verificationState')}
                options={verificationStateFormOptions}
                value={verificationStateFormOptions.find(opt => opt.value === newEntityData.verificationState) || verificationStateFormOptions[0]}
                onChange={(option) => setNewEntityData(prev => ({...prev, verificationState: option?.value || (type === 'song' ? 'pending' : 'unverified')}))}
                width="100%"
              />
            </div>
            <div className="form-group">
              <CustomSelect
                label={tEntity('form.tufVerified')}
                options={tufVerifiedFormOptions}
                value={tufVerifiedFormOptions.find(opt => opt.value === !!newEntityData.tufVerified) || tufVerifiedFormOptions[0]}
                onChange={(option) => setNewEntityData(prev => ({...prev, tufVerified: option?.value === true}))}
                width="100%"
              />
            </div>
            <div className="form-group">
              <label>{tEntity('form.aliases')}</label>
              <div className="alias-input-group">
                <input
                  type="text"
                  value={newAlias}
                  onChange={(e) => setNewAlias(e.target.value)}
                  placeholder={tEntity('form.aliasPlaceholder')}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (newAlias.trim()) {
                        setNewEntityData(prev => ({
                          ...prev,
                          aliases: [...prev.aliases, newAlias.trim()]
                        }));
                        setNewAlias('');
                      }
                    }
                  }}
                />
                <button
                  onClick={() => {
                    if (newAlias.trim()) {
                      setNewEntityData(prev => ({
                        ...prev,
                        aliases: [...prev.aliases, newAlias.trim()]
                      }));
                      setNewAlias('');
                    }
                  }}
                >
                  {tEntity('form.addAlias')}
                </button>
              </div>
              <div className="aliases-list">
                {newEntityData.aliases.map((alias, index) => (
                  <span key={index} className="alias-tag">
                    {alias}
                    <button
                      onClick={() => setNewEntityData(prev => ({
                        ...prev,
                        aliases: prev.aliases.filter((_, i) => i !== index)
                      }))}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
            <div className="form-actions">
              <button
                className="submit-button btn-fill-success"
                onClick={handleCreate}
                disabled={isCreating || !newEntityData.name.trim()}
              >
                {isCreating ? t('loading.creating', { ns: 'common' }) : tEntity('buttons.create')}
              </button>
              <button
                className="cancel-button btn-fill-ghost"
                onClick={() => {
                  setShowAddForm(false);
                  setNewEntityData({
                    name: '',
                    verificationState: type === 'song' ? 'pending' : 'unverified',
                    tufVerified: false,
                    aliases: []
                  });
                  setNewAlias('');
                  setAvatarFile(null);
                  setAvatarPreview(null);
                }}
              >
                {t('buttons.cancel', { ns: 'common' })}
              </button>
            </div>
        </PopupShell>
      )}
    </div>
    </div>
  );
};

export default EntityManagementPage;
