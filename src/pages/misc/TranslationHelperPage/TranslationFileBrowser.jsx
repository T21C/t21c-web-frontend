// tuf-search: #TranslationFileBrowser #translationHelper
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AdvancedSearchBar } from '@/components/common/AdvancedSearch';
import { Collapsible, CollapsibleContent } from '@/components/common/Collapsible';
import { Tooltip } from '@/components/common/display';
import { FilterIcon, ResetIcon, SortAscIcon, SortDescIcon, SortIcon } from '@/components/common/icons';
import { CustomSelect, StateDisplay } from '@/components/common/selectors';
import {
  buildTranslationFileSearchDoc,
  filterTranslationFiles,
  sortTranslationFiles,
} from '@/utils/translationHelper/fileSearch';
import { previewTranslationKeyTree } from '@/utils/translationHelper/keyTree';
import '@/pages/common/search-section.css';

const LIST_HEIGHT_KEY = 'translationHelper.listHeight';
const LIST_MIN_HEIGHT = 128;

const readListHeight = () => {
  try {
    const stored = Number(localStorage.getItem(LIST_HEIGHT_KEY));
    if (stored >= LIST_MIN_HEIGHT) return stored;
  } catch {
    // Ignore private-mode storage failures.
  }
  return null;
};

const maxListHeight = () => Math.max(LIST_MIN_HEIGHT, Math.round(window.innerHeight * 0.75));

