// tuf-search: #SubmissionAnnouncementRequestNote #announcementRequest #admin #submissionManagement
import { useTranslation } from 'react-i18next';
import { formatRemainingDuration } from '@/utils/announcementDelay';
import { formatDate } from '@/utils/Utility';

export default function SubmissionAnnouncementRequestNote({ submission }) {
  const { t, i18n } = useTranslation(['components', 'pages']);
  if (!submission) return null;

  if (submission.skipAnnouncement) {
    return (
      <p className="announcement-request-note">
        <span>{t('submissionManagement.announcementRequest.skip', { ns: 'pages' })}</span>
      </p>
    );
  }

  if (!submission.announceAt) return null;
  const at = new Date(submission.announceAt);
  if (Number.isNaN(at.getTime())) return null;

  const date = formatDate(submission.announceAt, i18n.language);
  const remaining = at.getTime() > Date.now()
    ? formatRemainingDuration(at, t)
    : '';

  return (
    <p className="announcement-request-note">
      <span>{t('submissionManagement.announcementRequest.afterLabel', { ns: 'pages' })}</span>
      <span>
        {remaining
          ? t('submissionManagement.announcementRequest.afterDetail', { ns: 'pages', date, time: remaining })
          : date}
      </span>
    </p>
  );
}
