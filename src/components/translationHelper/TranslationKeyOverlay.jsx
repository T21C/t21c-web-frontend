// tuf-search: #TranslationKeyOverlay #translationHelper
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import i18next from '@/translations/config';
import {
  createTranslationSave,
  getTranslationHelperTabId,
  postTranslationIpc,
} from '@/utils/translationHelper/channel';
import {
  getTranslationHighlight,
  subscribeTranslationHighlight,
  TRANSLATION_PREVIEW_LANGUAGE,
} from '@/utils/translationHelper/highlightState';
import {
  locateTranslationMarks,
  splitTranslationMarks,
  translationMarkAtOffset,
} from '@/utils/translationHelper/keyMark';
import { subscribeTranslationSaved } from '@/utils/translationHelper/previewBundle';
import { TranslationChromePortal } from './TranslationChromePortal';
import './translationKeyOverlay.css';

const MARK_CHAR = '\u2063';
const KEY_HIGHLIGHT = 'tuf-tl-key';
const MISSING_HIGHLIGHT = 'tuf-tl-missing';

const HighlightAPI = typeof window !== 'undefined' ? window.Highlight : undefined;

const highlightsSupported = () => Boolean(
  typeof CSS !== 'undefined' && CSS.highlights && HighlightAPI,
);

const skippedParent = (node) => {
  const parent = node.parentElement;
  if (!parent) return true;
  if (parent.closest('[data-tl-skip]')) return true;
  const tag = parent.tagName;
  if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'INPUT') return true;
  if (parent.closest('[contenteditable="true"]')) return true;
  return false;
};

const stripTitleMarks = () => {
  if (!document.title.includes(MARK_CHAR)) return;
  document.title = splitTranslationMarks(document.title).map((part) => part.text).join('');
};

const walkMarkedText = (root, visit) => {
  if (!root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue || !node.nodeValue.includes(MARK_CHAR)) return NodeFilter.FILTER_REJECT;
      if (skippedParent(node)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  while (walker.nextNode()) visit(walker.currentNode);
};

const clearKeyHighlights = () => {
  if (!highlightsSupported()) return;
  CSS.highlights.delete(KEY_HIGHLIGHT);
  CSS.highlights.delete(MISSING_HIGHLIGHT);
};

const applyKeyHighlights = (root) => {
  if (!highlightsSupported()) return;
  const present = new HighlightAPI();
  const missing = new HighlightAPI();
  walkMarkedText(root, (node) => {
    locateTranslationMarks(node.nodeValue || '').forEach((mark) => {
      if (mark.visibleEnd <= mark.visibleStart) return;
      try {
        const range = document.createRange();
        range.setStart(node, mark.visibleStart);
        range.setEnd(node, mark.visibleEnd);
        (mark.missing ? missing : present).add(range);
      } catch {
        // Text node was replaced while scanning.
      }
    });
  });
  CSS.highlights.set(KEY_HIGHLIGHT, present);
  CSS.highlights.set(MISSING_HIGHLIGHT, missing);
};

const unwrapLegacyMarks = () => {
  document.querySelectorAll('.translation-key-mark').forEach((mark) => {
    mark.replaceWith(document.createTextNode(mark.textContent || ''));
  });
};

const refreshMarks = () => {
  stripTitleMarks();
  if (document.querySelector('.translation-key-mark')) unwrapLegacyMarks();
  if (!getTranslationHighlight().enabled) {
    clearKeyHighlights();
    document.documentElement.classList.remove('translation-helper-mark-hover');
    return;
  }
  applyKeyHighlights(document.body);
};

const readCaret = (x, y) => {
  if (typeof document.caretPositionFromPoint === 'function') {
    const pos = document.caretPositionFromPoint(x, y);
    if (pos) return { node: pos.offsetNode, offset: pos.offset };
  }
  if (typeof document.caretRangeFromPoint === 'function') {
    const range = document.caretRangeFromPoint(x, y);
    if (range) return { node: range.startContainer, offset: range.startOffset };
  }
  return null;
};

const rectForOffsets = (node, start, end) => {
  try {
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, Math.max(start, end));
    return range.getBoundingClientRect();
  } catch {
    return null;
  }
};

