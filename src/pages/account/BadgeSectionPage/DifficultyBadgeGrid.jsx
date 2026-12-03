import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ProfileDifficultyPanel from '@/components/account/ProfileHeader/ProfileDifficultyPanel';
import { difficultyBadgeDisc, getDifficultyBadgeArt } from '@/utils/difficultyBadgeArt';
import { ICON_SIZE, selectIconSize } from '@/utils/Utility';
import DifficultyChartList from './DifficultyChartList';
import './difficultyBadgeMatrix.css';

function panelCell(cell, t) {
  const name = cell.difficulty?.name || cell.key;
  const regular = cell.state === 'locked' || cell.state === 'clear';
  const art = getDifficultyBadgeArt(cell.key, cell.state);
  const [diameter, centerY = .5] = difficultyBadgeDisc(cell.key, cell.state);
  const artScale = 1 / diameter;
  const tooltip = t('profile.funFacts.difficultyHeaderGridCellTooltip', { name, count: cell.clearCount });
  return {
    key: cell.key,
    name,
    state: cell.state,
    artScale,
    style: {
      '--badge-art-scale': artScale,
      '--badge-top-space': (1 - 2 * centerY) / diameter,
    },
    lit: cell.state !== 'locked',
    icon: regular ? selectIconSize(cell.difficulty?.icon, ICON_SIZE.MEDIUM) || art : art,
    fallbackIcon: regular ? art : undefined,
    fallbackText: regular ? cell.key : cell.state.toUpperCase(),
    tooltip: regular ? tooltip : `${tooltip} · ${t(`badges.difficultyMatrix.states.${cell.state}`)}`,
  };
}

const states = ['locked', 'clear', 'wf', 'pp', 'wfpp'];

export default function DifficultyBadgeGrid({ rows, renderBadge, playerId }) {
  const { t } = useTranslation('pages');
  const [selectedKey, setSelectedKey] = useState(null);
  const id = useId();
  const byFamily = new Map();
  let selected;
  for (const row of rows) {
    if (!row.cells.length) continue;
    const key = row.key === 'GQ' || row.key === 'UQ' ? 'quantum' : row.key;
    if (!byFamily.has(key)) byFamily.set(key, []);
    const group = byFamily.get(key);
    for (const cell of row.cells) {
      if (cell.key === selectedKey) selected = cell;
      group.push(panelCell(cell, t));
    }
  }
  if (!byFamily.size) return null;
  const groups = Array.from(byFamily, ([key, cells]) => ({
    key, cells, style: { '--widest-badge-art': Math.max(...cells.map(cell => cell.artScale)) },
  }));
  const title = t('badges.difficultyMatrix.title');
  const detailsId = `${id}-details`;
  return (
    <section className="difficulty-badges" aria-labelledby={`${id}-title`}>
      <h2 className="badge-section__group-title" id={`${id}-title`}>{title}</h2>
      <ul className="difficulty-badges__legend" aria-label={t('badges.difficultyMatrix.legend')}>
        {states.map(state => (
          <li key={state}>
            <img src={getDifficultyBadgeArt('P1', state)} data-lit={state !== 'locked'} alt="" />
            {t(`badges.difficultyMatrix.states.${state}`)}
          </li>
        ))}
      </ul>
      <div className="difficulty-badges__layout">
        <ProfileDifficultyPanel groups={groups} label={title} selectedKey={selected?.key}
          onSelect={key => setSelectedKey(current => current === key ? null : key)} detailsId={detailsId} />
        <div className="difficulty-badges__detail" id={detailsId}>
          {selected ? (
            <>
              <h3>{selected.difficulty?.name || selected.key} · {t(`badges.difficultyMatrix.states.${selected.state}`)}</h3>
              <DifficultyChartList key={`${playerId}:${selected.key}:${selected.difficulty?.id}`}
                playerId={playerId} difficultyId={selected.difficulty?.id} />
              {selected.badges.length > 0 && (
                <div className="badge-section__grid">{selected.badges.map(badge => renderBadge ? renderBadge(badge) : (
                  <span key={badge.id}>{badge.name} · {t(badge.earned ? 'badges.earned' : 'badges.locked')}</span>
                ))}</div>
              )}
            </>
          ) : <p>{t('badges.difficultyMatrix.pick')}</p>}
        </div>
      </div>
    </section>
  );
}
