// tuf-search: #AccountStatusBanners #accountStatusBanners #account
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { hasFlag, isUserBanned, permissionFlags } from '@/utils/UserPermissions';
import { hasAccountEmail } from '@/utils/accountEmail';
import { StatusBanner } from '@/components/common/display/StatusBanner/StatusBanner';
import { useClientPreference } from '@/hooks/useClientPreference';
import { CLIENT_PREF_KEYS } from '@/utils/clientPreferences';
import api from '@/utils/api';
import { routes } from '@/api/routes';

const formatDeletionInstant = (value) => {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString();
};

function maxIncidentId(incidents) {
  if (!Array.isArray(incidents) || !incidents.length) return 0;
  return incidents.reduce((max, row) => {
    const id = Number(row?.id);
    return Number.isInteger(id) && id > max ? id : max;
  }, 0);
}

/**
 * Account status ribbons for profile (own) and edit profile.
 * Pending deletion takes priority over ban during grace.
 */
export function AccountStatusBanners({ variant = 'edit', user, navigate }) {
  const { t } = useTranslation('pages');
  const [standing, setStanding] = useState(null);
  const [standingReady, setStandingReady] = useState(!user?.playerId && !user?.player?.id);
  const [dismissedIncidentId, setDismissedIncidentId] = useClientPreference(
    CLIENT_PREF_KEYS.PASS_WARNINGS_BANNER_DISMISSED_INCIDENT_ID,
    0,
  );
  const [dismissedBanKey, setDismissedBanKey] = useClientPreference(
    CLIENT_PREF_KEYS.BAN_BANNER_DISMISSED_KEY,
    '',
  );
  const playerId = user?.playerId || user?.player?.id;

  useEffect(() => {
    if (!playerId) {
      setStandingReady(true);
      return undefined;
    }
    let cancelled = false;
    setStandingReady(false);
    api.get(routes.rules.mine())
      .then((response) => {
        if (!cancelled) setStanding(response.data);
      })
      .catch(() => {
        if (!cancelled) setStanding(null);
      })
      .finally(() => {
        if (!cancelled) setStandingReady(true);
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

  if (isUserBanned(user) && standingReady) {
    const until = user.player?.bannedUntil;
    const fallbackKey = until
      ? `until:${new Date(until).toISOString()}`
      : 'permanent';
    const banKey = standing?.banKey || fallbackKey;
    if (banKey !== dismissedBanKey) {
      return (
        <StatusBanner
          dismissible
          tone="danger"
          placement="dock"
          interactive={Boolean(navigate)}
          onClick={navigate ? () => navigate('/settings/standing') : undefined}
          onDismiss={() => setDismissedBanKey(banKey)}
          role={navigate ? 'button' : 'status'}
        >
          {until
            ? t('profile.bannedUntil', { date: formatDeletionInstant(until) })
            : t('profile.banned')}
        </StatusBanner>
      );
    }
  }

  const activePoints = standing?.activePoints || 0;
  const latestIncidentId = maxIncidentId(standing?.incidents);
  const dismissedId = Number(dismissedIncidentId) || 0;
  const showWarnings = activePoints > 0 && latestIncidentId > dismissedId;

  if (showWarnings) {
    return (
      <StatusBanner
        dismissible
        tone="warning"
        placement="dock"
        interactive={Boolean(navigate)}
        onClick={navigate ? () => navigate('/settings/standing') : undefined}
        onDismiss={() => {
          setDismissedIncidentId(Math.max(dismissedId, latestIncidentId));
        }}
        role={navigate ? 'button' : 'status'}
      >
        {t('profile.passWarnings', {
          active: activePoints,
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
