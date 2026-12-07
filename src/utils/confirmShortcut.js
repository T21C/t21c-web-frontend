// tuf-search: #confirmShortcut #preferences #shortcuts
import { getTopPopupShell } from '@/utils/portalRoot';
import { CLIENT_PREF_KEYS, getClientPreference } from '@/utils/clientPreferences';

export const CONFIRM_SHORTCUT_CTRL_ENTER = 'ctrlEnter';
export const CONFIRM_SHORTCUT_CTRL_S = 'ctrlS';

function isVisibleSubmit(button) {
  if (!button?.isConnected || !button.form) return false;
  if (button.closest('[hidden]')) return false;
  return button.getClientRects().length > 0;
}

function visibleSubmits(root) {
  if (!root?.querySelectorAll) return [];
  return [...root.querySelectorAll('button[type="submit"]')].filter(isVisibleSubmit);
}

function resolveConfirmButton() {
  const top = getTopPopupShell();
  if (top) {
    const inPopup = visibleSubmits(top)[0];
    if (inPopup) return inPopup;
  }

  const active = typeof document !== 'undefined' ? document.activeElement : null;
  const focusedForm = active instanceof Element ? active.closest('form') : null;
  if (focusedForm) {
    const inForm = visibleSubmits(document).find((button) => button.form === focusedForm);
    if (inForm) return inForm;
  }

  const pageButtons = visibleSubmits(document).filter((button) => !button.closest('.popup-shell'));
  if (pageButtons.length === 1) return pageButtons[0];
  return null;
}

function isConfirmChord(event) {
  if (event.repeat || event.isComposing) return false;
  if (event.altKey || event.shiftKey) return false;
  if (!(event.ctrlKey || event.metaKey)) return false;
  const mode = getClientPreference(
    CLIENT_PREF_KEYS.INPUT_CONFIRM_SHORTCUT,
    CONFIRM_SHORTCUT_CTRL_ENTER,
  );
  if (mode === CONFIRM_SHORTCUT_CTRL_S) return event.key.toLowerCase() === 's';
  return event.key === 'Enter';
}

function onConfirmKeyDown(event) {
  if (!isConfirmChord(event)) return;
  const button = resolveConfirmButton();
  if (!button) return;
  event.preventDefault();
  event.stopPropagation();
  if (button.disabled) return;
  button.form.requestSubmit(button);
}

export function installConfirmShortcutListener() {
  if (typeof document === 'undefined') return () => {};
  document.addEventListener('keydown', onConfirmKeyDown, true);
  return () => document.removeEventListener('keydown', onConfirmKeyDown, true);
}
