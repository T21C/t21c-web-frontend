// tuf-search: #EntityAssignPopup #entityAssignPopup #popups
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '@/utils/api';
import { SearchField } from '@/components/common/SearchField';
import { PopupShell } from '@/components/common/PopupShell';
import { CloseButton } from '@/components/common/buttons';
import { ChevronIcon } from '@/components/common/icons';
import './entityAssignPopup.css';

function isAbortError(error) {
  return (
    api.isCancel?.(error) ||
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'AbortError' ||
    error?.name === 'CanceledError'
  );
}

function toastError(error, fallback) {
  const apiMessage = error?.response?.data?.error;
  const message =
    (typeof apiMessage === 'string' && apiMessage) ||
    (typeof error?.message === 'string' && error.message) ||
    fallback;
  if (message) toast.error(message);
}

function createInitialState({ committed, createOnly, initialDraft, startInCreate }) {
  const draftName = typeof initialDraft?.name === 'string' ? initialDraft.name.trim() : '';
  const extras = initialDraft?.extras && typeof initialDraft.extras === 'object' ? initialDraft.extras : {};
  const hasId = committed?.id != null && committed.id !== '';
  const view = createOnly || startInCreate || (!hasId && Boolean(draftName)) ? 'create' : 'pick';
  return {
    view,
    phase: 'idle',
    committed: hasId ? committed : null,
    staged: null,
    details: null,
    query: '',
    results: [],
    resultsStatus: 'idle',
    draft: { name: draftName, extras },
  };
}

function reducer(state, action) {
  if (
    state.phase === 'submitting' &&
    action.type !== 'SUBMIT_FAIL' &&
    action.type !== 'DETAILS_READY'
  ) {
    return state;
  }

  switch (action.type) {
    case 'SET_QUERY':
      return { ...state, query: action.query };
    case 'SEARCH_IDLE':
      return { ...state, results: [], resultsStatus: 'idle' };
    case 'SEARCH_LOADING':
      return { ...state, resultsStatus: 'loading' };
    case 'SEARCH_READY':
      return { ...state, results: action.results, resultsStatus: 'ready' };
    case 'SEARCH_ERROR':
      return { ...state, results: [], resultsStatus: 'error' };
    case 'STAGE':
      return { ...state, staged: action.row, details: null };
    case 'OPEN_CREATE': {
      const name = state.draft.name.trim() ? state.draft.name : state.query.trim();
      return { ...state, view: 'create', draft: { ...state.draft, name } };
    }
    case 'BACK':
      return { ...state, view: 'pick' };
    case 'SET_DRAFT_NAME':
      return { ...state, draft: { ...state.draft, name: action.name } };
    case 'SET_DRAFT_EXTRAS':
      return { ...state, draft: { ...state.draft, extras: action.extras } };
    case 'DETAILS_READY':
      return { ...state, details: action.details };
    case 'SUBMIT_START':
      if (state.phase !== 'idle') return state;
      return { ...state, phase: 'submitting' };
    case 'SUBMIT_FAIL':
      return { ...state, phase: 'idle' };
    default:
      return state;
  }
}

