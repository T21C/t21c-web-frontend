// tuf-search: #AccountStatusBanners #accountStatusBanners #account
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { hasFlag, isUserBanned, permissionFlags } from '@/utils/UserPermissions';
import { hasAccountEmail } from '@/utils/accountEmail';
import { StatusBanner } from '@/components/common/display/StatusBanner/StatusBanner';
import api from '@/utils/api';
import { routes } from '@/api/routes';

const formatDeletionInstant = (value) => {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString();
};

/**
 * Account status ribbons for profile (own) and edit profile.
 * Pending deletion takes priority over ban during grace.
 */
export function AccountStatusBanners({ variant = 'edit', user, navigate }) {
  const { t } = useTranslation('pages');
  const [standing, setStanding] = useState(null);
  const playerId = user?.playerId || user?.player?.id;

  useEffect(() => {
    if (!playerId) return undefined;
    let cancelled = false;
    api.get(routes.rules.mine())
      .then((response) => {
        if (!cancelled) setStanding(response.data);
      })
      .catch(() => {
        if (!cancelled) setStanding(null);
      });
    return () => {
      cancelled = true;
    };
  }, [playerId]);

  if (!user) return null;

  const hasPendingDeletion = Boolean(user.deletionExecuteAt && user.deletionScheduledAt);

  if (hasPendingDeletion) {
    const withCreator = Boolean(user.deletionIncludeCreator);
    return (
      <StatusBanner dismissible tone="warning" placement="dock" role="status">
        {withCreator
          ? t('profile.accountScheduledDeletionWithCreator', {
              date: formatDeletionInstant(user.deletionExecuteAt),
            })
          : t('profile.accountScheduledDeletion', {
              date: formatDeletionInstant(user.deletionExecuteAt),
            })}
      </StatusBanner>
    );
  }

  if (isUserBanned(user)) {
    const until = user.player?.bannedUntil;
    return (
      <StatusBanner dismissible tone="danger" placement="dock" role="status">
        {until
          ? t('profile.bannedUntil', { date: formatDeletionInstant(until) })
          : t('profile.banned')}
      </StatusBanner>
    );
  }

  if ((standing?.activePoints || 0) > 0 || (standing?.pendingPoints || 0) > 0) {
    return (
      <StatusBanner dismissible tone="warning" placement="dock" role="status">
        {t('profile.passWarnings', {
          active: standing.activePoints,
          pending: standing.pendingPoints,
          cap: standing.warningCap,
        })}
      </StatusBanner>
    );
  }

  if (hasFlag(user, permissionFlags.SUBMISSIONS_PAUSED)) {
    return (
      <StatusBanner dismissible tone="caution" placement="dock" role="status">
        {t('profile.submissionSuspended')}
      </StatusBanner>
    );
  }

  if (!hasAccountEmail(user)) {
    return (
      <StatusBanner
        tone="accent"
        placement="dock"
        interactive
        onClick={() => navigate?.('/settings/account')}
        role="button"
      >
        {t('profile.emailMissing')}
        <span className="status-banner__arrow" aria-hidden>
          ➔
        </span>
      </StatusBanner>
    );
  }

  if (!hasFlag(user, permissionFlags.EMAIL_VERIFIED)) {
    return (
      <StatusBanner
        tone="accent"
        placement="dock"
        interactive
        onClick={() => navigate?.('/profile/verify-email')}
        role="button"
      >
        {t('profile.emailVerification')}
        <span className="status-banner__arrow" aria-hidden>
          ➔
        </span>
      </StatusBanner>
    );
  }

  return null;
}
