// tuf-search: #TranslationNotepad #translationHelper
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { CloseButton } from '@/components/common/buttons';
import { ChevronIcon, EyeIcon, EyeOffIcon } from '@/components/common/icons';
import { PopupShell } from '@/components/common/PopupShell';
import { useUnsavedClose } from '@/hooks/useUnsavedClose';
import { useDismissOnOutsidePointer } from '@/components/common/selectors/useDismissOnOutsidePointer';
import {
  buildTranslationDiffRows,
  cloneTranslationJson,
  formatTranslationJson,
  parseTranslationJson,
  reorganizeToSource,
  tokenizeJsonLine,
} from '@/utils/translationHelper/notepadDiff';
import { placeholderGap } from '@/utils/translationHelper/placeholders';
import { diffTranslationFile, isTranslationBranch, setNestedValue } from '@/utils/translationHelper/translationFiles';
import './translationNotepad.css';

const EMPTY_OBJECT = {};

const translationSnapshot = (value) => JSON.stringify(value ?? {});

const startingJson = (initialJson, sourceJson) => {
  const source = isTranslationBranch(sourceJson) ? sourceJson : EMPTY_OBJECT;
  const start = cloneTranslationJson(initialJson);
  if (Object.keys(start).length === 0 && Object.keys(source).length > 0) {
    return reorganizeToSource(source, start);
  }
  return start;
};

const JsonHighlight = ({ text }) => {
  if (!text) return '\u00a0';
  return tokenizeJsonLine(text).map((token, index) => (
    <span
      key={`${token.type}-${index}`}
      className={`translation-notepad__tok translation-notepad__tok--${token.type}`}
    >
      {token.text}
    </span>
  ));
};

