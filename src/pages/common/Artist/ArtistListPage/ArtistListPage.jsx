import { routes } from '@/api/routes';
// tuf-search: #ArtistListPage #artistListPage #artist #artistList — Artists - TUF
import React, { useState, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { VirtualList } from '@/components/common/VirtualList';
import api from '@/utils/api';
import { useDebouncedRequest } from '@/hooks/useDebouncedRequest';
import { ArtistGenAiChip, MetaTags } from '@/components/common/display';
import { buildStaticPageMeta } from '@/utils/meta';
import { normalizeArtistSearchQuery } from '@/utils/normalizeEntitySearchQuery';
import { SearchField } from '@/components/common/SearchField';
import { CustomSelect } from '@/components/common/selectors';
import { useArtistContext } from '@/contexts/ArtistContext';
import './artistListPage.css';
import '@/pages/common/search-section.css';
import { getVerificationClass } from '@/utils/Utility';
import { artistVerificationSelectOptions, tufVerifiedFilterSelectOptions } from '@/utils/verificationStates';

const ArtistListPage = () => {
  const { t } = useTranslation(['pages', 'common']);
  const location = useLocation();
  const pageMeta = useMemo(
    () =>
      buildStaticPageMeta({
        title: t('artistList.meta.title'),
        description: t('artistList.meta.description'),
        pathname: location.pathname,
        image: '/og-image.jpg',
        type: 'website',
      }),
    [t, location.pathname],
  );
  const {
    searchQuery,
    sortBy,
    verificationState,
    tufVerified,
    setSearchQuery,
    setSortBy,
    setVerificationState,
    setTufVerified,
  } = useArtistContext();

  const [artists, setArtists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [totalArtists, setTotalArtists] = useState(null);

  // Debounced + cancellation-aware request runner. Search/filter/sort changes
  // wait 500ms (collapsing rapid keystrokes); pagination uses `flush` so
  // infinite scroll fires immediately when the user reaches the bottom.
  const runRequest = useDebouncedRequest(500);

  useEffect(() => {
    fetchArtists(true);
  }, [searchQuery, sortBy, verificationState, tufVerified]);

  const fetchArtists = async (reset = false) => {
    if (reset) {
      setLoading(true);
      setPage(1);
      setArtists([]);
      setTotalArtists(null);
    }

    const currentPage = reset ? 1 : page;
    const params = {
      page: currentPage,
      limit: 50,
      search: searchQuery,
      sort: sortBy
    };

    if (verificationState) {
      params.verificationState = verificationState;
    }
    if (tufVerified === true) {
      params.tufVerified = true;
    }

    const runner = reset ? runRequest : runRequest.flush;
    try {
      const response = await runner(({ signal }) =>
        api.get(routes.database.artists.root(), { params, signal })
      );

      const data = response.data;
      const newArtists = data.artists || [];

      if (reset) {
        setArtists(newArtists);
        setTotalArtists(data.total ?? 0);
      } else {
        setArtists(prev => [...prev, ...newArtists]);
      }

      // If no artists returned, there's no more data regardless of hasMore flag
      setHasMore(newArtists.length > 0 && (data.hasMore || false));
      setPage(currentPage + 1);
      setLoading(false);
    } catch (error) {
      if (axios.isCancel(error)) return; // superseded by a newer request
      console.error('Error fetching artists:', error);
      setLoading(false);
    }
  };

  const handleLoadMore = () => {
    if (!loading && hasMore) {
      fetchArtists(false);
    }
  };

  const handleSearchChange = (e) => {
    setSearchQuery(normalizeArtistSearchQuery(e.target.value));
  };
  
  const handleVerificationChange = (option) => {
    setVerificationState(option?.value || null);
  };
  
  const handleTufVerifiedChange = (option) => {
    setTufVerified(option?.value === true ? true : null);
  };
  
  const handleSortChange = (option) => {
    setSortBy(option?.value || 'NAME_ASC');
  };

  const sortOptions = [
    { value: 'NAME_ASC', label: t('artistList.sort.nameAsc') },
    { value: 'NAME_DESC', label: t('artistList.sort.nameDesc') },
    { value: 'ID_ASC', label: t('artistList.sort.idAsc') },
    { value: 'ID_DESC', label: t('artistList.sort.idDesc') }
  ];

  const verificationStateOptions = artistVerificationSelectOptions(t, [
    { value: null, label: t('verification.all', { ns: 'common' }) },
  ]);
  const tufVerifiedFilterOptions = tufVerifiedFilterSelectOptions(t);

  return (
    <div className="artist-list-page">
      <MetaTags {...pageMeta} />

      <div className="artist-list-container page-content">
        <h1>{t('artistList.title')}</h1>

        <div className="artist-list-controls">
          <div className="search-container">
            <SearchField
              type="text"
              autoComplete='off'
              className="search-input"
              placeholder={t('artistList.search.placeholder')}
              value={searchQuery}
              onChange={handleSearchChange}
            />
          </div>

          <div className="filter-container">
            <CustomSelect
              options={verificationStateOptions}
              value={verificationStateOptions.find(opt => opt.value === verificationState) || verificationStateOptions[0]}
              onChange={handleVerificationChange}
              label={t('artistList.filter.verificationState')}
              width="12rem"
            />
          </div>

          <div className="filter-container">
            <CustomSelect
              options={tufVerifiedFilterOptions}
              value={tufVerifiedFilterOptions.find(opt => opt.value === tufVerified) || tufVerifiedFilterOptions[0]}
              onChange={handleTufVerifiedChange}
              label={t('artistList.filter.tufVerified')}
              width="12rem"
            />
          </div>

          <div className="sort-container">
            <CustomSelect
              options={sortOptions}
              value={sortOptions.find(opt => opt.value === sortBy) || sortOptions[0]}
              onChange={handleSortChange}
              label={t('artistList.sort.label')}
              width="12rem"
            />
          </div>
        </div>

        {totalArtists != null && (
          <span className="total-search-results">
            {t('totalResults', { ns: 'common', count: totalArtists })}
          </span>
        )}

        {loading && artists.length === 0 ? (
          <div className="loader-shell loader-shell--tall">
            <div className="loader loader-relative" />
          </div>
        ) : (
          <VirtualList
            style={{ paddingBottom: "7rem", minHeight: "50vh" }}
            items={artists}
            loadMore={handleLoadMore}
            hasMore={hasMore}
            overscan={800}
            grid
            listClassName="artist-cards-grid"
            loader={<div className="loader loader-relative"></div>}
            endMessage={
              artists.length > 0 && (
                <p className="end-message">
                  <b>{t('artistList.infScroll.end')}</b>
                </p>
              )
            }
            renderItem={(artist) => (
              <Link
                className="artist-card"
                to={`/artists/${artist.id}`}
              >
                {artist.avatarUrl && (
                  <div className="artist-card-avatar">
                    <img src={artist.avatarUrl} alt={artist.name} />
                  </div>
                )}
                <div className="artist-card-content">
                  <h3 className="artist-card-name">{artist.name}</h3>
                  {artist.aliases && artist.aliases.length > 0 && (
                    <div className="artist-card-aliases">
                      {artist.aliases.slice(0, 2).map((alias) => (
                        <span key={alias.id} className="alias-tag">{alias.alias}</span>
                      ))}
                      {artist.aliases.length > 2 && (
                        <span className="alias-more">+{artist.aliases.length - 2}</span>
                      )}
                    </div>
                  )}
                  <div className="artist-card-verification">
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
              </Link>
            )}
            computeItemKey={(index, artist) => artist?.id ?? index}
          />
        )}

        {!loading && artists.length === 0 && (
          <div className="no-artists">
            <p>{t('artistList.noArtists')}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ArtistListPage;
