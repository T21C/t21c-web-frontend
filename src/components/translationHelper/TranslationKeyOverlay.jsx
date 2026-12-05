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
import { splitTranslationMarks } from '@/utils/translationHelper/keyMark';
import { subscribeTranslationSaved } from '@/utils/translationHelper/previewBundle';
import { TranslationChromePortal } from './TranslationChromePortal';
import './translationKeyOverlay.css';

const MARK_CHAR = '\u2063';

const skippedParent = (node) => {
  const parent = node.parentElement;
  if (!parent) return true;
  if (parent.closest('[data-tl-skip], .translation-key-mark')) return true;
  const tag = parent.tagName;
  if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'INPUT') return true;
  if (parent.closest('[contenteditable="true"]')) return true;
  return false;
};

const decorateTextNode = (node) => {
  const parts = splitTranslationMarks(node.nodeValue || '');
  if (!parts.some((part) => part.kind === 'mark')) return;
  const fragment = document.createDocumentFragment();
  parts.forEach((part) => {
    if (part.kind === 'text') {
      if (part.text) fragment.append(document.createTextNode(part.text));
      return;
    }
    const mark = document.createElement('span');
    mark.className = `translation-key-mark${part.missing ? ' translation-key-mark--missing' : ''}`;
    mark.dataset.tlKey = part.fullKey;
    mark.dataset.tlMissing = part.missing ? '1' : '0';
    mark.textContent = part.text;
    fragment.append(mark);
  });
  node.replaceWith(fragment);
};

const decorateRoot = (root) => {
  if (!root) return;
  if (document.title.includes(MARK_CHAR)) {
    const parts = splitTranslationMarks(document.title);
    document.title = parts.map((part) => part.text).join('');
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue || !node.nodeValue.includes(MARK_CHAR)) return NodeFilter.FILTER_REJECT;
      if (skippedParent(node)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(decorateTextNode);
};

const unwrapMarks = () => {
  document.querySelectorAll('.translation-key-mark').forEach((mark) => {
    mark.replaceWith(document.createTextNode(mark.textContent || ''));
  });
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
    const apply = () => {
      if (!getTranslationHighlight().enabled) {
        unwrapMarks();
        return;
      }
      decorateRoot(document.body);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(apply);
    };
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    const unsubscribe = subscribeTranslationHighlight(schedule);
    schedule();
    return () => {
      unsubscribe();
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const onMouseOver = (event) => {
      const target = event.target;
      if (!(target instanceof Element) || target.closest('[data-tl-skip]')) return;
      const mark = target.closest('.translation-key-mark');
      const linked = findLinkedTooltipMark(target);
      if (!mark && !linked) return;
      const rect = (mark || target).getBoundingClientRect();
      const fullKey = mark?.dataset.tlKey || linked?.fullKey || '';
      const linkedKey = mark && linked && linked.fullKey !== fullKey ? linked.fullKey : '';
      setTooltip({
        fullKey,
        missing: mark ? mark.dataset.tlMissing === '1' : !!linked?.missing,
        linkedKey: mark ? linkedKey : '',
        linkedOnly: !mark && !!linked,
        top: rect.top,
        left: rect.left,
      });
    };
    const onMouseOut = (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const mark = target.closest('.translation-key-mark');
      const host = target.closest('[data-tooltip-content], [data-tooltip-html], [data-tooltip-id], [title]');
      if (!mark && !host) return;
      const next = event.relatedTarget instanceof Element ? event.relatedTarget : null;
      if (mark && next?.closest('.translation-key-mark') === mark) return;
      if (host && next?.closest('[data-tooltip-content], [data-tooltip-html], [data-tooltip-id], [title]') === host) return;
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
        ...editorPosition(rect || mark.getBoundingClientRect()),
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
      const mark = target.closest('.translation-key-mark');
      if (!mark) return;
      event.preventDefault();
      event.stopPropagation();
      openEditor(mark);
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
      event.preventDefault();
      event.stopPropagation();
      if (event.type !== 'pointerdown' || event.button !== 0) return;
      const mark = target.closest('.translation-key-mark')
        || target.closest('a, button, [role="button"]')?.querySelector('.translation-key-mark');
      if (!mark) return;
      openEditor(mark);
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
                {tooltip.linkedOnly && t('translations.helper.tooltipEditLinked', { applyPostProcessor: false })}
                {!tooltip.linkedOnly && tooltip.missing && highlight.interceptClicks && t('translations.helper.tooltipMissingClick', { applyPostProcessor: false })}
                {!tooltip.linkedOnly && tooltip.missing && !highlight.interceptClicks && t('translations.helper.tooltipMissing', { applyPostProcessor: false })}
                {!tooltip.linkedOnly && !tooltip.missing && highlight.interceptClicks && t('translations.helper.tooltipEditClick', { applyPostProcessor: false })}
                {!tooltip.linkedOnly && !tooltip.missing && !highlight.interceptClicks && t('translations.helper.tooltipEdit', { applyPostProcessor: false })}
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
                    return;
                  }
                  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                    event.preventDefault();
                    save(event);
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
