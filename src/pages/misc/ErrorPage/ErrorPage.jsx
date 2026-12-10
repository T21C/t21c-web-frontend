// tuf-search: #ErrorPage #errorPage #error
import { useTranslation } from 'react-i18next';
import './errorpage.css';

function formatErrorMessage(error) {
  if (!error) return '';
  if (typeof error === 'string') return error;
  if (error.message) return error.message;
  return String(error);
}

function formatStack(error, componentStack, componentStackLabel) {
  const parts = [];
  if (error?.stack) parts.push(error.stack);
  if (componentStack) {
    parts.push(componentStackLabel, componentStack.trim());
  }
  return parts.join('\n\n');
}

/**
 * Sentry.ErrorBoundary fallback — receives { error, componentStack, eventId, resetError }.
 */
export default function ErrorPage({ error, componentStack, eventId, resetError }) {
  const { t } = useTranslation('pages');
  const message = formatErrorMessage(error) || t('error.fallbackMessage');
  const stack = formatStack(error, componentStack, t('error.componentStack')) || t('error.noStack');

  const handleReload = () => {
    window.location.href = '/';
  };

  return (
    <div className="error-page">
      <div className="error-page__content">
        <p className="error-page__eyebrow">{t('error.eyebrow')}</p>
        <h1 className="error-page__title">{t('error.title')}</h1>
        <p className="error-page__notice">{t('error.notice')}</p>

        <div className="error-page__summary">
          <p className="error-page__summary-label">{t('error.summaryLabel')}</p>
          <p className="error-page__summary-message">{message}</p>
          {eventId && (
            <p className="error-page__event-id">
              {t('error.reportId')} <code>{eventId}</code>
            </p>
          )}
        </div>

        <details className="error-page__details">
          <summary>{t('error.details')}</summary>
          <pre className="error-page__stack">{stack}</pre>
        </details>

        <div className="error-page__actions">
          {typeof resetError === 'function' && (
            <button
              type="button"
              className="btn-fill-primary"
              onClick={resetError}
            >
              {t('error.tryAgain')}
            </button>
          )}
          <button
            type="button"
            className="btn-fill-neutral"
            onClick={handleReload}
          >
            {t('error.home')}
          </button>
        </div>
      </div>
    </div>
  );
}
