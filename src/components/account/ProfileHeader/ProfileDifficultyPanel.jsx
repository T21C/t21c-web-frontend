import { Fragment, useId, useState } from 'react';
import { Tooltip } from '@/components/common/display/Tooltip';
import './profileHeaderIconPanelPortal.css';

function DifficultyIcon({ cell }) {
  const [attempt, setAttempt] = useState(0);
  const sources = [cell.icon, cell.fallbackIcon].filter((src, index, urls) => src && urls.indexOf(src) === index);
  const src = sources[attempt];
  if (!src) {
    return <span className="profile-header__difficulty-cell-fallback" aria-hidden="true">
      {cell.fallbackText ?? String(cell.name).slice(0, 2)}
    </span>;
  }
  return <img className="profile-header__difficulty-cell-img" src={src} alt="" decoding="async"
    draggable={false} onError={() => setAttempt(attempt + 1)} />;
}

export default function ProfileDifficultyPanel({ groups, label, role = 'group', onSelect, selectedKey, detailsId }) {
  const instance = useId().replace(/:/g, '');
  const Cell = onSelect ? 'button' : 'div';
  return (
    <div className="profile-header__icon-panel profile-header__player-difficulty-panel" role={role} aria-label={label}>
      <div className="profile-header__icon-panel-inner">
        {groups.map(({ key, cells, style, tooltipId = `profile-difficulty-${instance}-${key}` }, index) => (
          <Fragment key={key}>
            {index > 0 && <hr className="profile-header__difficulty-grid-separator" />}
            <div className="profile-header__difficulty-grid" style={style}>
              {cells.map(cell => (
                <Cell key={cell.key} className="profile-header__difficulty-cell"
                  data-lit={cell.lit} data-state={cell.state}
                  style={cell.style}
                  data-tooltip-id={tooltipId} data-tooltip-content={cell.tooltip}
                  aria-label={cell.tooltip || cell.name}
                  {...(onSelect && {
                    type: 'button',
                    onClick: () => onSelect(cell.key),
                    'aria-expanded': selectedKey === cell.key,
                    'aria-controls': detailsId,
                  })}>
                  <DifficultyIcon key={JSON.stringify([cell.icon, cell.fallbackIcon])} cell={cell} />
                </Cell>
              ))}
            </div>
            <Tooltip id={tooltipId} className="profile-header__difficulty-grid-tooltip" place="top" />
          </Fragment>
        ))}
      </div>
    </div>
  );
}
