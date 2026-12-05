// tuf-search: #TranslationChromePortal #translationHelper
import { Portal } from '@/components/common/Portal';
import { getFloatChromeRoot } from '@/utils/portalRoot';

/**
 * Mount translator chrome on `#tuf-float-chrome` (body, `--z-float`).
 * Overlay/chip inside `#root` (z-index 2) cannot paint above `#tuf-popup-stack`.
 */
export function TranslationChromePortal({ children, when = true }) {
  if (!when || typeof document === 'undefined') return null;
  const root = getFloatChromeRoot();
  if (!root) return null;
  return (
    <Portal root={root} hideOnNavigate={false}>
      {children}
    </Portal>
  );
}
