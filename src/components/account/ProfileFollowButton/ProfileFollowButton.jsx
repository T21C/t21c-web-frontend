// tuf-search: #ProfileFollowButton #profileFollowButton #account
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { BellIcon, BellOffIcon, UserMinusIcon, UserPlusIcon } from '@/components/common/icons';
import { Portal } from '@/components/common/Portal/Portal';
import { useAuth } from '@/contexts/AuthContext';
import { PORTALED_PANEL_CLASS, usePortaledPanelAnchor } from '@/hooks/usePortaledPanelAnchor';
import api from '@/utils/api';
import './profileFollowButton.css';

const followSession = new Map();

function sessionKey(userId, route) {
  return `${userId}:${route}`;
}

function readFollowSession(userId, route) {
  if (!userId || !route) return null;
  return followSession.get(sessionKey(userId, route)) ?? null;
}

function writeFollowSession(userId, route, value) {
  if (!userId || !route) return;
  followSession.set(sessionKey(userId, route), value);
}

function levelFromProps(following, notifyLevel) {
  if (!following) return null;
  return notifyLevel === 'none' ? 'none' : 'all';
}

const ProfileFollowButton = ({
  following = false,
  notifyLevel = null,
  followRoute,
  onFollowChange,
  compact = false,
}) => {
  const { t } = useTranslation('pages');
  const { user } = useAuth();
  const cached = readFollowSession(user?.id, followRoute);
  const [isFollowing, setIsFollowing] = useState(() => cached?.following ?? Boolean(following));
  const [level, setLevel] = useState(() => cached?.level ?? levelFromProps(following, notifyLevel));
  const [saving, setSaving] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const savingRef = useRef(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  const { panelStyle, portalRoot } = usePortaledPanelAnchor({
    open: menuOpen,
    anchorRef: buttonRef,
    panelRef: menuRef,
    minHeight: 0,
    maxHeightCap: 280,
    maxPanelWidth: 220,
    horizontalAlign: 'end',
    gap: 6,
  });

  useEffect(() => {
    const resolvedLevel = levelFromProps(following, notifyLevel);
    const stored = readFollowSession(user?.id, followRoute);
    if (
      stored
      && stored.following === Boolean(following)
      && stored.level === resolvedLevel
      && user?.id
      && followRoute
    ) {
      followSession.delete(sessionKey(user.id, followRoute));
    }
    const next = readFollowSession(user?.id, followRoute);
    if (next) {
      setIsFollowing(next.following);
      setLevel(next.level);
      return;
    }
    setIsFollowing(Boolean(following));
    setLevel(resolvedLevel);
  }, [following, notifyLevel, followRoute, user?.id]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onPointerDown = (event) => {
      const target = event.target;
      if (rootRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setMenuOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const applyState = (data) => {
    const resolvedFollowing = Boolean(data?.following);
    const resolvedLevel = resolvedFollowing
      ? (data?.notifyLevel === 'none' ? 'none' : 'all')
      : null;
    setIsFollowing(resolvedFollowing);
    setLevel(resolvedLevel);
    writeFollowSession(user?.id, followRoute, {
      following: resolvedFollowing,
      level: resolvedLevel,
    });
    onFollowChange?.({
      following: resolvedFollowing,
      followerCount: data?.followerCount,
      notifyLevel: resolvedLevel,
    });
  };

  const resultLabel = (resolvedFollowing, resolvedLevel) => {
    if (!resolvedFollowing) return t('profile.unfollow');
    if (resolvedLevel === 'none') return t('profile.followNotifyNone');
    return t('profile.followNotifyAll');
  };

  const save = async (body) => {
    if (!user) {
      toast.error(t('profile.followLogin'));
      return;
    }
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const { data } = await api.put(followRoute, body);
      applyState(data);
      const resolvedFollowing = Boolean(data?.following);
      const resolvedLevel = resolvedFollowing
        ? (data?.notifyLevel === 'none' ? 'none' : 'all')
        : null;
      toast.success(resultLabel(resolvedFollowing, resolvedLevel));
      setMenuOpen(false);
    } catch {
      toast.error(t('profile.followError'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const stopCardNavigation = (event) => {
    event.preventDefault();
    event.stopPropagation();
  };

  const handleTriggerClick = (event) => {
    stopCardNavigation(event);
    if (savingRef.current) return;
    if (!user) {
      toast.error(t('profile.followLogin'));
      return;
    }
    if (isFollowing) {
      setMenuOpen((open) => !open);
      return;
    }
    void save({ following: true, notifyLevel: 'all' });
  };

  let Icon = compact ? UserPlusIcon : BellIcon;
  let iconClass = compact ? '' : 'profile-follow-button__icon--muted';
  if (isFollowing && level === 'none') {
    Icon = BellOffIcon;
    iconClass = '';
  } else if (isFollowing) {
    Icon = BellIcon;
    iconClass = 'profile-follow-button__bell--filled';
  }
  const label = isFollowing ? resultLabel(true, level) : t('profile.follow');
  const iconSize = compact ? 18 : 28;
  const buttonClass = compact
    ? `profile-follow-button__btn${isFollowing ? ' profile-follow-button__btn--active' : ''}`
    : 'profile-header__action-btn';

  const menu = menuOpen && (
    <Portal when={menuOpen} root={portalRoot}>
      <div
        ref={menuRef}
        className={`profile-follow-button__menu ${PORTALED_PANEL_CLASS}`}
        style={{
          ...panelStyle,
          visibility: panelStyle ? 'visible' : 'hidden',
        }}
        role="menu"
        aria-label={t('profile.followMenuAria')}
        aria-busy={saving}
      >
        <button
          type="button"
          role="menuitem"
          className={`profile-follow-button__option${level === 'all' ? ' profile-follow-button__option--active' : ''}`}
          onClick={(event) => {
            stopCardNavigation(event);
            void save({ following: true, notifyLevel: 'all' });
          }}
          disabled={saving}
          aria-disabled={saving}
        >
          <BellIcon
            color="currentColor"
            size={18}
            className="profile-follow-button__bell--filled"
          />
          {t('profile.followNotifyAll')}
        </button>
        <button
          type="button"
          role="menuitem"
          className={`profile-follow-button__option${level === 'none' ? ' profile-follow-button__option--active' : ''}`}
          onClick={(event) => {
            stopCardNavigation(event);
            void save({ following: true, notifyLevel: 'none' });
          }}
          disabled={saving}
          aria-disabled={saving}
        >
          <BellOffIcon color="currentColor" size={18} />
          {t('profile.followNotifyNone')}
        </button>
        <button
          type="button"
          role="menuitem"
          className="profile-follow-button__option profile-follow-button__option--unfollow"
          onClick={(event) => {
            stopCardNavigation(event);
            void save({ following: false });
          }}
          disabled={saving}
          aria-disabled={saving}
        >
          <UserMinusIcon color="currentColor" size={18} />
          {t('profile.unfollow')}
        </button>
      </div>
    </Portal>
  );

  return (
    <div
      className={`profile-follow-button${compact ? ' profile-follow-button--compact' : ''}`}
      ref={rootRef}
      onClick={stopCardNavigation}
    >
      <button
        ref={buttonRef}
        type="button"
        className={buttonClass}
        onClick={handleTriggerClick}
        title={label}
        aria-label={label}
        aria-pressed={isFollowing}
        aria-haspopup={isFollowing ? 'menu' : undefined}
        aria-expanded={isFollowing ? menuOpen : undefined}
        disabled={saving}
      >
        <Icon color="currentColor" size={iconSize} className={iconClass} />
      </button>
      {menu}
    </div>
  );
};

export default ProfileFollowButton;
