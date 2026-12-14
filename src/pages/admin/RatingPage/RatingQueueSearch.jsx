// tuf-search: #RatingQueueSearch #rating #search
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AdvancedSearchBar } from '@/components/common/AdvancedSearch';
import { Collapsible, CollapsibleContent } from '@/components/common/Collapsible';
import { Tooltip } from '@/components/common/display/Tooltip';
import { FilterIcon, ResetIcon, SortAscIcon, SortDescIcon, SortIcon, SwitchIcon } from '@/components/common/icons';
import { CustomSelect, DifficultySlider, FacetQueryBuilder, StateDisplay, TagSelector } from '@/components/common/selectors';
import { useDifficultyContext } from '@/contexts/DifficultyContext';
import { normalizeLevelSearchQuery } from '@/utils/normalizeEntitySearchQuery';
import { REQUEST_BANDS } from '@/utils/ratingRequestBand';
import { ICON_SIZE, selectIconSize } from '@/utils/Utility';
import './ratingQueueSearch.css';
import '@/pages/common/search-section.css';
import '@/pages/common/sort.css';

export function RatingQueueSearch({
  searchQuery,
  setSearchQuery,
  searchPending,
  sortOptions,
  selectedSortOption,
  onSortTypeChange,
  sortOrder,
  onSortOrderChange,
  levelFilters,
  isCurationMode,
  canModerateQueue,
  myRatedFilter,
  setMyRatedFilter,
  includeP,
  includeG,
  includeU,
  setIncludeBands,
  rankStateFilter,
  setRankStateFilter,
  showDetailedView,
  setShowDetailedView,
  onReset,
}) {
  const { t } = useTranslation('pages');
  const { curationTypes = [], tags = [] } = useDifficultyContext();
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [stateOpen, setStateOpen] = useState(false);
  const specialDifficulties = (levelFilters.difficulties || []).filter((diff) => diff.type === 'SPECIAL');
  const qIcon = (levelFilters.difficulties || []).find((diff) => diff.name === 'Qq' || diff.name?.startsWith('Q'));

  return (
    <div className="search-toolkit rating-queue-search">
      <div className="search-section">
        <AdvancedSearchBar
          profile="level"
          value={searchQuery}
          onChange={(e) => setSearchQuery(normalizeLevelSearchQuery(e.target.value))}
          placeholder={t('rating.search.placeholder')}
          helpLabel={t('level.buttons.searchHelp')}
          pending={searchPending}
          tooltipId="rating-search"
        />
        <div className="buttons-row">
          <FilterIcon
            color="#ffffff"
            onClick={() => setFilterOpen((open) => !open)}
            data-tooltip-id="rating-filter"
            className={`action-button${filterOpen ? ' active' : ''}`}
          />
          <SortIcon
            color="#ffffff"
            onClick={() => setSortOpen((open) => !open)}
            data-tooltip-id="rating-sort"
            className={`action-button${sortOpen ? ' active' : ''}`}
          />
          <SwitchIcon
            color="#ffffff"
            onClick={() => setStateOpen((open) => !open)}
            data-tooltip-id="rating-state"
            className={`action-button${stateOpen ? ' active' : ''}`}
          />
          <ResetIcon
            color="#ffffff"
            onClick={onReset}
            data-tooltip-id="rating-reset"
            className="action-button"
          />
        </div>
        <Tooltip id="rating-search" place="bottom" noArrow>
          {t('level.toolTip.search')}
        </Tooltip>
        <Tooltip id="rating-filter" place="bottom" noArrow>
          {t('level.toolTip.filter')}
        </Tooltip>
        <Tooltip id="rating-sort" place="bottom" noArrow>
          {t('level.toolTip.sort')}
        </Tooltip>
        <Tooltip id="rating-state" place="bottom" noArrow>
          {t('level.toolTip.stateDisplay')}
        </Tooltip>
        <Tooltip id="rating-reset" place="bottom" noArrow>
          {t('level.toolTip.reset')}
        </Tooltip>
      </div>

      <div className="input-setting">
        <Collapsible open={filterOpen} onOpenChange={setFilterOpen} revealOverflow duration="0.5s">
          <CollapsibleContent>
            <div className="filter">
              <h2 className="setting-title">{t('level.settingExp.headerFilter')}</h2>
              <div className="filter-section">
                {levelFilters.difficulties.length > 0 && (
                  <>
                    <div className="filter-row filter-row--slider">
                      <DifficultySlider
                        values={levelFilters.sliderRange}
                        onChange={levelFilters.setSliderRange}
                        onChangeComplete={levelFilters.commitPgu}
                        mode="pgu"
                      />
                    </div>
                    <div className="filter-row filter-row--q-slider">
                      <Collapsible
                        open={levelFilters.qVisible}
                        onOpenChange={levelFilters.setQVisible}
                        revealOverflow
                        duration="0.3s"
                        className="q-slider-collapsible"
                      >
                        <CollapsibleContent
                          clipClassName={levelFilters.qVisible ? 'tuf-collapsible__clip--overflow-visible' : ''}
                        >
                          <DifficultySlider
                            values={levelFilters.qDrag}
                            onChange={levelFilters.setQDrag}
                            onChangeComplete={levelFilters.commitQ}
                            mode="q"
                          />
                        </CollapsibleContent>
                      </Collapsible>
                    </div>
                    <div className="filter-row">
                      <TagSelector
                        items={specialDifficulties}
                        selectedItems={levelFilters.specialDiffs}
                        disableQuantum
                        onToggle={(name) => levelFilters.setSpecialDiffs((prev) => (
                          prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
                        ))}
                        title={t('level.settingExp.specialDifficulties')}
                      />
                      <FacetQueryBuilder
                        items={curationTypes}
                        value={levelFilters.facetFilters.curationTypes}
                        onChange={(curationTypesValue) => levelFilters.setFacetFilters((prev) => ({
                          ...prev,
                          curationTypes: curationTypesValue,
                        }))}
                        title={t('level.settingExp.curationTypes')}
                      />
                      <FacetQueryBuilder
                        items={tags}
                        value={levelFilters.facetFilters.tags}
                        onChange={(tagsValue) => levelFilters.setFacetFilters((prev) => ({
                          ...prev,
                          tags: tagsValue,
                        }))}
                        title={t('level.settingExp.tags')}
                      />
                      {qIcon && (
                        <button
                          type="button"
                          className={`q-toggle-button ${levelFilters.qVisible ? 'active' : ''}`}
                          onClick={() => levelFilters.setQVisible((visible) => !visible)}
                          title={t('level.toolTip.toggleQSlider')}
                        >
                          <img src={selectIconSize(qIcon.icon, ICON_SIZE.SMALL)} alt="" />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>

        <Collapsible open={sortOpen} onOpenChange={setSortOpen} revealOverflow duration="0.5s">
          <CollapsibleContent>
            <div className="sort">
              <h2 className="setting-title">{t('level.settingExp.headerSort')}</h2>
              <div className="sort-option">
                <CustomSelect
                  options={sortOptions}
                  value={selectedSortOption}
                  onChange={onSortTypeChange}
                  label={t('level.settings.sort.header')}
                  width="17rem"
                  menuPlacement="bottom"
                  isSearchable
                />
                <div className="order">
                  <p>{t('level.settingExp.sortOrder')}</p>
                  <div className="wrapper">
                    <SortAscIcon
                      className={`svg-fill${sortOrder === 'ASC' ? ' active' : ''}`}
                      onClick={() => onSortOrderChange('ASC')}
                      data-tooltip-id="rating-order-asc"
                    />
                    <SortDescIcon
                      className={`svg-fill${sortOrder === 'DESC' ? ' active' : ''}`}
                      onClick={() => onSortOrderChange('DESC')}
                      data-tooltip-id="rating-order-desc"
                    />
                  </div>
                  <Tooltip id="rating-order-asc" place="bottom" noArrow>
                    {t('level.toolTip.orderAsc')}
                  </Tooltip>
                  <Tooltip id="rating-order-desc" place="bottom" noArrow>
                    {t('level.toolTip.orderDesc')}
                  </Tooltip>
                </div>
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>

        <Collapsible open={stateOpen} onOpenChange={setStateOpen} revealOverflow duration="0.5s">
          <CollapsibleContent>
            <div className="state-switches">
              <div className="state-switches-option">
                <div className="state-switches-item">
                  <StateDisplay
                    currentState={myRatedFilter}
                    states={['show', 'hide', 'only']}
                    onChange={setMyRatedFilter}
                    label={t('rating.toggles.myRated.label')}
                    width={60}
                  />
                </div>
                <div className="state-switches-item">
                  <StateDisplay
                    currentState={levelFilters.clearedFilter}
                    states={['show', 'hide', 'only']}
                    onChange={levelFilters.setClearedFilter}
                    label={t('level.settingExp.clearedLevels')}
                    width={60}
                  />
                </div>
                <div className="state-switches-item">
                  <StateDisplay
                    currentState={levelFilters.availableDlFilter}
                    states={['show', 'hide', 'only']}
                    onChange={levelFilters.setAvailableDlFilter}
                    label={t('level.settingExp.availableDl')}
                    width={60}
                  />
                </div>
                {!isCurationMode && (
                  <>
                    <div className="state-switches-item">
                      <div className="pgu-band-filter" title={t('rating.toggles.requestBands.hint')}>
                        <span className="toggle-label">{t('rating.toggles.requestBands.label')}</span>
                        <div className="pgu-band-filter__items">
                          {REQUEST_BANDS.map(([band, bandKey]) => {
                            const includedByKey = { includeP, includeG, includeU };
                            const included = includedByKey[bandKey];
                            return (
                              <label key={band} className="pgu-band-filter__item">
                                <input
                                  type="checkbox"
                                  checked={!included}
                                  onChange={(e) => setIncludeBands((prev) => ({
                                    ...prev,
                                    [bandKey]: !e.target.checked,
                                  }))}
                                />
                                <span>{band}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                    <div className="state-switches-item">
                      <StateDisplay
                        currentState={rankStateFilter}
                        states={['all', 'rankable', 'ratingOff']}
                        onChange={setRankStateFilter}
                        label={t('rating.toggles.rankState.label')}
                        width={60}
                      />
                    </div>
                  </>
                )}
                {canModerateQueue && (
                  <div className="state-switches-item">
                    <div className="view-mode-toggle">
                      <span className="toggle-label">{t('rating.toggles.detailedView.label')}</span>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={showDetailedView}
                          onChange={(e) => setShowDetailedView(e.target.checked)}
                        />
                        <span className="slider round" />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>
    </div>
  );
}
