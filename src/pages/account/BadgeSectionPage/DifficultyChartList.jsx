import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '@/utils/api';
import { routes } from '@/api/routes';

const PAGE_SIZE = 20;
const kinds = ['clear', 'wf', 'pp'];

export default function DifficultyChartList({ playerId, difficultyId }) {
  const { t } = useTranslation('pages');
  const [kind, setKind] = useState('clear');
  const [offset, setOffset] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const requestKey = `${playerId}:${difficultyId}:${kind}:${offset}:${attempt}`;
  const current = result?.key === requestKey ? result : null;
  const available = Number(playerId) > 0 && Number(difficultyId) > 0;

  useEffect(() => {
    if (!available) return undefined;
    const controller = new AbortController();
    async function load() {
      try {
        const { data } = await api.get(routes.badgesV3.playerDifficultyLevels(playerId, difficultyId), {
          params: { kind, offset, limit: PAGE_SIZE }, signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (!Array.isArray(data?.levels) || !Number.isInteger(data.total) || data.total < 0) throw new Error('Invalid chart page');
        if (offset > 0 && offset >= data.total) {
          setOffset(Math.floor(Math.max(0, data.total - 1) / PAGE_SIZE) * PAGE_SIZE);
          return;
        }
        setResult({ key: requestKey, levels: data.levels, total: data.total });
      } catch {
        if (!controller.signal.aborted) setResult({ key: requestKey, failed: true });
      }
    }
    load();
    return () => controller.abort();
  }, [playerId, difficultyId, available, kind, offset, requestKey]);

  function selectKind(next) {
    setKind(next);
    setOffset(0);
  }
  const title = t('badges.difficultyMatrix.charts');
  if (!available) return <p>{t('badges.difficultyMatrix.unavailable')}</p>;
  return (
    <section className="difficulty-badges__charts" aria-label={title}>
      <h4>{title}</h4>
      <div className="difficulty-badges__kinds" role="group" aria-label={title}>
        {kinds.map(value => (
          <button key={value} type="button" aria-pressed={kind === value} onClick={() => selectKind(value)}>
            {t(`badges.difficultyMatrix.kinds.${value}`)}
          </button>
        ))}
      </div>
      {!current && <p role="status">{t('common:loading.generic')}</p>}
      {current?.failed && (
        <div className="difficulty-badges__error">
          <p role="status">{t('badges.difficultyMatrix.loadFailed')}</p>
          <button type="button" onClick={() => setAttempt(n => n + 1)}>{t('badges.difficultyMatrix.retry')}</button>
        </div>
      )}
      {current?.levels && (
        current.levels.length ? (
          <>
            <p role="status">{t('badges.difficultyMatrix.range', { first: offset + 1, last: offset + current.levels.length, total: current.total })}</p>
            <ul className="difficulty-badges__chart-list">
              {current.levels.map(level => (
                <li key={level.id}>
                  <Link to={`/levels/${level.id}`}>
                    <span>{level.song || t('badges.creditChart', { credit: level.id })}</span>
                    {level.artist && <small>{level.artist}</small>}
                  </Link>
                </li>
              ))}
            </ul>
            {current.total > PAGE_SIZE && (
              <nav className="difficulty-badges__pages" aria-label={t('badges.difficultyMatrix.pages')}>
                <button type="button" disabled={!offset} onClick={() => setOffset(n => Math.max(0, n - PAGE_SIZE))}>{t('common:buttons.previous')}</button>
                <button type="button" disabled={offset + PAGE_SIZE >= current.total} onClick={() => setOffset(n => n + PAGE_SIZE)}>{t('common:buttons.next')}</button>
              </nav>
            )}
          </>
        ) : <p role="status">{t('badges.difficultyMatrix.empty')}</p>
      )}
    </section>
  );
}