const formatFileSize = (bytes, locale) => {
  const value = Number(bytes) || 0;
  if (value <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const unit = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  const amount = value / (1024 ** unit);
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: unit ? 1 : 0 }).format(amount)} ${units[unit]}`;
};

const TranslationFileBrowser = ({
  files,
  englishByPath,
  targetFiles,
  selectedFile,
  onToggleFile,
  onOpenNotepad,
}) => {
  const { t, i18n } = useTranslation('pages');
  const [fileQuery, setFileQuery] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [sortField, setSortField] = useState('name');
  const [sortDirection, setSortDirection] = useState('asc');
  const [namespaceFilter, setNamespaceFilter] = useState('all');
  const [missingFilter, setMissingFilter] = useState('show');
  const [extraFilter, setExtraFilter] = useState('show');
  const [listHeight, setListHeight] = useState(readListHeight);
  const listRef = useRef(null);

  const namespaceOptions = useMemo(() => [
    { value: 'all', label: t('translations.helper.filterNamespaceAll') },
    { value: 'common', label: t('translations.helper.filterNamespaceCommon') },
    { value: 'pages', label: t('translations.helper.filterNamespacePages') },
    { value: 'components', label: t('translations.helper.filterNamespaceComponents') },
  ], [t]);

  const sortOptions = useMemo(() => [
    { value: 'name', label: t('translations.helper.sortName') },
    { value: 'percent', label: t('translations.helper.sortCompleteness') },
    { value: 'size', label: t('translations.helper.sortSize') },
  ], [t]);

  const docs = useMemo(() => files.map((row) => {
    const record = targetFiles.get(row.relativePath);
    return buildTranslationFileSearchDoc(
      row,
      englishByPath.get(row.relativePath),
      record?.json,
      record?.size,
    );
  }), [files, englishByPath, targetFiles]);

  const visibleFiles = useMemo(() => sortTranslationFiles(filterTranslationFiles(docs, {
    query: fileQuery,
    namespace: namespaceFilter,
    missing: missingFilter,
    extra: extraFilter,
  }), { field: sortField, direction: sortDirection }), [
    docs,
    fileQuery,
    namespaceFilter,
    missingFilter,
    extraFilter,
    sortField,
    sortDirection,
  ]);

  const filtersActive = namespaceFilter !== 'all' || missingFilter !== 'show' || extraFilter !== 'show';
  const sortActive = sortField !== 'name' || sortDirection !== 'asc';
  const searchActive = filtersActive || fileQuery.trim().length > 0;
  const namespaceValue = namespaceOptions.find((option) => option.value === namespaceFilter) || namespaceOptions[0];
  const sortValue = sortOptions.find((option) => option.value === sortField) || sortOptions[0];

  useEffect(() => {
    if (listHeight == null) return undefined;
    try {
      localStorage.setItem(LIST_HEIGHT_KEY, String(listHeight));
    } catch {
      // Ignore private-mode storage failures.
    }
    return undefined;
  }, [listHeight]);

  const clampListHeight = (height) => Math.round(Math.min(maxListHeight(), Math.max(LIST_MIN_HEIGHT, height)));

  const resizeList = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const handle = event.currentTarget;
    const startY = event.clientY;
    const startHeight = listRef.current?.getBoundingClientRect().height || listHeight || 416;
    const move = (pointerEvent) => {
      setListHeight(clampListHeight(startHeight + pointerEvent.clientY - startY));
    };
    const stop = () => {
      if (handle.hasPointerCapture?.(event.pointerId)) handle.releasePointerCapture(event.pointerId);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
    handle.setPointerCapture?.(event.pointerId);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
  };

  const nudgeList = (delta) => {
    const current = listRef.current?.getBoundingClientRect().height || listHeight || 416;
    setListHeight(clampListHeight(current + delta));
  };

  const reset = () => {
    setFileQuery('');
    setNamespaceFilter('all');
    setMissingFilter('show');
    setExtraFilter('show');
    setSortField('name');
    setSortDirection('asc');
  };

  return (
    <div className="translation-helper__browse search-toolkit">
      <div className="search-section">
        <AdvancedSearchBar
          profile="translation"
          value={fileQuery}
          onChange={(event) => setFileQuery(event.target.value)}
          placeholder={t('translations.helper.searchPlaceholder')}
          helpLabel={t('translations.helper.searchHelp')}
          tooltipId="translation-helper-search"
        />
        <div className="buttons-row">
          <FilterIcon
            color="#ffffff"
            role="button"
            tabIndex={0}
            aria-expanded={filterOpen}
            aria-label={t('translations.helper.filterTooltip')}
            data-tooltip-id="translation-helper-filter"
            className={`action-button${filterOpen || filtersActive ? ' active' : ''}`}
            onClick={() => setFilterOpen((open) => !open)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                setFilterOpen((open) => !open);
              }
            }}
          />
          <SortIcon
            color="#ffffff"
            role="button"
            tabIndex={0}
            aria-expanded={sortOpen}
            aria-label={t('translations.helper.sortTooltip')}
            data-tooltip-id="translation-helper-sort"
            className={`action-button${sortOpen || sortActive ? ' active' : ''}`}
            onClick={() => setSortOpen((open) => !open)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                setSortOpen((open) => !open);
              }
            }}
          />
          <ResetIcon
            color="#ffffff"
            role="button"
            tabIndex={0}
            aria-label={t('translations.helper.resetTooltip')}
            data-tooltip-id="translation-helper-reset"
            className="action-button"
            onClick={reset}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                reset();
              }
            }}
          />
        </div>
        <Tooltip id="translation-helper-search" place="bottom" noArrow>
          {t('translations.helper.searchTooltip')}
        </Tooltip>
        <Tooltip id="translation-helper-filter" place="bottom" noArrow>
          {t('translations.helper.filterTooltip')}
        </Tooltip>
        <Tooltip id="translation-helper-sort" place="bottom" noArrow>
          {t('translations.helper.sortTooltip')}
        </Tooltip>
        <Tooltip id="translation-helper-reset" place="bottom" noArrow>
          {t('translations.helper.resetTooltip')}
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
            <div className="filter">
              <h2 className="setting-title">{t('translations.helper.filterTitle')}</h2>
              <div className="filter-section">
                <div className="filter-row">
                  <CustomSelect
                    instanceId="translation-helper-namespace"
                    options={namespaceOptions}
                    value={namespaceValue}
                    onChange={(option) => setNamespaceFilter(option?.value || 'all')}
                    label={t('translations.helper.filterNamespace')}
                    width="14rem"
                    direction="auto"
                    isSearchable={false}
                  />
                  <StateDisplay
                    label={t('translations.helper.filterMissing')}
                    currentState={missingFilter}
                    states={['show', 'hide', 'only']}
                    onChange={setMissingFilter}
                  />
                  <StateDisplay
                    label={t('translations.helper.filterExtra')}
                    currentState={extraFilter}
                    states={['show', 'hide', 'only']}
                    onChange={setExtraFilter}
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
            <div className="sort">
              <h2 className="setting-title">{t('translations.helper.sortTitle')}</h2>
              <div className="sort-option">
                <CustomSelect
                  instanceId="translation-helper-sort"
                  options={sortOptions}
                  value={sortValue}
                  onChange={(option) => setSortField(option?.value || 'name')}
                  label={t('translations.helper.sortBy')}
                  width="14rem"
                  direction="auto"
                  isSearchable={false}
                />
                <div className="order">
                  <p>{t('translations.helper.sortOrder')}</p>
                  <div className="wrapper">
                    <SortAscIcon
                      role="button"
                      tabIndex={0}
                      aria-label={t('translations.helper.sortAsc')}
                      aria-pressed={sortDirection === 'asc'}
                      className={sortDirection === 'asc' ? 'active' : ''}
                      onClick={() => setSortDirection('asc')}
                    />
                    <SortDescIcon
                      role="button"
                      tabIndex={0}
                      aria-label={t('translations.helper.sortDesc')}
                      aria-pressed={sortDirection === 'desc'}
                      className={sortDirection === 'desc' ? 'active' : ''}
                      onClick={() => setSortDirection('desc')}
                    />
                  </div>
                </div>
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>

      {searchActive && (
        <p className="total-search-results">
          {t('translations.helper.searchCount', {
            shown: visibleFiles.length,
            total: files.length,
          })}
        </p>
      )}

      {searchActive && visibleFiles.length === 0 && (
        <p className="translation-helper__waiting">{t('translations.helper.searchEmpty')}</p>
      )}

      {visibleFiles.length > 0 && (
        <div className="translation-helper__files-frame">
        <ul
          ref={listRef}
          className="translation-helper__files"
          style={listHeight ? { maxHeight: listHeight } : undefined}
        >
          {visibleFiles.map(({ row, match, size }) => {
            const open = selectedFile === row.relativePath;
            const missingPreview = open && row.missing?.length
              ? previewTranslationKeyTree(row.missing)
              : null;
            return (
              <li key={row.relativePath} className="translation-helper__file">
                <div className="translation-helper__file-row">
                  <button
                    type="button"
                    className="translation-helper__file-main"
                    aria-expanded={open}
                    onClick={() => onToggleFile(row.relativePath)}
                  >
                    <span className="translation-helper__file-copy">
                      <code className="translation-helper__path">{row.relativePath}</code>
                      {match && (
                        <span className="translation-helper__match" title={match.title || undefined}>
                          <span className="translation-helper__match-kind">
                            {t(`translations.helper.match.${match.source}`)}
                          </span>
                          <code>{match.path}</code>
                          {match.value && (
                            <span className="translation-helper__match-value">{match.value}</span>
                          )}
                        </span>
                      )}
                    </span>
                    <span className="translation-helper__bar" aria-hidden>
                      <span style={{ width: `${row.percent}%` }} />
                    </span>
                    {sortField === 'size' && (
                      <span className="translation-helper__size">{formatFileSize(size, i18n.language)}</span>
                    )}
                    <span className="translation-helper__percent">{row.percent}%</span>
                  </button>
                  <button
                    type="button"
                    className="btn-fill-secondary btn-sm"
                    onClick={() => onOpenNotepad(row.relativePath)}
                  >
                    {t('translations.helper.openNotepad')}
                  </button>
                </div>
                {open && (
                  <div className="translation-helper__missing">
                    <p className="translation-helper__missing-title">
                      {t('translations.helper.missingTitle', { file: row.relativePath })}
                    </p>
                    {(row.missing || []).length === 0 && (
                      <p className="translation-helper__waiting">
                        {t('translations.helper.missingEmpty')}
                      </p>
                    )}
                    {missingPreview && (
                      <div className="translation-helper__tree-box">
                        <pre className="translation-helper__tree">
                          {missingPreview.lines.join('\n')}
                        </pre>
                        {missingPreview.remainingKeys > 0 && (
                          <p className="translation-helper__tree-more">
                            {t('translations.helper.missingMore', {
                              count: missingPreview.remainingKeys,
                            })}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          className="translation-helper__files-resize"
          aria-label={t('translations.helper.resizeList')}
          onPointerDown={resizeList}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              nudgeList(24);
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              nudgeList(-24);
            }
          }}
        />
        </div>
      )}
    </div>
  );
};

export default TranslationFileBrowser;
