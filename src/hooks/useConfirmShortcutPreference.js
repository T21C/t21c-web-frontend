// tuf-search: #useConfirmShortcutPreference #preferences #shortcuts
import { CLIENT_PREF_KEYS } from '@/utils/clientPreferences';
import { useClientPreference } from '@/hooks/useClientPreference';
import {
  CONFIRM_SHORTCUT_CTRL_ENTER,
  CONFIRM_SHORTCUT_CTRL_S,
} from '@/utils/confirmShortcut';

export { CONFIRM_SHORTCUT_CTRL_ENTER, CONFIRM_SHORTCUT_CTRL_S };

export const CONFIRM_SHORTCUTS = Object.freeze([
  CONFIRM_SHORTCUT_CTRL_ENTER,
  CONFIRM_SHORTCUT_CTRL_S,
]);

/**
 * Persisted Preferences → Shortcuts → confirm/save chord.
 * `ctrlEnter` (default) or `ctrlS`. Anything else is treated as `ctrlEnter`.
 */
export function useConfirmShortcutPreference() {
  return useClientPreference(
    CLIENT_PREF_KEYS.INPUT_CONFIRM_SHORTCUT,
    CONFIRM_SHORTCUT_CTRL_ENTER,
  );
}
