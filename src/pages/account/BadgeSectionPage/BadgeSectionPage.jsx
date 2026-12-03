import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '@/utils/api';
import { routes } from '@/api/routes';
import { ScoreCard } from '@/components/cards';
import { MetaTags } from '@/components/common/display';
import BadgeIcon from '@/components/common/display/BadgeIcon';
import { CameraIcon } from '@/components/common/icons';
import { CustomSelect } from '@/components/common/selectors';
import BadgeAwardRequestPopup from '@/components/popups/Badges/BadgeAwardRequestPopup';
import { buildStaticPageMeta } from '@/utils/meta';
import { useDifficultyContext } from '@/contexts/DifficultyContext';
import { profileDifficultyClearCounts } from '@/utils/profileIconSlots';
import { buildDifficultyBadgeMatrix } from './difficultyBadgeMatrix';
import DifficultyBadgeGrid from './DifficultyBadgeGrid';
import './badgeSectionPage.css';

const SLOT_COUNT = 5;

const OPEN_STEP = 10000;

function formatBadgeAmount(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '';
  const rounded = Math.round(amount * 100) / 100;
  if (Math.abs(rounded) < 1e-9) return '0';
  if (Math.abs(rounded - Math.round(rounded)) < 1e-9) return String(Math.round(rounded));
  return String(rounded);
}

function openEnded(bar) {
  if (!bar) return false;
  return Math.abs(Number(bar.to) - Number(bar.from)) >= OPEN_STEP;
}

function barCollapsed(bar) {
  return Boolean(bar) && Number(bar.from) === Number(bar.to) && !openEnded(bar);
}

function atMaxTier(badge) {
  if (!(Number(badge?.tier) > 0)) return false;
  const max = Number(badge?.maxTier);
  if (Number.isFinite(max) && max >= 1) return Number(badge.tier) >= max;
  return barCollapsed(badge?.bar);
}

function barPercent(bar, earned) {
  if (!bar) return 0;
  const from = Number(bar.from);
  const to = Number(bar.to);
  if (openEnded(bar)) return earned ? 100 : 0;
  if (from === to) return earned ? 100 : 0;
  const ratio = (Number(bar.value) - from) / (to - from);
  return Math.max(0, Math.min(100, ratio * 100));
}

function unitWord(unit, credit, t) {
  if (!unit || unit === 'id') return '';
  const one = Math.abs(Math.abs(Number(credit)) - 1) < 1e-9;
  const key = one ? unit.replace(/s$/, '') : unit;
  const fallback = {
    day: 'day',
    days: 'days',
    key: 'key',
    keys: 'keys',
    perfect: 'perfect',
    perfects: 'perfects',
  };
  return t(`badges.units.${key}`, { defaultValue: fallback[key] || key });
}

function comparePlacement(left, right) {
  const byOrder = (Number(left.sortOrder) || 0) - (Number(right.sortOrder) || 0);
  if (byOrder) return byOrder;
  return String(left.name || '').localeCompare(String(right.name || ''));
}

function badgeSections(badges) {
  const named = new Map();
  const ungrouped = [];
  for (const badge of badges) {
    if (badge.groupId === null || badge.groupId === undefined) {
      ungrouped.push(badge);
      continue;
    }
    const key = String(badge.groupId);
    let section = named.get(key);
    if (!section) {
      section = {
        key,
        name: badge.groupName || '',
        sortOrder: Number(badge.groupSortOrder) || 0,
        badges: [],
      };
      named.set(key, section);
    }
    section.badges.push(badge);
  }
  const sections = [...named.values()].sort((left, right) => {
    const byOrder = left.sortOrder - right.sortOrder;
    if (byOrder) return byOrder;
    return String(left.name).localeCompare(String(right.name));
  });
  for (const section of sections) section.badges.sort(comparePlacement);
  ungrouped.sort(comparePlacement);
  if (ungrouped.length) {
    sections.push({ key: 'ungrouped', name: null, sortOrder: Number.POSITIVE_INFINITY, badges: ungrouped });
  }
  return sections;
}

