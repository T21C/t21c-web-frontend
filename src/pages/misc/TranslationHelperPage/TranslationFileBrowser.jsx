// tuf-search: #TranslationFileBrowser #translationHelper
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AdvancedSearchBar } from '@/components/common/AdvancedSearch';
import { Collapsible, CollapsibleContent } from '@/components/common/Collapsible';
import { Tooltip } from '@/components/common/display';
import { FilterIcon, ResetIcon } from '@/components/common/icons';
import { CustomSelect, StateDisplay } from '@/components/common/selectors';
import {
  buildTranslationFileSearchDoc,
  filterTranslationFiles,
} from '@/utils/translationHelper/fileSearch';
import { previewTranslationKeyTree } from '@/utils/translationHelper/keyTree';
import '@/pages/common/search-section.css';

const TranslationFileBrowser = ({
  files,
  englishByPath,
  targetFiles,
  selectedFile,
  onToggleFile,
  onOpenNotepad,
}) => {
  const { t } = useTranslation('pages');
  const [fileQuery, setFileQuery] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [namespaceFilter, setNamespaceFilter] = useState('all');
  const [missingFilter, setMissingFilter] = useState('show');
  const [extraFilter, setExtraFilter] = useState('show');

  const namespaceOptions = useMemo(() => [
    { value: 'all', label: t('translations.helper.filterNamespaceAll') },
    { value: 'common', label: t('translations.helper.filterNamespaceCommon') },
    { value: 'pages', label: t('translations.helper.filterNamespacePages') },
    { value: 'components', label: t('translations.helper.filterNamespaceComponents') },
  ], [t]);

  const docs = useMemo(() => files.map((row) => buildTranslationFileSearchDoc(
    row,
    englishByPath.get(row.relativePath),
    targetFiles.get(row.relativePath)?.json,
  )), [files, englishByPath, targetFiles]);

  const visibleFiles = useMemo(() => filterTranslationFiles(docs, {
    query: fileQuery,
    namespace: namespaceFilter,
    missing: missingFilter,
    extra: extraFilter,
  }), [docs, fileQuery, namespaceFilter, missingFilter, extraFilter]);

  const filtersActive = namespaceFilter !== 'all' || missingFilter !== 'show' || extraFilter !== 'show';
  const searchActive = filtersActive || fileQuery.trim().length > 0;
  const namespaceValue = namespaceOptions.find((option) => option.value === namespaceFilter) || namespaceOptions[0];

  const reset = () => {
    setFileQuery('');
    setNamespaceFilter('all');
    setMissingFilter('show');
    setExtraFilter('show');
  };

  return (
    <div className="translation-helper__browse">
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
        <Tooltip id="translation-helper-reset" place="bottom" noArrow>
          {t('translations.helper.resetTooltip')}
        </Tooltip>
      </div>

      <Collapsible
        open={filterOpen}
        onOpenChange={setFilterOpen}
        revealOverflow
        duration="0.5s"
        easing="cubic-bezier(0.4, 0, 0.2, 1)"
      >
        <CollapsibleContent>
          <div className="translation-helper__filter-slot">
            <div className="translation-helper__filter">
              <h2 className="translation-helper__filter-title">{t('translations.helper.filterTitle')}</h2>
              <div className="translation-helper__filter-row">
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

      {searchActive && (
        <p className="translation-helper__search-count">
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
        <ul className="translation-helper__files">
          {visibleFiles.map(({ row, match }) => {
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
      )}
    </div>
  );
};

export default TranslationFileBrowser;
