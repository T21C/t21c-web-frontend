// tuf-search: #translationHelper #folderWatch

const POLL_MS = 1500;
const DEBOUNCE_MS = 300;

const isJsonPath = (parts) => {
  if (!Array.isArray(parts) || parts.length < 2) return false;
  const ns = parts[0];
  const name = parts[parts.length - 1];
  return (ns === 'common' || ns === 'pages' || ns === 'components')
    && typeof name === 'string'
    && name.endsWith('.json');
};

const snapshotTimes = async (files) => {
  const times = new Map();
  for (const [path, record] of files) {
    try {
      times.set(path, (await record.handle.getFile()).lastModified);
    } catch {
      times.set(path, -1);
    }
  }
  return times;
};

export const watchLanguageFolder = ({
  root,
  getFiles,
  onExternalChange,
  isOwnWrite,
}) => {
  let stopped = false;
  let pollTimer = 0;
  let debounceTimer = 0;
  let observer = null;
  let mtimes = new Map();

  const fire = () => {
    if (stopped || isOwnWrite?.()) return;
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      if (stopped || isOwnWrite?.()) return;
      onExternalChange();
    }, DEBOUNCE_MS);
  };

  const poll = async () => {
    if (stopped) return;
    const files = getFiles?.() || new Map();
    let changed = files.size !== mtimes.size;
    for (const [path, record] of files) {
      try {
        const modified = (await record.handle.getFile()).lastModified;
        if (mtimes.has(path) && mtimes.get(path) !== modified) changed = true;
        mtimes.set(path, modified);
      } catch {
        if (mtimes.has(path)) changed = true;
      }
    }
    for (const path of mtimes.keys()) {
      if (!files.has(path)) {
        changed = true;
        mtimes.delete(path);
      }
    }
    if (changed) fire();
    if (!stopped) pollTimer = window.setTimeout(poll, POLL_MS);
  };

  const start = async () => {
    mtimes = await snapshotTimes(getFiles?.() || new Map());
    if (typeof window.FileSystemObserver === 'function') {
      try {
        observer = new window.FileSystemObserver((records) => {
          if (stopped || isOwnWrite?.()) return;
          const relevant = (Array.isArray(records) ? records : []).some((record) => {
            if (record?.type === 'unknown' || record?.type === 'errored') return true;
            return isJsonPath(record?.relativePathComponents);
          });
          if (relevant) fire();
        });
        await observer.observe(root, { recursive: true });
        return;
      } catch {
        observer = null;
      }
    }
    poll();
  };

  start();

  return () => {
    stopped = true;
    window.clearTimeout(pollTimer);
    window.clearTimeout(debounceTimer);
    observer?.disconnect?.();
  };
};
