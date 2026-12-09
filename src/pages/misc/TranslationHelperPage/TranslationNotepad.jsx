// tuf-search: #TranslationNotepad #translationHelper
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { CloseButton } from '@/components/common/buttons';
import { PopupShell } from '@/components/common/PopupShell';
import { useUnsavedClose } from '@/hooks/useUnsavedClose';
import {
  buildTranslationDiffRows,
  cloneTranslationJson,
  formatTranslationJson,
  parseTranslationJson,
  reorganizeToSource,
  tokenizeJsonLine,
} from '@/utils/translationHelper/notepadDiff';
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

  const rows = useMemo(() => buildTranslationDiffRows(source, json), [source, json]);
  const stats = useMemo(() => diffTranslationFile(source, json), [source, json]);
  const jsonValid = mode === 'fill' || rawParse.ok;
  const isDirty = useMemo(() => {
    if (mode === 'raw' && !rawParse.ok) return true;
    return translationSnapshot(json) !== savedKey;
  }, [json, mode, rawParse.ok, savedKey]);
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
          <h2>{t('translations.helper.notepadTitle', { file: relativePath })}</h2>
          <p>{t('translations.helper.notepadHint')}</p>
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
                className={`translation-notepad__row translation-notepad__row--${row.status}`}
              >
                <span className="translation-notepad__gutter translation-notepad__gutter--source" aria-hidden>
                  {row.sourceGutter === ' ' ? '\u00a0' : row.sourceGutter}
                </span>
                <pre className="translation-notepad__source"><JsonHighlight text={row.sourceText} /></pre>
                <span className="translation-notepad__gutter translation-notepad__gutter--target" aria-hidden>
                  {row.targetGutter === ' ' ? '\u00a0' : row.targetGutter}
                </span>
                {row.kind === 'leaf' && (
                  <label className="translation-notepad__target">
                    <span className="translation-notepad__lead"><JsonHighlight text={row.targetLead} /></span>
                    <span className="translation-notepad__tok translation-notepad__tok--string">{'"'}</span>
                    <textarea
                      className={`translation-notepad__value${row.status === 'missing' || row.status === 'empty' ? ' translation-notepad__value--gap' : ''}`}
                      value={row.targetValue}
                      spellCheck={false}
                      rows={1}
                      onChange={(event) => updateLeaf(row.path, event.target.value)}
                    />
                    <span className="translation-notepad__tok translation-notepad__tok--string">{'"'}</span>
                    {row.targetTrail && (
                      <span className="translation-notepad__tok translation-notepad__tok--punct">{row.targetTrail}</span>
                    )}
                  </label>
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
                  className={`translation-notepad__row translation-notepad__row--${row.status}`}
                >
                  <span className="translation-notepad__gutter translation-notepad__gutter--source" aria-hidden>
                    {row.sourceGutter === ' ' ? '\u00a0' : row.sourceGutter}
                  </span>
                  <pre className="translation-notepad__source"><JsonHighlight text={row.sourceText} /></pre>
                </div>
              ))}
            </div>
            <textarea
              className={`translation-notepad__raw${jsonValid ? '' : ' translation-notepad__raw--invalid'}`}
              value={rawText}
              spellCheck={false}
              onChange={(event) => onRawChange(event.target.value)}
            />
          </div>
        )}
      </div>

      <div className="translation-notepad__footer">
        <button
          type="button"
          className="btn-fill-primary btn-sm"
          onClick={save}
          disabled={saving || !jsonValid || !isDirty}
        >
          {t('translations.helper.notepadSave')}
        </button>
      </div>
    </PopupShell>
  );
};

export default TranslationNotepad;
