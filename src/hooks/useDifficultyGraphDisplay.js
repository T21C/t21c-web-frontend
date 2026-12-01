// tuf-search: #useDifficultyGraphDisplay #difficultyGraph #profile
import { useCallback, useState } from 'react';

const STORAGE_KEY = 'tuf.profileDifficultyGraph.display';

function readMode() {
  if (typeof window === 'undefined') return 'bars';
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'pie' ? 'pie' : 'bars';
  } catch {
    return 'bars';
  }
}

/** Viewer choice for the profile difficulty graph. Shared by player and creator profiles. */
export function useDifficultyGraphDisplay() {
  const [mode, setMode] = useState(readMode);

  const update = useCallback((next) => {
    const value = next === 'pie' ? 'pie' : 'bars';
    setMode(value);
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {
      /* quota / private mode */
    }
  }, []);

  return [mode, update];
}