const PlaceholderField = ({
  row,
  valueRef,
  onChange,
  onInsert,
  onCaret,
  insertLabel,
  extraLabel,
  markMissing = false,
}) => {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const gap = row.status === 'extra'
    ? { source: [], missing: [], extra: [] }
    : placeholderGap(row.sourceValue, row.targetValue);
  const included = new Set(
    gap.source.filter((item) => !gap.missing.some((missing) => missing.name === item.name)).map((item) => item.name),
  );
  useDismissOnOutsidePointer(open, () => setOpen(false), { rootRef: menuRef });

  const reportCaret = (event) => {
    const field = event.currentTarget;
    const start = field.selectionStart ?? 0;
    const encoded = JSON.stringify(field.value.slice(0, start)).length - 2;
    onCaret?.((row.valueColumn || 1) + Math.max(0, encoded));
  };

  return (
    <div className="translation-notepad__target-field">
      <label className="translation-notepad__target">
        <span className="translation-notepad__lead"><JsonHighlight text={row.targetLead} /></span>
        <span className="translation-notepad__tok translation-notepad__tok--string">{'"'}</span>
        <textarea
          ref={valueRef}
          className={`translation-notepad__value${row.status === 'missing' || row.status === 'empty' || (markMissing && gap.missing.length) ? ' translation-notepad__value--gap' : ''}`}
          value={row.targetValue}
          spellCheck={false}
          rows={1}
          onChange={(event) => {
            onChange(event.target.value);
            reportCaret(event);
          }}
          onSelect={reportCaret}
          onKeyUp={reportCaret}
          onClick={reportCaret}
          onFocus={reportCaret}
        />
        <span className="translation-notepad__tok translation-notepad__tok--string">{'"'}</span>
        {row.targetTrail && (
          <span className="translation-notepad__tok translation-notepad__tok--punct">{row.targetTrail}</span>
        )}
      </label>
      {(gap.source.length > 0 || gap.extra.length > 0) && (
        <div className="translation-notepad__placeholder-tools">
          {gap.source.length > 0 && (
            <div
              className={`translation-notepad__insert${gap.missing.length ? ' is-missing' : ''}`}
              ref={menuRef}
            >
              <button
                type="button"
                className="translation-notepad__insert-button"
                aria-expanded={open}
                aria-haspopup="listbox"
                onClick={() => setOpen((current) => !current)}
              >
                <span>{insertLabel}</span>
                <ChevronIcon size={12} direction={open ? 'up' : 'down'} />
              </button>
              {open && (
                <ul className="translation-notepad__insert-menu" role="listbox">
                  {gap.source.map((item) => {
                    const present = included.has(item.name);
                    return (
                      <li key={item.name}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={present}
                          className={present ? 'is-included' : 'is-missing'}
                          onClick={() => {
                            onInsert(item.token);
                            setOpen(false);
                          }}
                        >
                          {item.token}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
          {gap.extra.length > 0 && (
            <span className="translation-notepad__placeholder-note">
              {`${extraLabel} ${gap.extra.map((item) => item.token).join(', ')}`}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

const TranslationNotepad = ({
  relativePath,
  sourceJson,
  initialJson,
  saving,
  onSave,
  onClose,
}) => {
  const { t } = useTranslation(['pages', 'common']);
  const source = isTranslationBranch(sourceJson) ? sourceJson : EMPTY_OBJECT;
  const [json, setJson] = useState(() => startingJson(initialJson, sourceJson));
  const [savedKey, setSavedKey] = useState(() => translationSnapshot(startingJson(initialJson, sourceJson)));
  const [mode, setMode] = useState('fill');
  const [rawText, setRawText] = useState('');
  const [rawParse, setRawParse] = useState({ ok: true, error: null });
  const [markPlaceholderGaps, setMarkPlaceholderGaps] = useState(false);
  const [currentRowId, setCurrentRowId] = useState(null);
  const [fillColumn, setFillColumn] = useState(1);
  const [rawCaret, setRawCaret] = useState(null);
  const [rawPosition, setRawPosition] = useState({ line: 1, col: 1 });

  const valueRefs = useRef(new Map());
  const rows = useMemo(() => buildTranslationDiffRows(source, json), [source, json]);
  const stats = useMemo(() => diffTranslationFile(source, json), [source, json]);
  const placeholderStats = useMemo(() => {
    let withPlaceholders = 0;
    let missingStrings = 0;
    let extraStrings = 0;
    rows.forEach((row) => {
      if (row.kind !== 'leaf' || row.status === 'extra') return;
      const gap = placeholderGap(row.sourceValue, row.targetValue);
      if (!gap.source.length && !gap.extra.length) return;
      if (gap.source.length) withPlaceholders += 1;
      if (gap.missing.length) missingStrings += 1;
      if (gap.extra.length) extraStrings += 1;
    });
    return { withPlaceholders, missingStrings, extraStrings };
  }, [rows]);
  const jsonValid = mode === 'fill' || rawParse.ok;
  const isDirty = useMemo(() => {
    if (mode === 'raw' && !rawParse.ok) return true;
    return translationSnapshot(json) !== savedKey;
  }, [json, mode, rawParse.ok, savedKey]);
  const shownStatus = (row) => {
    if (!markPlaceholderGaps || row.kind !== 'leaf' || row.status === 'extra' || row.status !== 'ok') {
      return row.status;
    }
    return placeholderGap(row.sourceValue, row.targetValue).missing.length ? 'missing' : row.status;
  };

  const { requestClose } = useUnsavedClose({
    isDirty: isDirty && !saving,
    onClose,
  });

  const updateLeaf = (path, value) => {
    setJson((current) => {
      const next = cloneTranslationJson(current);
      setNestedValue(next, path, value);
      return next;
    });
  };

  const trackRawCaret = (event) => {
    const field = event.currentTarget;
    const style = window.getComputedStyle(field);
    const lineHeight = Number.parseFloat(style.lineHeight);
    const padTop = Number.parseFloat(style.paddingTop);
    if (!Number.isFinite(lineHeight) || !Number.isFinite(padTop)) return;
    const offset = field.selectionStart ?? 0;
    const before = field.value.slice(0, offset);
    const lineIndex = before.split('\n').length - 1;
    const lastBreak = before.lastIndexOf('\n');
    setRawPosition({ line: lineIndex + 1, col: offset - lastBreak });
    setRawCaret({
      top: padTop + lineIndex * lineHeight - field.scrollTop,
      height: lineHeight,
    });
  };

  const insertPlaceholder = (path, currentValue, token) => {
    const field = valueRefs.current.get(path);
    const start = field?.selectionStart ?? currentValue.length;
    const end = field?.selectionEnd ?? currentValue.length;
    const next = `${currentValue.slice(0, start)}${token}${currentValue.slice(end)}`;
    updateLeaf(path, next);
    const caret = start + token.length;
    const leaf = rows.find((item) => item.kind === 'leaf' && item.path === path);
    const encoded = JSON.stringify(next.slice(0, caret)).length - 2;
    setFillColumn((leaf?.valueColumn || 1) + Math.max(0, encoded));
    requestAnimationFrame(() => {
      const node = valueRefs.current.get(path);
      node?.focus();
      node?.setSelectionRange(caret, caret);
    });
  };

  const prefill = () => {
    const next = reorganizeToSource(source, json);
    setJson(next);
    if (mode === 'raw') {
      const text = formatTranslationJson(next);
      setRawText(text);
      setRawParse({ ok: true, error: null });
    }
    toast.success(t('translations.helper.notepadPrefillDone', { file: relativePath }));
  };

  const switchMode = (nextMode) => {
    if (nextMode === mode) return;
    if (nextMode === 'raw') {
      setRawText(formatTranslationJson(json));
      setRawParse({ ok: true, error: null });
      setMode('raw');
      return;
    }
    if (!rawParse.ok) {
      toast.error(t('translations.helper.notepadInvalid'));
      return;
    }
    setMode('fill');
  };

  const onRawChange = (text) => {
    setRawText(text);
    const parsed = parseTranslationJson(text);
    setRawParse(parsed);
    if (parsed.ok) setJson(parsed.json);
  };

  const save = async () => {
    if (!jsonValid || saving || !isDirty) return;
    const saved = await onSave(json);
    if (saved) setSavedKey(translationSnapshot(json));
  };

  return (
    <PopupShell
      onClose={requestClose}
      overlayClassName="translation-notepad"
      panelClassName="translation-notepad__panel"
      overlayProps={{ 'data-tl-skip': true }}
      ariaLabel={t('translations.helper.notepadTitle', { file: relativePath })}
    >
      <div className="translation-notepad__head">
        <div className="translation-notepad__head-text">
          <h2>{t('translations.helper.notepadTitle', { file: relativePath })} {isDirty && <span className="translation-notepad__dirty-indicator">*</span>}</h2>
        </div>
        <CloseButton
          variant="inline"
          onClick={requestClose}
          aria-label={t('buttons.close', { ns: 'common' })}
        />
      </div>

      <div className="translation-notepad__toolbar">
        <div className="translation-notepad__stats">
          <span className={stats.missing.length > 0 ? 'translation-notepad__stat--warn' : undefined}>
            {t('translations.helper.notepadMissingCount', { count: stats.missing.length })}
          </span>
          <span className={stats.extra.length > 0 ? 'translation-notepad__stat--extra' : undefined}>
            {t('translations.helper.notepadExtraCount', { count: stats.extra.length })}
          </span>
          {jsonValid && (
            <span className="translation-notepad__stat--ok">
              {t('translations.helper.notepadJsonValid')}
            </span>
          )}
          {placeholderStats.missingStrings > 0 && (
            <span className="translation-notepad__stat--warn translation-notepad__placeholder-warn">
              {t('translations.helper.placeholdersMissing', { count: placeholderStats.missingStrings })}
              <button
                type="button"
                className={`translation-notepad__placeholder-eye${markPlaceholderGaps ? ' is-on' : ''}`}
                aria-pressed={markPlaceholderGaps}
                aria-label={t('translations.helper.highlightMissingPlaceholders')}
                onClick={() => setMarkPlaceholderGaps((current) => !current)}
              >
                { markPlaceholderGaps ? <EyeIcon size="14px" /> : <EyeOffIcon size="14px" /> }
              </button>
            </span>
          )}
          {placeholderStats.extraStrings > 0 && (
            <span className="translation-notepad__stat--warn">
              {t('translations.helper.placeholdersExtra', { count: placeholderStats.extraStrings })}
            </span>
          )}
          {placeholderStats.withPlaceholders > 0
            && placeholderStats.missingStrings === 0
            && placeholderStats.extraStrings === 0 && (
            <span className="translation-notepad__stat--ok">
              {t('translations.helper.placeholdersMatch')}
            </span>
          )}
          {!jsonValid && (
            <span className="translation-notepad__stat--bad">
              {t('translations.helper.notepadJsonInvalid', { message: rawParse.error })}
            </span>
          )}
        </div>
        <div className="translation-notepad__actions">
          <button
            type="button"
            className={mode === 'fill' ? 'btn-fill-primary btn-sm' : 'btn-fill-secondary btn-sm'}
            onClick={() => switchMode('fill')}
          >
            {t('translations.helper.notepadFillMode')}
          </button>
          <button
            type="button"
            className={mode === 'raw' ? 'btn-fill-primary btn-sm' : 'btn-fill-secondary btn-sm'}
            onClick={() => switchMode('raw')}
          >
            {t('translations.helper.notepadRawMode')}
          </button>
        </div>
      </div>

      <div className={`translation-notepad__panes${mode === 'raw' ? ' translation-notepad__panes--raw' : ''}`}>
        <div className="translation-notepad__panes-head">
          <div className="translation-notepad__col-head translation-notepad__col-head--source">
            <span>{t('translations.helper.notepadSource')}</span>
            <button
              type="button"
              className="btn-fill-secondary btn-sm"
              onClick={prefill}
            >
              {t('translations.helper.notepadPrefill')}
            </button>
          </div>
          <div className="translation-notepad__col-head translation-notepad__col-head--target">
            <span>{t('translations.helper.notepadTarget')}</span>
          </div>
        </div>

        {mode === 'fill' && (
          <div className="translation-notepad__panes-body">
            {rows.map((row) => (
              <div
                key={row.id}
                className={`translation-notepad__row translation-notepad__row--${shownStatus(row)}${currentRowId === row.id ? ' is-current' : ''}`}
                onPointerDown={(event) => {
                  setCurrentRowId(row.id);
                  if (!(event.target instanceof HTMLTextAreaElement)) setFillColumn(1);
                }}
                onFocusCapture={() => setCurrentRowId(row.id)}
              >
                <span className="translation-notepad__gutter translation-notepad__gutter--source" aria-hidden>
                  {row.sourceGutter === ' ' ? '\u00a0' : row.sourceGutter}
                </span>
                <pre className="translation-notepad__source"><JsonHighlight text={row.sourceText} /></pre>
                <span className="translation-notepad__gutter translation-notepad__gutter--target" aria-hidden>
                  {row.targetGutter === ' ' ? '\u00a0' : row.targetGutter}
                </span>
                {row.kind === 'leaf' && (
                  <PlaceholderField
                    row={row}
                    markMissing={markPlaceholderGaps}
                    valueRef={(node) => {
                      if (node) valueRefs.current.set(row.path, node);
                      else valueRefs.current.delete(row.path);
                    }}
                    onChange={(value) => updateLeaf(row.path, value)}
                    onCaret={setFillColumn}
                    onInsert={(token) => insertPlaceholder(row.path, row.targetValue, token)}
                    insertLabel={t('translations.helper.insertPlaceholder')}
                    extraLabel={t('translations.helper.placeholderExtraNote')}
                  />
                )}
                {row.kind !== 'leaf' && (
                  <pre className="translation-notepad__target"><JsonHighlight text={row.targetLead} /></pre>
                )}
              </div>
            ))}
          </div>
        )}

        {mode === 'raw' && (
          <div className="translation-notepad__panes-body">
            <div className="translation-notepad__raw-source">
              {rows.map((row) => (
                <div
                  key={row.id}
                  className={`translation-notepad__row translation-notepad__row--${shownStatus(row)}${currentRowId === row.id ? ' is-current' : ''}`}
                  onPointerDown={() => setCurrentRowId(row.id)}
                >
                  <span className="translation-notepad__gutter translation-notepad__gutter--source" aria-hidden>
                    {row.sourceGutter === ' ' ? '\u00a0' : row.sourceGutter}
                  </span>
                  <pre className="translation-notepad__source"><JsonHighlight text={row.sourceText} /></pre>
                </div>
              ))}
            </div>
            <div className="translation-notepad__raw-editor">
              {rawCaret && (
                <div
                  className="translation-notepad__raw-caret"
                  style={{ transform: `translateY(${rawCaret.top}px)`, height: rawCaret.height }}
                  aria-hidden
                />
              )}
              <textarea
                className={`translation-notepad__raw${jsonValid ? '' : ' translation-notepad__raw--invalid'}`}
                value={rawText}
                spellCheck={false}
                onChange={(event) => {
                  onRawChange(event.target.value);
                  trackRawCaret(event);
                }}
                onSelect={trackRawCaret}
                onKeyUp={trackRawCaret}
                onClick={trackRawCaret}
                onScroll={trackRawCaret}
                onFocus={trackRawCaret}
                onBlur={() => setRawCaret(null)}
              />
            </div>
          </div>
        )}
      </div>

      <form
        className="translation-notepad__footer"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <span className="translation-notepad__position">
          {t('translations.helper.notepadPosition', {
            line: mode === 'raw'
              ? rawPosition.line
              : Math.max(1, rows.findIndex((row) => row.id === currentRowId) + 1),
            col: mode === 'raw' ? rawPosition.col : fillColumn,
          })}
        </span>
        <button
          type="submit"
          className="btn-fill-primary btn-sm"
          disabled={saving || !jsonValid || !isDirty}
        >
          {t('translations.helper.notepadSave')}
        </button>
      </form>
    </PopupShell>
  );
};

export default TranslationNotepad;
