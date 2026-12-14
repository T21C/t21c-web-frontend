// tuf-search: #announcementDelay
export const ANNOUNCEMENT_DELAY_MAX_MS = 365 * 24 * 60 * 60 * 1000;

export const EMPTY_ANNOUNCEMENT_DELAY = {
  skipAnnouncement: false,
  announceAt: null,
};

export function toDatetimeLocalValue(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function computeAnnounceAt({ mode, minutes, hours, days, datetimeLocal }, now = new Date()) {
  if (mode === 'minutes') {
    const n = Number(minutes);
    if (!Number.isFinite(n) || n < 1) return null;
    return new Date(now.getTime() + n * 60 * 1000);
  }
  if (mode === 'hours') {
    const n = Number(hours);
    if (!Number.isFinite(n) || n < 1) return null;
    return new Date(now.getTime() + n * 60 * 60 * 1000);
  }
  if (mode === 'days') {
    const n = Number(days);
    if (!Number.isFinite(n) || n < 1) return null;
    return new Date(now.getTime() + n * 24 * 60 * 60 * 1000);
  }
  if (!datetimeLocal) return null;
  const date = new Date(datetimeLocal);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

export function validateAnnounceAt(date, now = new Date()) {
  if (!date) return 'required';
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return 'invalid';
  if (date.getTime() <= now.getTime()) return 'past';
  if (date.getTime() > now.getTime() + ANNOUNCEMENT_DELAY_MAX_MS) return 'max';
  return null;
}

export function formatRemainingDuration(date, t, now = new Date()) {
  const ms = (date instanceof Date ? date : new Date(date)).getTime() - now.getTime();
  if (!Number.isFinite(ms)) return '';
  const totalMinutes = Math.max(0, Math.round(ms / 60000));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  const parts = [];
  if (days > 0) parts.push(t('announcementDelayPopup.duration.days', { count: days }));
  if (hours > 0) parts.push(t('announcementDelayPopup.duration.hours', { count: hours }));
  if (minutes > 0 || parts.length === 0) {
    parts.push(t('announcementDelayPopup.duration.minutes', { count: minutes }));
  }
  return parts.join(' ');
}

export function toAnnouncementDelayPayload(request) {
  if (request?.skipAnnouncement) {
    return { skipAnnouncement: true, announceAt: null };
  }
  return {
    skipAnnouncement: false,
    announceAt: request?.announceAt || null,
  };
}

export function isAnnouncementDelayActive(request) {
  return Boolean(request?.skipAnnouncement || request?.announceAt);
}