const hitTranslationMark = (x, y) => {
  const caret = readCaret(x, y);
  let node = caret?.node || null;
  let offset = caret?.offset || 0;
  if (node && node.nodeType === Node.ELEMENT_NODE && typeof offset === 'number') {
    node = node.childNodes[offset] || node;
    offset = 0;
  }
  if (node?.nodeType === Node.TEXT_NODE && !skippedParent(node)) {
    const located = translationMarkAtOffset(node.nodeValue || '', offset);
    if (located) {
      return {
        fullKey: located.fullKey,
        missing: located.missing,
        text: located.text,
        rect: rectForOffsets(node, located.visibleStart, located.visibleEnd),
      };
    }
  }
  const el = document.elementFromPoint(x, y);
  if (!(el instanceof Element) || el.closest('[data-tl-skip]')) return null;
  const fromNode = markFromNode(el);
  if (!fromNode) return null;
  return { ...fromNode, rect: el.getBoundingClientRect() };
};

const rawTranslation = (fullKey) => {
  const splitAt = fullKey.indexOf(':');
  if (splitAt <= 0) return '';
  const ns = fullKey.slice(0, splitAt);
  const keyPath = fullKey.slice(splitAt + 1);
  const preview = i18next.getResource(TRANSLATION_PREVIEW_LANGUAGE, ns, keyPath);
  if (typeof preview === 'string') return preview;
  const english = i18next.getResource('en', ns, keyPath);
  return typeof english === 'string' ? english : '';
};

const editorPosition = (rect) => {
  const width = Math.min(352, window.innerWidth - 24);
  const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
  const below = rect.bottom + 8;
  const top = below + 190 > window.innerHeight ? Math.max(12, rect.top - 190) : below;
  return { top, left, width };
};

const firstMarkFromText = (value) => {
  if (!value || !value.includes(MARK_CHAR)) return null;
  return splitTranslationMarks(value).find((part) => part.kind === 'mark') || null;
};

const markFromNode = (node) => {
  if (!(node instanceof Element)) return null;
  const existing = node.matches('.translation-key-mark')
    ? node
    : node.querySelector('.translation-key-mark');
  if (existing) {
    return {
      fullKey: existing.dataset.tlKey || '',
      missing: existing.dataset.tlMissing === '1',
      text: existing.textContent || '',
    };
  }
  return firstMarkFromText(node.textContent);
};

const findLinkedTooltipMark = (from) => {
  if (!(from instanceof Element)) return null;

  const contentHost = from.closest('[data-tooltip-content]');
  const fromContent = firstMarkFromText(contentHost?.getAttribute('data-tooltip-content'));
  if (fromContent) return fromContent;

  const htmlHost = from.closest('[data-tooltip-html]');
  const fromHtml = firstMarkFromText(htmlHost?.getAttribute('data-tooltip-html'));
  if (fromHtml) return fromHtml;

  const idHost = from.closest('[data-tooltip-id]');
  const tooltipId = idHost?.getAttribute('data-tooltip-id');
  if (tooltipId) {
    const fromBody = markFromNode(document.getElementById(tooltipId));
    if (fromBody) return fromBody;
  }

  let node = from;
  while (node instanceof Element) {
    const fromTitle = firstMarkFromText(node.getAttribute('title'));
    if (fromTitle) return fromTitle;
    node = node.parentElement;
  }
  return null;
};

const TEXT_INPUT_TYPES = new Set(['', 'text', 'search', 'email', 'password', 'tel', 'url', 'number']);

const translationTextField = (target) => {
  if (!(target instanceof Element)) return null;
  const field = target.closest('input, textarea');
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return null;
  if (field.closest('[data-tl-skip]')) return null;
  if (field instanceof HTMLInputElement && !TEXT_INPUT_TYPES.has(field.type)) return null;
  return field;
};

const fieldPlaceholderMark = (target) => {
  const field = translationTextField(target);
  if (!field) return null;
  const mark = firstMarkFromText(field.getAttribute('placeholder'))
    || firstMarkFromText(field.getAttribute('aria-placeholder'));
  if (!mark) return null;
  return { mark, field };
};

const clickRect = (target) => {
  const host = target instanceof Element
    ? (target.closest('a, button, [role="button"], [data-tooltip-id], [data-tooltip-content], [title]') || target)
    : null;
  return (host || target).getBoundingClientRect();
};

