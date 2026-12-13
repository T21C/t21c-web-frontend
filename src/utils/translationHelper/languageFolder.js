// tuf-search: #translationHelper #languageFolder

const NAMESPACES = ['common', 'pages', 'components'];

const englishTranslationFiles = import.meta.glob(
  '../../translations/languages/en/{common,pages,components}/*.json',
);

export const listEnglishTranslationPaths = () => Object.keys(englishTranslationFiles)
  .map((path) => {
    const match = path.match(/\/en\/(common|pages|components)\/([^/]+)\.json$/);
    if (!match) return null;
    return `${match[1]}/${match[2]}.json`;
  })
  .filter(Boolean)
  .sort();

let englishCatalogPromise = null;

export const loadEnglishTranslationCatalog = () => {
  if (englishCatalogPromise) return englishCatalogPromise;
  englishCatalogPromise = Promise.all(
    Object.entries(englishTranslationFiles).map(async ([path, loader]) => {
      const match = path.match(/\/en\/(common|pages|components)\/([^/]+)\.json$/);
      if (!match) return null;
      const mod = await loader();
      const json = mod?.default ?? mod;
      if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
      return { relativePath: `${match[1]}/${match[2]}.json`, json };
    }),
  ).then((rows) => rows.filter(Boolean).sort((left, right) => (
    left.relativePath.localeCompare(right.relativePath)
  )));
  return englishCatalogPromise;
};

const readJsonFile = async (handle, relativePath) => {
  try {
    const file = await handle.getFile();
    const text = await file.text();
    const json = text.trim() ? JSON.parse(text) : {};
    if (!json || typeof json !== 'object' || Array.isArray(json)) {
      throw new Error(relativePath);
    }
    return { json, size: file.size };
  } catch (error) {
    if (error instanceof Error && error.message === relativePath) throw error;
    throw new Error(relativePath);
  }
};

export const readLanguageFolder = async (root, previousFiles = new Map()) => {
  const resources = { common: {}, pages: {}, components: {} };
  const files = new Map();

  for (const ns of NAMESPACES) {
    let directory;
    try {
      directory = await root.getDirectoryHandle(ns);
    } catch (error) {
      if (error?.name === 'NotFoundError') continue;
      throw error;
    }

    for await (const [name, handle] of directory.entries()) {
      if (handle.kind !== 'file' || !name.endsWith('.json')) continue;
      const relativePath = `${ns}/${name}`;
      let json;
      let size = 0;
      try {
        const loaded = await readJsonFile(handle, relativePath);
        json = loaded.json;
        size = loaded.size;
      } catch (error) {
        const previous = previousFiles.get(relativePath);
        if (!previous) throw error;
        json = previous.json;
        size = previous.size || 0;
      }
      files.set(relativePath, { handle, json, size });
      if (ns === 'common') Object.assign(resources.common, json);
      else resources[ns][name.slice(0, -'.json'.length)] = json;
    }
  }

  return { resources, files, fileCount: files.size };
};

export const initializeEmptyLanguageFolder = async (root) => {
  const paths = listEnglishTranslationPaths();
  for (const relativePath of paths) {
    const [ns, fileName] = relativePath.split('/');
    const directory = await root.getDirectoryHandle(ns, { create: true });
    const handle = await directory.getFileHandle(fileName, { create: true });
    await writeLanguageFile({ handle, json: {} });
  }
  return paths.length;
};

export const createLanguageFile = async (root, located) => {
  const directory = await root.getDirectoryHandle(located.ns, { create: true });
  const handle = await directory.getFileHandle(`${located.fileName}.json`, { create: true });
  return { handle, json: {}, size: 0 };
};

export const writeLanguageFile = async (record) => {
  const text = `${JSON.stringify(record.json, null, 2)}\n`;
  const writable = await record.handle.createWritable();
  await writable.write(text);
  await writable.close();
  record.size = new Blob([text]).size;
};

const writeTails = new WeakMap();

/** Serialize disk writes for one file. Each write reads `record.json` when it runs. */
export const enqueueLanguageFileWrite = (record) => {
  const previous = writeTails.get(record) || Promise.resolve();
  const next = previous.catch(() => {}).then(() => writeLanguageFile(record));
  writeTails.set(record, next);
  next.finally(() => {
    if (writeTails.get(record) === next) writeTails.delete(record);
  });
  return next;
};
