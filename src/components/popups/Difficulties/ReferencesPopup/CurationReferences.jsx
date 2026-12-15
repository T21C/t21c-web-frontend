// tuf-search: #CurationReferences #ReferencesPopup #referencesPopup #curation
import React from 'react';
import { useTranslation } from 'react-i18next';
import { useDifficultyContext } from '@/contexts/DifficultyContext';
import { ICON_SIZE, selectIconSize } from '@/utils/Utility';
import {
  CURATION_GUIDELINES,
  compareCurationGroupTypes,
  curationSectionKey,
  filterCurationReferencesByTab,
} from './curationReferenceData';

const hexToRgb = (hex) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
};

const getBrightness = (color) => {
  const rgb = hexToRgb(color);
  if (!rgb) return 255;
  return (rgb.r * 299 + rgb.g * 587 + rgb.b * 114) / 1000;
};

const getContrastColor = (backgroundColor) => {
  const brightness = getBrightness(backgroundColor);
  if (brightness < 128) {
    const rgb = hexToRgb(backgroundColor);
    const brightnessBoost = Math.round((128 - brightness) * 2);
    const r = Math.min(255, rgb.r + brightnessBoost);
    const g = Math.min(255, rgb.g + brightnessBoost);
    const b = Math.min(255, rgb.b + brightnessBoost);
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }
  return backgroundColor;
};

const CurationGuidelines = ({ guidelines }) => {
  if (!guidelines) return null;

  return (
    <div className="curation-guidelines">
      {guidelines.intro && (
        <p className="curation-guidelines-intro">{guidelines.intro}</p>
      )}
      {guidelines.bullets?.length > 0 && (
        <ul className="curation-guidelines-list">
          {guidelines.bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      )}
      {guidelines.paragraphs?.map((paragraph) => (
        <p key={paragraph} className="curation-guidelines-paragraph">{paragraph}</p>
      ))}
      {guidelines.examplesIntro && (
        <p className="curation-guidelines-intro">{guidelines.examplesIntro}</p>
      )}
    </div>
  );
};

const groupLevelsByType = (levels) =>
  (levels || []).reduce((acc, level) => {
    const type = level.type || '';
    if (!acc[type]) acc[type] = [];
    acc[type].push(level);
    return acc;
  }, {});

const CurationReferences = ({
  tab,
  items,
  expandedIds,
  onToggle,
  viewFormat,
  renderLevelRow,
}) => {
  const { t } = useTranslation(['components']);
  const { curationTypesDict } = useDifficultyContext();
  const compact = viewFormat === 'compact';
  const sections = filterCurationReferencesByTab(items, tab);

  return (
    <div className="tab-content">
      {sections.map((item) => {
        const typeInfo = curationTypesDict?.[item.curationType.id] || item.curationType;
        const color = typeInfo?.color || '#888888';
        const sectionKey = curationSectionKey(item.curationType.id);
        const expanded = expandedIds.has(sectionKey);
        const levelsByType = groupLevelsByType(item.levels);
        const sortedTypes = Object.keys(levelsByType).sort(compareCurationGroupTypes);
        const guidelines = CURATION_GUIDELINES[item.curationType.name];

        return (
          <div
            key={sectionKey}
            className={`difficulty-section ${expanded ? 'expanded' : ''}`}
            style={{
              backgroundColor: `${color}1a`,
              borderLeft: `4px solid ${color}`,
            }}
          >
            <div
              className="difficulty-header"
              onClick={() => onToggle(sectionKey)}
            >
              <div className="difficulty-info">
                {typeInfo?.icon && (
                  <img
                    src={selectIconSize(typeInfo.icon, ICON_SIZE.MEDIUM)}
                    alt={item.curationType.name}
                    className="difficulty-icon"
                  />
                )}
                <h3
                  className="difficulty-name"
                  style={{
                    color: getContrastColor(color),
                    textShadow: getBrightness(color) < 128
                      ? '0 1px 2px rgba(0, 0, 0, 0.5)'
                      : 'none',
                  }}
                >
                  {item.curationType.name}
                </h3>
              </div>
              <div className="header-right">
                <span className="level-count">
                  {item.levels.length === 1
                    ? t('references.popup.levelCount.singular')
                    : t('references.popup.levelCount.plural', { count: item.levels.length })}
                </span>
                <span className="expand-icon">
                  {expanded ? '▼' : '▶'}
                </span>
              </div>
            </div>

            {expanded && (
              <div className="levels-list">
                <CurationGuidelines
                  guidelines={
                    item.levels.length
                      ? guidelines
                      : guidelines && { ...guidelines, examplesIntro: undefined }
                  }
                />
                {compact ? (
                  sortedTypes.map((type) =>
                    levelsByType[type].map((level) =>
                      renderLevelRow(level, type, { labelType: true, badgeColor: color })
                    )
                  )
                ) : (
                  sortedTypes.map((type) => (
                    <div key={type || 'none'} className="reference-type-section">
                      <div className="reference-type-header curation-group-header">
                        <span className="no-type-label">
                          {type || t('references.popup.noType')}
                        </span>
                        <span className="reference-type-count">
                          {levelsByType[type].length === 1
                            ? t('references.popup.levelCount.singular')
                            : t('references.popup.levelCount.plural', { count: levelsByType[type].length })}
                        </span>
                      </div>
                      <div className="reference-type-levels">
                        {levelsByType[type].map((level) => renderLevelRow(level, ''))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export const CurationReferencesEdit = ({
  tab,
  items,
  editedLevelIds,
  onChange,
  onSave,
  onCancel,
  saving,
  changedIds,
}) => {
  const { t } = useTranslation(['components', 'common']);
  const { curationTypesDict } = useDifficultyContext();
  const sections = filterCurationReferencesByTab(items, tab);

  return (
    <div className="edit-mode-content">
      {sections.map((item) => {
        const typeInfo = curationTypesDict?.[item.curationType.id] || item.curationType;
        const hasChanges = changedIds.has(item.curationType.id);
        return (
          <div key={item.curationType.id} className="edit-difficulty-row">
            <div
              className="edit-difficulty-name"
              style={{
                color: getContrastColor(typeInfo?.color || '#888888'),
                backgroundColor: `${typeInfo?.color || '#888888'}1a`,
                borderLeft: `4px solid ${typeInfo?.color || '#888888'}`,
              }}
            >
              {typeInfo?.icon && (
                <img
                  src={selectIconSize(typeInfo.icon, ICON_SIZE.MEDIUM)}
                  alt={item.curationType.name}
                  className="difficulty-icon"
                />
              )}
              {item.curationType.name}
            </div>
            <div className="edit-level-ids">
              <textarea
                value={editedLevelIds[item.curationType.id] || ''}
                onChange={(e) => onChange(item.curationType.id, e.target.value)}
                placeholder={t('references.popup.editMode.curationPlaceholder')}
              />
              {hasChanges && (
                <div className="difficulty-actions">
                  <button
                    className={`save-changes-btn ${saving ? 'saving' : ''}`}
                    onClick={() => onSave(item.curationType.id)}
                    disabled={saving}
                  >
                    {saving ? t('loading.saving', { ns: 'common' }) : t('references.popup.buttons.saveChanges')}
                  </button>
                  <button
                    className="cancel-edit-btn"
                    onClick={() => onCancel(item.curationType.id)}
                    disabled={saving}
                  >
                    {t('buttons.cancel', { ns: 'common' })}
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default CurationReferences;
