import { routes } from '@/api/routes';
// tuf-search: #SongListPage #songListPage #song #songList — Songs - TUF
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { VirtualList } from '@/components/common/VirtualList';
import api from '@/utils/api';
import { ArtistGenAiChip, MetaTags } from '@/components/common/display';
import { buildStaticPageMeta } from '@/utils/meta';
import { normalizeSongSearchQuery } from '@/utils/normalizeEntitySearchQuery';
import { AdvancedSearchBar } from '@/components/common/AdvancedSearch';
import { Collapsible, CollapsibleContent } from '@/components/common/Collapsible';
import { Tooltip } from '@/components/common/display/Tooltip';
import { FilterIcon, ResetIcon, SortAscIcon, SortDescIcon, SortIcon } from '@/components/common/icons';
import { CustomSelect } from '@/components/common/selectors';
import { formatDuration } from '@/utils/levelHelpers';
import { useSongContext } from '@/contexts/SongContext';
import { getVerificationClass } from '@/utils/Utility';
import { songVerificationSelectOptions, tufVerifiedFilterSelectOptions } from '@/utils/verificationStates';
import './songListPage.css';
import '@/pages/common/sort.css';
import '@/pages/common/search-section.css';

function splitSongSort(sortBy) {
  const match = /^(NAME|ID|DURATION)_(ASC|DESC)$/.exec(sortBy || '');
  if (!match) return { field: 'NAME', order: 'ASC' };
  return { field: match[1], order: match[2] };
}