export function EntityAssignPopup({
  title,
  contextLine,
  onClose,
  committed = null,
  allowCreate = true,
  createOnly = false,
  startInCreate = false,
  searchPlaceholder,
  emptyQueryHint,
  noResultsText,
  currentLabel,
  requestNewLabel,
  assignLabel,
  createTitle,
  createNameLabel,
  createNamePlaceholder,
  createSubmitLabel,
  successAssign,
  successCreate,
  search,
  loadDetails,
  renderResult,
  renderCurrent,
  renderDetails,
  renderCreateExtra,
  initialDraft,
  onAssign,
  onCreate,
  normalizeQuery,
}) {
  const { t } = useTranslation(['components', 'common']);
  const [state, dispatch] = useReducer(
    reducer,
    { committed, createOnly, initialDraft, startInCreate },
    createInitialState,
  );

  const submitting = state.phase === 'submitting';
  const submitLockRef = useRef(false);
  const detailsId = state.staged?.id ?? state.committed?.id ?? null;
  const canAssign =
    state.view === 'pick' &&
    state.phase === 'idle' &&
    state.staged?.id != null &&
    String(state.staged.id) !== String(state.committed?.id ?? '');

  useEffect(() => {
    if (state.view !== 'pick' || createOnly) return undefined;
    const trimmed = state.query.trim();
    if (!trimmed) {
      dispatch({ type: 'SEARCH_IDLE' });
      return undefined;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      dispatch({ type: 'SEARCH_LOADING' });
      try {
        const rows = await search(trimmed, { signal: controller.signal });
        if (controller.signal.aborted) return;
        dispatch({ type: 'SEARCH_READY', results: Array.isArray(rows) ? rows : [] });
      } catch (error) {
        if (isAbortError(error) || controller.signal.aborted) return;
        toastError(error, t('errors.generic', { ns: 'common' }));
        dispatch({ type: 'SEARCH_ERROR' });
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [state.query, state.view, createOnly, search, t]);

  useEffect(() => {
    if (detailsId == null || typeof loadDetails !== 'function') return undefined;
    const controller = new AbortController();
    (async () => {
      try {
        const details = await loadDetails(detailsId, { signal: controller.signal });
        if (controller.signal.aborted) return;
        dispatch({ type: 'DETAILS_READY', details });
      } catch (error) {
        if (isAbortError(error) || controller.signal.aborted) return;
        toastError(error, t('errors.generic', { ns: 'common' }));
      }
    })();
    return () => controller.abort();
  }, [detailsId, loadDetails, t]);

  const handleQueryChange = useCallback(
    (event) => {
      const raw = event.target.value;
      const next = typeof normalizeQuery === 'function' ? normalizeQuery(raw) : raw;
      dispatch({ type: 'SET_QUERY', query: next });
    },
    [normalizeQuery],
  );

  const handleAssign = async () => {
    if (!canAssign || submitLockRef.current) return;
    submitLockRef.current = true;
    dispatch({ type: 'SUBMIT_START' });
    try {
      await onAssign(state.staged, state.details);
      toast.success(successAssign);
      onClose();
    } catch (error) {
      toastError(error, t('errors.generic', { ns: 'common' }));
      submitLockRef.current = false;
      dispatch({ type: 'SUBMIT_FAIL' });
    }
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    if (submitLockRef.current || submitting || !state.draft.name.trim()) return;
    submitLockRef.current = true;
    dispatch({ type: 'SUBMIT_START' });
    try {
      await onCreate({ name: state.draft.name.trim(), extras: state.draft.extras });
      toast.success(successCreate);
      onClose();
    } catch (error) {
      toastError(error, t('errors.generic', { ns: 'common' }));
      submitLockRef.current = false;
      dispatch({ type: 'SUBMIT_FAIL' });
    }
  };

  const setExtras = useCallback((next) => {
    dispatch({
      type: 'SET_DRAFT_EXTRAS',
      extras: typeof next === 'function' ? next(state.draft.extras) : next,
    });
  }, [state.draft.extras]);

  const showRequestNew = allowCreate && !createOnly;
  const trimmedQuery = state.query.trim();
  const currentDetails =
    state.committed &&
    (!state.staged?.id || String(state.staged.id) === String(state.committed.id))
      ? state.details
      : null;

  return (
    <PopupShell
      onClose={onClose}
      closeDisabled={submitting}
      panelClassName="entity-assign-popup"
      ariaLabelledBy="entity-assign-popup-title"
    >
      <CloseButton
        className="entity-assign-popup__close"
        variant="floating"
        onClick={onClose}
        disabled={submitting}
        aria-label={t('buttons.close', { ns: 'common' })}
      />
      <div className="entity-assign-popup__header">
        <div className="entity-assign-popup__heading">
          <h2 id="entity-assign-popup-title" className="entity-assign-popup__title">
            {title}
          </h2>
          {contextLine && (
            <p className="entity-assign-popup__context">{contextLine}</p>
          )}
        </div>
      </div>

      <div className="entity-assign-popup__body">
        {state.view === 'pick' && (
          <>
            {state.committed && (
              <div className="entity-assign-popup__current">
                {currentLabel && (
                  <div className="entity-assign-popup__current-label">{currentLabel}</div>
                )}
                <div className="entity-assign-popup__current-row">
                  {renderCurrent
                    ? renderCurrent(state.committed, currentDetails)
                    : state.committed.name}
                </div>
              </div>
            )}

            <div className="entity-assign-popup__search-row">
              <SearchField
                type="text"
                autoComplete="off"
                className="entity-assign-popup__search-input"
                value={state.query}
                onChange={handleQueryChange}
                placeholder={searchPlaceholder}
                disabled={submitting}
              />
              {showRequestNew && (
                <button
                  type="button"
                  className="entity-assign-popup__request-new"
                  onClick={() => dispatch({ type: 'OPEN_CREATE' })}
                  disabled={submitting}
                >
                  {requestNewLabel}
                </button>
              )}
            </div>

            {state.resultsStatus === 'loading' && (
              <div className="entity-assign-popup__status">
                {t('loading.searching', { ns: 'common' })}
              </div>
            )}
            {state.resultsStatus === 'idle' && (
              <p className="entity-assign-popup__hint">
                {emptyQueryHint || t('entityAssignPopup.emptyQueryHint')}
              </p>
            )}
            {(state.resultsStatus === 'error' ||
              (state.resultsStatus === 'ready' && trimmedQuery && state.results.length === 0)) && (
              <div className="entity-assign-popup__status">{noResultsText}</div>
            )}
            {state.resultsStatus === 'ready' && state.results.length > 0 && (
              <div className="entity-assign-popup__results">
                {state.results.map((row) => {
                  const staged = state.staged?.id != null && String(row.id) === String(state.staged.id);
                  return (
                    <button
                      key={row.id}
                      type="button"
                      className={`entity-assign-popup__result${staged ? ' entity-assign-popup__result--staged' : ''}`}
                      onClick={() => dispatch({ type: 'STAGE', row })}
                      disabled={submitting}
                    >
                      {renderResult ? renderResult(row) : row.name}
                    </button>
                  );
                })}
              </div>
            )}

            {state.details && renderDetails && renderDetails(state.details)}

            {canAssign && (
              <button
                type="button"
                className="entity-assign-popup__assign btn-fill-success"
                onClick={handleAssign}
              >
                {assignLabel}
              </button>
            )}
          </>
        )}

        {state.view === 'create' && (
          <form className="entity-assign-popup__create" onSubmit={handleCreate}>
            {!createOnly && (
              <button
                type="button"
                className="entity-assign-popup__back"
                onClick={() => dispatch({ type: 'BACK' })}
                disabled={submitting}
              >
                <ChevronIcon direction="left" size={14} />
                {t('entityAssignPopup.back')}
              </button>
            )}
            {createTitle && <h3 className="entity-assign-popup__create-title">{createTitle}</h3>}
            <div className="entity-assign-popup__field">
              <label htmlFor="entity-assign-name">{createNameLabel}</label>
              <input
                id="entity-assign-name"
                type="text"
                autoComplete="off"
                value={state.draft.name}
                onChange={(event) => dispatch({ type: 'SET_DRAFT_NAME', name: event.target.value })}
                placeholder={createNamePlaceholder}
                required
                disabled={submitting}
              />
            </div>
            {renderCreateExtra &&
              renderCreateExtra({
                extras: state.draft.extras,
                setExtras,
                disabled: submitting,
              })}
            <button
              type="submit"
              className={`entity-assign-popup__submit btn-fill-primary${submitting ? ' loading' : ''}`}
              disabled={submitting || !state.draft.name.trim()}
            >
              {submitting ? t('entityAssignPopup.submitting') : createSubmitLabel}
            </button>
          </form>
        )}
      </div>
    </PopupShell>
  );
}

export default EntityAssignPopup;
