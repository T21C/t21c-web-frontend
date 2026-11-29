import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '@/utils/api';
import { routes } from '@/api/routes';
import { CustomSelect } from '@/components/common/selectors';
import { formatDate } from '@/utils/Utility';
import BadgeAwardManagePopup from './BadgeAwardManagePopup';
import '@/pages/common/search-section.css';
import '@/components/requests/levelRequests.css';

const STATUSES = ['all', 'pending', 'approved', 'rejected', 'withdrawn'];

const BadgeAwardRequestBrowser = ({ definitions = [] }) => {
  const { t, i18n } = useTranslation(['pages', 'common']);
  const [reviews, setReviews] = useState([]);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState(null);
  const [granting, setGranting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchQuery(searchInput.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(async (controller) => {
    setLoading(true);
    setError(false);
    try {
      const response = await api.get(routes.admin.badges.reviews(), {
        params: { status: statusFilter },
        signal: controller?.signal,
      });
      setReviews(response.data?.reviews ?? []);
    } catch (err) {
      if (api.isCancel?.(err) || err?.code === 'ERR_CANCELED') return;
      setError(true);
      setReviews([]);
    } finally {
      if (!controller?.signal?.aborted) setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller);
    return () => controller.abort();
  }, [load]);

  const statusOptions = useMemo(() => STATUSES.map((value) => ({
    value,
    label: value === 'all'
      ? t('badges.admin.statusAll', { defaultValue: 'All' })
      : t(`badges.admin.status${value[0].toUpperCase()}${value.slice(1)}`, { defaultValue: value }),
  })), [t]);

  const filtered = useMemo(() => {
    const needle = searchQuery.toLowerCase();
    if (!needle) return reviews;
    return reviews.filter((review) => (
      `${review.badgeName || ''} ${review.ownerName || ''} ${review.requesterName || ''} ${review.reason || ''} #${review.id}`
        .toLowerCase()
        .includes(needle)
    ));
  }, [reviews, searchQuery]);

  const openRequest = async (id) => {
    try {
      const response = await api.get(routes.admin.badges.review(id));
      setSelected(response.data?.review || null);
      setGranting(false);
    } catch (err) {
      toast.error(err?.response?.data?.error || t('badges.admin.reviewsError', { defaultValue: 'Could not load requests' }));
    }
  };

  const closePopup = () => {
    setSelected(null);
    setGranting(false);
  };

  return (
    <div className="level-requests">
      <div className="search-section">
        <div className="search-row">
          <input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder={t('badges.admin.searchRequestsPlaceholder', { defaultValue: 'Badge, owner, or reason' })}
            aria-label={t('badges.admin.searchRequests', { defaultValue: 'Search' })}
            className={searchInput.trim() !== searchQuery ? 'search-pending' : ''}
          />
        </div>
        <div className="buttons-row">
          <CustomSelect
            label={t('badges.admin.reviewStatus', { defaultValue: 'Status' })}
            options={statusOptions}
            value={statusOptions.find((option) => option.value === statusFilter) || statusOptions[0]}
            onChange={(option) => setStatusFilter(option?.value || 'pending')}
            width="12rem"
            isSearchable={false}
          />
          <button
            type="button"
            className="level-requests__export-btn"
            onClick={() => {
              setSelected(null);
              setGranting(true);
            }}
          >
            {t('badges.admin.grantBadge', { defaultValue: 'Grant badge' })}
          </button>
        </div>
      </div>

      {error && <p>{t('badges.admin.reviewsError', { defaultValue: 'Could not load requests' })}</p>}
      {loading && !reviews.length && <p>{t('badges.admin.loadingReviews', { defaultValue: 'Loading requests…' })}</p>}
      {!loading && !error && !filtered.length && (
        <p className="badge-admin-page__empty">{t('badges.admin.noReviews', { defaultValue: 'No requests.' })}</p>
      )}

      <div className="level-requests level-requests__list">
        {filtered.map((review) => {
          const reasonText = typeof review.reason === 'string' ? review.reason.trim() : '';
          return (
            <button
              key={review.id}
              type="button"
              className={`level-requests__card level-requests__card--${review.status}${selected?.id === review.id ? ' level-requests__card--active' : ''}`}
              onClick={() => openRequest(review.id)}
            >
              <span className="level-requests__card-body">
                <strong>{review.badgeName || `#${review.definitionId}`}</strong>
                <span className="level-requests__card-meta">
                  <span>#{review.id}</span>
                  <span>{t(`badges.admin.status${(review.status || 'pending')[0].toUpperCase()}${(review.status || 'pending').slice(1)}`, { defaultValue: review.status })}</span>
                  {review.ownerName && (
                    <span>{review.ownerName} · {review.ownerType}</span>
                  )}
                  {review.requesterName && <span>{review.requesterName}</span>}
                  {review.createdAt && (
                    <span>{formatDate(review.createdAt, i18n.language)}</span>
                  )}
                </span>
                {reasonText && (
                  <span className="level-requests__card-reason">{reasonText}</span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {(selected || granting) && (
        <BadgeAwardManagePopup
          request={granting ? null : selected}
          definitions={definitions}
          onClose={closePopup}
          onSaved={() => {
            load();
          }}
        />
      )}
    </div>
  );
};

export default BadgeAwardRequestBrowser;