function badgeCreditText(badge, t) {
  if (badge.credit == null) return '';
  const stat = badge.stat || 'barThenNumber';
  if (stat === 'tier' || stat === 'bar') return '';
  const credit = formatBadgeAmount(badge.credit);
  if (credit === '' || credit === '0') return '';
  if (badge.unit === 'id') {
    return t('badges.creditChart', { credit, defaultValue: 'Chart {{credit}}' });
  }
  const unit = unitWord(badge.unit, badge.credit, t);
  const showNext = badge.nextRequirement != null && !openEnded(badge.bar) && !atMaxTier(badge);
  if (!showNext) {
    return unit
      ? t('badges.creditUnit', { credit, unit, defaultValue: '{{credit}} {{unit}}' })
      : credit;
  }
  const next = formatBadgeAmount(badge.nextRequirement);
  return unit
    ? t('badges.creditNextUnit', { credit, next, unit, defaultValue: '{{credit}} / {{next}} {{unit}}' })
    : t('badges.credit', { credit, next });
}

const BadgeSectionContent = ({ audience, ownerId }) => {
  const { t } = useTranslation('pages');
  const { difficulties, difficultyDict, loading: loadingDifficulties } = useDifficultyContext();
  const location = useLocation();
  const [payload, setPayload] = useState(null);
  const [slots, setSlots] = useState([]);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [tone, setTone] = useState('all');
  const [requestBadge, setRequestBadge] = useState(null);
  const [editingRequest, setEditingRequest] = useState(null);

  const pageMeta = useMemo(
    () => buildStaticPageMeta({
      title: t('badges.meta.title'),
      description: t('badges.meta.description'),
      pathname: location.pathname,
      noindex: true,
    }),
    [t, location.pathname],
  );

  const load = useCallback(async () => {
    if (!ownerId) return;
    try {
      const route = audience === 'creator'
        ? routes.badgesV3.creator(ownerId)
        : routes.badgesV3.player(ownerId);
      const res = await api.get(route);
      setPayload(res.data);
      setSlots(res.data?.equippedIds ?? []);
    } catch {
      toast.error(t('badges.loadFailed'));
    }
  }, [audience, ownerId, t]);

  useEffect(() => {
    load();
  }, [load]);

  const badges = payload?.badges ?? [];
  const byId = useMemo(() => new Map(badges.map((badge) => [badge.id, badge])), [badges]);
  const statusOptions = useMemo(() => [
    { value: 'all', label: t('badges.statusAll') },
    { value: 'earned', label: t('badges.statusEarned') },
    { value: 'locked', label: t('badges.statusLocked') },
    { value: 'equipped', label: t('badges.statusEquipped') },
  ], [t]);
  const toneOptions = useMemo(() => [
    { value: 'all', label: t('badges.toneAll') },
    { value: 'purple', label: t('badges.tonePurple') },
    { value: 'plain', label: t('badges.tonePlain') },
  ], [t]);
  const progress = audience === 'player' ? payload?.difficultyProgress : null;
  const matrix = useMemo(() => {
    if (!progress || loadingDifficulties || !difficulties.length) return null;
    const clearCounts = profileDifficultyClearCounts(progress.clearsByDifficulty, progress.worldsFirstByDifficulty, difficultyDict);
    return buildDifficultyBadgeMatrix({ badges, difficulties, clearCounts });
  }, [progress, loadingDifficulties, difficulties, difficultyDict, badges]);
  const listedBadges = useMemo(() => matrix
    ? matrix.otherBadges.concat(matrix.rows.flatMap(row => row.cells.flatMap(cell => cell.badges)))
    : badges, [matrix, badges]);
  const visibleBadges = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return listedBadges.filter((badge) => {
      if (needle && !`${badge.name || ''} ${badge.description || ''}`.toLowerCase().includes(needle)) return false;
      if (status === 'earned' && !badge.earned) return false;
      if (status === 'locked' && badge.earned) return false;
      if (status === 'equipped' && !slots.includes(badge.id)) return false;
      if (tone === 'purple' && !badge.purple) return false;
      if (tone === 'plain' && badge.purple) return false;
      return true;
    });
  }, [listedBadges, query, status, tone, slots]);
  const visible = useMemo(() => new Set(visibleBadges), [visibleBadges]);
  const filtering = Boolean(query.trim() || status !== 'all' || tone !== 'all');
  const matrixRows = useMemo(() => {
    if (!matrix) return [];
    if (!filtering) return matrix.rows;
    // Apply the filters to displayed badges after deriving the cell's state from all earned badges.
    return matrix.rows.map(row => ({
      ...row,
      cells: row.cells.map(cell => ({ ...cell, badges: cell.badges.filter(badge => visible.has(badge)) }))
        .filter(cell => cell.badges.length),
    })).filter(row => row.cells.length);
  }, [matrix, visible, filtering]);
  const sections = useMemo(() => badgeSections(
    matrix ? matrix.otherBadges.filter(badge => visible.has(badge)) : visibleBadges,
  ), [matrix, visible, visibleBadges]);

  const toggle = (badge) => {
    if (!payload?.canEquip || !badge.earned) return;
    setSlots((current) => {
      if (current.includes(badge.id)) return current.filter((id) => id !== badge.id);
      if (current.length >= SLOT_COUNT) return current;
      return [...current, badge.id];
    });
  };

  const move = (index, delta) => {
    setSlots((current) => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const openRequest = async (badge) => {
    const pendingId = badge.pendingRequests?.[0]?.id;
    if (!pendingId) {
      setEditingRequest(null);
      setRequestBadge(badge);
      return;
    }
    try {
      const res = await api.get(routes.badgesV3.request(pendingId));
      setEditingRequest(res.data?.request ?? null);
      setRequestBadge(badge);
    } catch (error) {
      toast.error(error?.response?.data?.error || t('badges.request.editFailed', { defaultValue: 'Could not open the request' }));
    }
  };

  const closeRequestPopup = () => {
    setRequestBadge(null);
    setEditingRequest(null);
  };

  const save = async () => {
    try {
      const route = audience === 'creator'
        ? routes.badgesV3.equipCreator(ownerId)
        : routes.badgesV3.equipPlayer(ownerId);
      const res = await api.put(route, { badgeIds: slots });
      setPayload(res.data);
      setSlots(res.data?.equippedIds ?? []);
      toast.success(t('badges.saved'));
    } catch {
      toast.error(t('badges.saveFailed'));
    }
  };

  const renderBadge = (badge) => {
    const creditText = badgeCreditText(badge, t);
    const stat = badge.stat || 'barThenNumber';
    const showBar = badge.bar && stat !== 'tier' && (barPercent(badge.bar, badge.earned) > 0 || creditText);
    const confirms = (badge.confirm || []).filter((row) => row.clear);
    const legendary = String(badge.tierLabel || '').toLowerCase() === 'legendary';
    const maxed = atMaxTier(badge);
    return (
      <article
        key={badge.id}
        className={[
          'badge-section__card',
          badge.earned && 'badge-section__card--earned',
          badge.purple && 'badge-section__card--purple',
          legendary && 'badge-section__card--legendary',
          badge.manual && 'badge-section__card--review',
          slots.includes(badge.id) && 'badge-section__card--slotted',
        ].filter(Boolean).join(' ')}
      >
        {badge.manual && (
          <span
            className="badge-section__review"
            tabIndex={0}
            role="img"
            aria-label={t('badges.reviewHint', { defaultValue: 'A reviewer awards this badge. The clear video needs to show a webcam.' })}
            data-hint={t('badges.reviewHint', { defaultValue: 'A reviewer awards this badge. The clear video needs to show a webcam.' })}
          >
            <CameraIcon size={16} color="currentColor" />
          </span>
        )}
        {payload?.canEquip && badge.requestable && (
          <div className="badge-section__request">
            <button
              type="button"
              className="btn-fill-secondary"
              onClick={() => openRequest(badge)}
            >
              {(badge.pendingRequests || []).length > 0
                ? t('badges.request.edit', { defaultValue: 'Edit request' })
                : t('badges.request.submit', { defaultValue: 'Submit request' })}
            </button>
          </div>
        )}
        <button
          type="button"
          className="badge-section__card-main"
          onClick={() => toggle(badge)}
          disabled={!payload?.canEquip || !badge.earned}
        >
          <span className="badge-section__plate">
            <BadgeIcon icon={badge.icon} className="badge-section__icon" />
          </span>
          <span className="badge-section__copy">
            <span className="badge-section__headline">
              <span className="badge-section__name">{badge.name}</span>
              {badge.earned && badge.tier > 0 && (
                <span className={`badge-section__tier${maxed ? ' badge-section__tier--max' : ''}`}>
                  {maxed
                    ? t('badges.maxTier', { defaultValue: 'Max tier' })
                    : t('badges.tier', { tier: badge.tier })}
                </span>
              )}
              {badge.tierLabel && <span className="badge-section__label">{badge.tierLabel}</span>}
            </span>
            {badge.description && <span className="badge-section__desc" title={badge.description}>{badge.description}</span>}
          </span>
        </button>
        {(showBar || creditText) && (
          <div className="badge-section__meter">
            {showBar && (
              <div className="badge-section__bar" aria-hidden="true">
                <span style={{ width: `${barPercent(badge.bar, badge.earned)}%` }} />
              </div>
            )}
            {creditText && <span className="badge-section__credit">{creditText}</span>}
          </div>
        )}
        {confirms.length > 0 && (
          <div className="badge-section__confirms">
            {confirms.map((row) => (
              <ScoreCard key={row.passId} scoreData={row.clear} mode="compact" />
            ))}
          </div>
        )}
      </article>
    );
  };

  return (
    <main className="badge-section">
      <MetaTags {...pageMeta} />
      <h1>{t('badges.title')}</h1>
      <div className="badge-section__slots">
        {Array.from({ length: SLOT_COUNT }, (_, index) => {
          const badge = byId.get(slots[index]);
          return (
            <div key={index} className={`badge-section__slot${badge?.purple ? ' badge-section__slot--purple' : ''}`}>
              {badge ? (
                <>
                  <BadgeIcon icon={badge.icon} className="badge-section__icon" />
                  <span>{badge.name}</span>
                  {badge.tierLabel && <span className="badge-section__label">{badge.tierLabel}</span>}
                  {payload?.canEquip && (
                    <span className="badge-section__slot-actions">
                      <button type="button" onClick={() => move(index, -1)} aria-label="Move left">←</button>
                      <button type="button" onClick={() => move(index, 1)} aria-label="Move right">→</button>
                      <button type="button" onClick={() => toggle(badge)} aria-label="Remove">×</button>
                    </span>
                  )}
                </>
              ) : (
                <span className="badge-section__empty">—</span>
              )}
            </div>
          );
        })}
      </div>
      {payload?.canEquip && (
        <button type="button" className="badge-section__save" onClick={save}>{t('badges.saveEquip')}</button>
      )}
      {listedBadges.length > 0 && (
        <div className="badge-section__filters">
          <label className="badge-section__search">
            <span>{t('badges.search')}</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('badges.searchPlaceholder')}
              aria-label={t('badges.search')}
            />
          </label>
          <CustomSelect
            label={t('badges.status')}
            options={statusOptions}
            value={statusOptions.find((option) => option.value === status) ?? statusOptions[0]}
            onChange={(option) => setStatus(option?.value || 'all')}
            width="12rem"
            isSearchable={false}
          />
          <CustomSelect
            label={t('badges.tone')}
            options={toneOptions}
            value={toneOptions.find((option) => option.value === tone) ?? toneOptions[0]}
            onChange={(option) => setTone(option?.value || 'all')}
            width="12rem"
            isSearchable={false}
          />
          <p className="badge-section__count">{t('badges.showing', { count: visibleBadges.length, total: listedBadges.length })}</p>
        </div>
      )}
      <div className="badge-section__groups">
        {matrixRows.length > 0 && <DifficultyBadgeGrid playerId={ownerId} rows={matrixRows} renderBadge={renderBadge} />}
        {badges.length === 0 && !matrix && <p>{t('badges.empty')}</p>}
        {listedBadges.length > 0 && visibleBadges.length === 0 && <p>{t('badges.noMatches')}</p>}
        {sections.map((section) => (
          <section key={section.key} className="badge-section__group">
            <h2 className="badge-section__group-title">
              {section.name || t('badges.ungrouped')}
            </h2>
            <div className="badge-section__grid">
              {section.badges.map(renderBadge)}
            </div>
          </section>
        ))}
      </div>
      {requestBadge && (
        <BadgeAwardRequestPopup
          key={editingRequest?.id || 'new'}
          audience={audience}
          ownerId={ownerId}
          badge={requestBadge}
          request={editingRequest}
          onClose={closeRequestPopup}
          onSaved={load}
        />
      )}
    </main>
  );
};

export default function BadgeSectionPage({ audience }) {
  const { creatorId, playerId } = useParams();
  const ownerId = audience === 'creator' ? creatorId : playerId;
  return <BadgeSectionContent key={`${audience}:${ownerId}`} audience={audience} ownerId={ownerId} />;
}