export const TranslationKeyOverlay = () => {
  const { t } = useTranslation('pages');
  const highlight = useSyncExternalStore(
    subscribeTranslationHighlight,
    getTranslationHighlight,
    getTranslationHighlight,
  );
  const [tooltip, setTooltip] = useState(null);
  const [editor, setEditor] = useState(null);

  useEffect(() => subscribeTranslationSaved((message) => {
    if (!message.ok) return;
    setEditor((current) => (current?.fullKey === message.fullKey ? null : current));
  }), []);

  useEffect(() => {
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(refreshMarks);
    };
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    const unsubscribe = subscribeTranslationHighlight(schedule);
    schedule();
    return () => {
      unsubscribe();
      cancelAnimationFrame(frame);
      observer.disconnect();
      clearKeyHighlights();
      document.documentElement.classList.remove('translation-helper-mark-hover');
    };
  }, []);

  useEffect(() => {
    const onMouseOver = (event) => {
      const target = event.target;
      if (!(target instanceof Element) || target.closest('[data-tl-skip]')) {
        document.documentElement.classList.remove('translation-helper-mark-hover');
        return;
      }
      const placeholder = getTranslationHighlight().interceptClicks
        ? fieldPlaceholderMark(target)
        : null;
      const mark = placeholder ? null : hitTranslationMark(event.clientX, event.clientY);
      const linked = placeholder ? null : findLinkedTooltipMark(target);
      document.documentElement.classList.toggle(
        'translation-helper-mark-hover',
        Boolean(mark || placeholder),
      );
      if (!mark && !linked && !placeholder) {
        setTooltip(null);
        return;
      }
      const rect = mark?.rect || clickRect(placeholder?.field || target);
      const fullKey = mark?.fullKey || placeholder?.mark.fullKey || linked?.fullKey || '';
      const linkedKey = mark && linked && linked.fullKey !== fullKey ? linked.fullKey : '';
      setTooltip({
        fullKey,
        missing: mark ? !!mark.missing : !!(placeholder?.mark.missing || linked?.missing),
        linkedKey: mark ? linkedKey : '',
        linkedOnly: !mark && !placeholder && !!linked,
        placeholder: !!placeholder,
        top: rect.top,
        left: rect.left,
      });
    };
    const onMouseOut = (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const next = event.relatedTarget instanceof Element ? event.relatedTarget : null;
      if (next?.closest('[data-tl-skip]')) {
        document.documentElement.classList.remove('translation-helper-mark-hover');
        setTooltip(null);
        return;
      }
      if (next) return;
      document.documentElement.classList.remove('translation-helper-mark-hover');
      setTooltip(null);
    };
    const openEditor = (mark, rect) => {
      const fullKey = mark.fullKey || mark.dataset?.tlKey || '';
      const missing = mark.missing === true || mark.dataset?.tlMissing === '1';
      const text = mark.text || mark.textContent || '';
      setTooltip(null);
      setEditor({
        fullKey,
        missing,
        draft: rawTranslation(fullKey) || text,
        ...editorPosition(rect && Number.isFinite(rect.top) ? rect : { top: 12, left: 12, bottom: 12 }),
      });
    };
    const onDoubleClick = (event) => {
      const target = event.target;
      if (!(target instanceof Element) || target.closest('[data-tl-skip]')) return;
      if (event.shiftKey) {
        const linked = findLinkedTooltipMark(target);
        if (linked) {
          event.preventDefault();
          event.stopPropagation();
          openEditor(linked, clickRect(target));
          return;
        }
      }
      const mark = hitTranslationMark(event.clientX, event.clientY);
      if (!mark) return;
      event.preventDefault();
      event.stopPropagation();
      openEditor(mark, mark.rect);
    };
    const swallowClick = (event) => {
      const target = event.target;
      if (!(target instanceof Element) || target.closest('[data-tl-skip]')) return;
      if (!getTranslationHighlight().enabled) return;

      const shiftTooltip = event.shiftKey && event.button === 0
        ? findLinkedTooltipMark(target)
        : null;
      if (shiftTooltip) {
        event.preventDefault();
        event.stopPropagation();
        if (event.type === 'pointerdown') openEditor(shiftTooltip, clickRect(target));
        return;
      }

      if (!getTranslationHighlight().interceptClicks) return;
      const placeholder = fieldPlaceholderMark(target);
      if (placeholder) {
        event.preventDefault();
        event.stopPropagation();
        if (event.type !== 'pointerdown' || event.button !== 0) return;
        openEditor(placeholder.mark, clickRect(placeholder.field));
        return;
      }
      const mark = hitTranslationMark(event.clientX, event.clientY);
      if (!mark) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.type !== 'pointerdown' || event.button !== 0) return;
      openEditor(mark, mark.rect);
    };
    document.addEventListener('mouseover', onMouseOver);
    document.addEventListener('mouseout', onMouseOut);
    document.addEventListener('dblclick', onDoubleClick, true);
    const clickEvents = ['pointerdown', 'mousedown', 'click', 'auxclick'];
    clickEvents.forEach((type) => window.addEventListener(type, swallowClick, true));
    return () => {
      document.removeEventListener('mouseover', onMouseOver);
      document.removeEventListener('mouseout', onMouseOut);
      document.removeEventListener('dblclick', onDoubleClick, true);
      clickEvents.forEach((type) => window.removeEventListener(type, swallowClick, true));
    };
  }, []);

  const save = (event) => {
    event.preventDefault();
    if (!editor) return;
    const sent = postTranslationIpc(createTranslationSave({
      tabId: getTranslationHelperTabId(),
      fullKey: editor.fullKey,
      value: editor.draft,
    }));
    if (!sent) toast.error(t('translations.helper.saveNoHelper', { applyPostProcessor: false }));
  };

  const showLayer = highlight.enabled && (tooltip || editor);

  return (
    <TranslationChromePortal when={showLayer}>
        <div className="translation-key-layer" data-tl-skip>
          {tooltip && !editor && (
            <div
              className="translation-key-tooltip"
              style={{ top: Math.max(8, tooltip.top - 36), left: Math.max(8, tooltip.left) }}
            >
              <code className="translation-key-tooltip__key">{tooltip.fullKey}</code>
              <span>
                {tooltip.placeholder && t('translations.helper.tooltipPlaceholderClick', { applyPostProcessor: false })}
                {!tooltip.placeholder && tooltip.linkedOnly && t('translations.helper.tooltipEditLinked', { applyPostProcessor: false })}
                {!tooltip.placeholder && !tooltip.linkedOnly && tooltip.missing && highlight.interceptClicks && t('translations.helper.tooltipMissingClick', { applyPostProcessor: false })}
                {!tooltip.placeholder && !tooltip.linkedOnly && tooltip.missing && !highlight.interceptClicks && t('translations.helper.tooltipMissing', { applyPostProcessor: false })}
                {!tooltip.placeholder && !tooltip.linkedOnly && !tooltip.missing && highlight.interceptClicks && t('translations.helper.tooltipEditClick', { applyPostProcessor: false })}
                {!tooltip.placeholder && !tooltip.linkedOnly && !tooltip.missing && !highlight.interceptClicks && t('translations.helper.tooltipEdit', { applyPostProcessor: false })}
              </span>
              {tooltip.linkedKey && (
                <>
                  <code className="translation-key-tooltip__key">{tooltip.linkedKey}</code>
                  <span>{t('translations.helper.tooltipEditLinked', { applyPostProcessor: false })}</span>
                </>
              )}
            </div>
          )}
          {editor && (
            <form
              className="translation-key-editor"
              style={{ top: editor.top, left: editor.left, width: editor.width }}
              onSubmit={save}
            >
              <code className="translation-key-editor__key">{editor.fullKey}</code>
              <textarea
                className="translation-key-editor__input"
                value={editor.draft}
                rows={4}
                autoFocus
                onChange={(event) => {
                  const draft = event.target.value;
                  setEditor((current) => (current ? { ...current, draft } : current));
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    setEditor(null);
                  }
                }}
              />
              <div className="translation-key-editor__actions">
                <button type="submit" className="btn-fill-primary btn-sm">
                  {t('translations.helper.editorSave', { applyPostProcessor: false })}
                </button>
                <button
                  type="button"
                  className="btn-fill-secondary btn-sm"
                  onClick={() => setEditor(null)}
                >
                  {t('translations.helper.editorCancel', { applyPostProcessor: false })}
                </button>
              </div>
            </form>
          )}
        </div>
    </TranslationChromePortal>
  );
};