const SongListPage = () => {
  const { t } = useTranslation(['pages', 'common']);
  const location = useLocation();
  const pageMeta = useMemo(
    () =>
      buildStaticPageMeta({
        title: t('songList.meta.title'),
        description: t('songList.meta.description'),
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
  } = useSongContext();

  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [totalSongs, setTotalSongs] = useState(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  
  // Cancel token ref for race condition prevention
  const abortControllerRef = useRef(null);

  useEffect(() => {
    fetchSongs(true);
    
    // Cleanup: abort any pending requests when component unmounts or dependencies change
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [searchQuery, sortBy, verificationState, tufVerified]);

  const fetchSongs = async (reset = false) => {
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
        setSongs([]);
        setTotalSongs(null);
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
      
      const response = await api.get(routes.database.songs.root(), {
        params,
        signal: abortController.signal
      });
      
      // Check if request was aborted
      if (abortController.signal.aborted) {
        return;
      }

      const data = response.data;
      const newSongs = data.songs || [];
      
      if (reset) {
        setSongs(newSongs);
        setTotalSongs(data.total ?? 0);
      } else {
        setSongs(prev => [...prev, ...newSongs]);
      }

      setHasMore(data.hasMore || false);
      setPage(currentPage + 1);
    } catch (error) {
      // Don't show error if request was cancelled
      if (api.isCancel && api.isCancel(error)) {
        return;
      }
      console.error('Error fetching songs:', error);
    } finally {
      // Only update loading state if request wasn't aborted
      if (!abortController.signal.aborted) {
        setLoading(false);
      }
    }
  };

  const handleLoadMore = () => {
    if (!loading && hasMore) {
      fetchSongs(false);
    }
  };

  const handleSearchChange = (e) => {
    setSearchQuery(normalizeSongSearchQuery(e.target.value));
  };

  const handleVerificationChange = (option) => {
    setVerificationState(option?.value || null);
  };
  
  const handleTufVerifiedChange = (option) => {
    setTufVerified(option?.value === true ? true : null);
  };
  
  const { field: sortField, order: sortOrder } = splitSongSort(sortBy);
  const setSongSort = (field, order) => {
    setSortBy(`${field}_${order}`);
  };

  const resetAll = () => {
    setSearchQuery('');
    setSortBy('NAME_ASC');
    setVerificationState(null);
    setTufVerified(null);
  };

  const sortFieldOptions = [
    { value: 'NAME', label: t('songList.settings.sort.name') },
    { value: 'ID', label: t('songList.settings.sort.id') },
    { value: 'DURATION', label: t('songList.settings.sort.duration') },
  ];

  const verificationStateOptions = songVerificationSelectOptions(t, [
    { value: null, label: t('verification.all', { ns: 'common' }) },
  ]);
  const tufVerifiedFilterOptions = tufVerifiedFilterSelectOptions(t);

  return (
    <div className="song-list-page">
      <MetaTags {...pageMeta} />

      <div className="song-list-container page-content">
        <h1>{t('songList.title')}</h1>

        <div className="search-section">
          <AdvancedSearchBar
            profile="song"
            value={searchQuery}
            onChange={handleSearchChange}
            placeholder={t('songList.search.placeholder')}
            helpLabel={t('songList.buttons.searchHelp')}
            tooltipId="song-search"
          />

          <div className="buttons-row">
            <FilterIcon
              color="#ffffff"
              onClick={() => setFilterOpen((open) => !open)}
              data-tooltip-id="song-filter"
              className={`action-button ${filterOpen || verificationState || tufVerified ? 'active' : ''}`}
            />
            <SortIcon
              color="#ffffff"
              onClick={() => setSortOpen((open) => !open)}
              data-tooltip-id="song-sort"
              className={`action-button ${sortOpen ? 'active' : ''}`}
            />
            <ResetIcon
              color="#ffffff"
              onClick={resetAll}
              data-tooltip-id="song-reset"
              className="action-button"
            />
          </div>

          <Tooltip id="song-search" place="bottom" noArrow>
            {t('songList.toolTip.search')}
          </Tooltip>
          <Tooltip id="song-filter" place="bottom" noArrow>
            {t('songList.toolTip.filter')}
          </Tooltip>
          <Tooltip id="song-sort" place="bottom" noArrow>
            {t('songList.toolTip.sort')}
          </Tooltip>
          <Tooltip id="song-reset" place="bottom" noArrow>
            {t('songList.toolTip.reset')}
          </Tooltip>
        </div>

        <div className="input-setting">
          <Collapsible
            open={filterOpen}
            onOpenChange={setFilterOpen}
            revealOverflow
            duration="0.5s"
            easing="cubic-bezier(0.4, 0, 0.2, 1)"
          >
            <CollapsibleContent>
              <div className="filter settings-class">
                <h2 className="setting-title">{t('songList.settings.filter.title')}</h2>
                <div className="filter-section">
                  <div className="filter-row">
                    <CustomSelect
                      options={verificationStateOptions}
                      value={verificationStateOptions.find(opt => opt.value === verificationState) || verificationStateOptions[0]}
                      onChange={handleVerificationChange}
                      label={t('songList.filter.verificationState')}
                      width="12rem"
                    />
                    <CustomSelect
                      options={tufVerifiedFilterOptions}
                      value={tufVerifiedFilterOptions.find(opt => opt.value === tufVerified) || tufVerifiedFilterOptions[0]}
                      onChange={handleTufVerifiedChange}
                      label={t('songList.filter.tufVerified')}
                      width="12rem"
                    />
                  </div>
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>

          <Collapsible
            open={sortOpen}
            onOpenChange={setSortOpen}
            revealOverflow
            duration="0.5s"
            easing="cubic-bezier(0.4, 0, 0.2, 1)"
          >
            <CollapsibleContent>
              <div className="sort sort-class">
                <h2 className="setting-title">{t('songList.settings.sort.title')}</h2>
                <div className="sort-option">
                  <CustomSelect
                    value={sortFieldOptions.find(option => option.value === sortField) || sortFieldOptions[0]}
                    onChange={(option) => setSongSort(option?.value || 'NAME', sortOrder)}
                    options={sortFieldOptions}
                    label={t('songList.settings.sort.header')}
                    width="12rem"
                  />
                  <div className="order">
                    <p>{t('songList.settings.sort.order')}</p>
                    <Tooltip id="song-asc" place="bottom" noArrow>
                      {t('songList.toolTip.orderAsc')}
                    </Tooltip>
                    <Tooltip id="song-desc" place="bottom" noArrow>
                      {t('songList.toolTip.orderDesc')}
                    </Tooltip>
                    <div className="wrapper">
                      <SortAscIcon
                        className="svg-fill"
                        data-tooltip-id="song-asc"
                        style={{ backgroundColor: sortOrder === 'ASC' ? 'rgba(255, 255, 255, 0.7)' : '' }}
                        onClick={() => setSongSort(sortField, 'ASC')}
                      />
                      <SortDescIcon
                        className="svg-fill"
                        data-tooltip-id="song-desc"
                        style={{ backgroundColor: sortOrder === 'DESC' ? 'rgba(255, 255, 255, 0.7)' : '' }}
                        onClick={() => setSongSort(sortField, 'DESC')}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>
        </div>

        {totalSongs != null && (
          <span className="total-search-results">
            {t('totalResults', { ns: 'common', count: totalSongs })}
          </span>
        )}

        {loading && songs.length === 0 ? (
          <div className="loader-shell loader-shell--tall">
            <div className="loader loader-relative" />
          </div>
        ) : songs.length > 0 ? (
          <VirtualList
            style={{ paddingBottom: "7rem", minHeight: "50vh" }}
            items={songs}
            loadMore={handleLoadMore}
            hasMore={hasMore}
            overscan={800}
            grid
            listClassName="song-cards-grid"
            loader={<div className="loader loader-relative"></div>}
            endMessage={
              songs.length > 0 && (
                <p className="end-message">
                  <b>{t('songList.infScroll.end')}</b>
                </p>
              )
            }
            renderItem={(song) => (
              <Link
                className="song-card"
                to={`/songs/${song.id}`}
              >
                <div className="song-card-content">
                  <h3 className="song-card-name">
                    <span className="song-card-name-text">{song.name}</span>
                    {song.durationMs > 0 && (
                      <span
                        className="song-card-duration"
                        aria-label={t('songList.duration.aria', {
                          duration: formatDuration(song.durationMs),
                        })}
                      >
                        {formatDuration(song.durationMs)}
                      </span>
                    )}
                  </h3>
                  {song.aliases && song.aliases.length > 0 && (
                    <div className="song-card-aliases">
                      {song.aliases.slice(0, 2).map((alias) => (
                        <span key={alias.id} className="alias-tag">{alias.alias}</span>
                      ))}
                      {song.aliases.length > 2 && (
                        <span className="alias-more">+{song.aliases.length - 2}</span>
                      )}
                    </div>
                  )}
                  {song.credits && song.credits.length > 0 && (
                    <div className="song-card-artists">
                      {song.credits.slice(0, 2).map((credit) => (
                        <div key={credit.id} className="artist-item">
                          {credit.artist?.avatarUrl && (
                            <img
                              src={credit.artist.avatarUrl}
                              alt={credit.artist.name}
                              className="artist-avatar-small"
                            />
                          )}
                          <span className="artist-name">{credit.artist?.name || 'Unknown'}</span>
                          <ArtistGenAiChip artist={credit.artist} link={false} />
                        </div>
                      ))}
                      {song.credits.length > 2 && (
                        <span className="artist-more">+{song.credits.length - 2}</span>
                      )}
                    </div>
                  )}
                  <div className="song-card-verification">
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
              </Link>
            )}
            computeItemKey={(index, song) => song?.id ?? index}
          />
        ) : (
          <div className="no-songs">
            <p>{t('songList.noSongs')}</p>
          </div>
        )}

      </div>
    </div>
  );
};

export default SongListPage;
