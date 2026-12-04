const loaders = {
  en: () => import('./en.js'),
  ja: () => import('./ja.js'),
  ko: () => import('./ko.js'),
  es: () => import('./es.js'),
  pt: () => import('./pt.js'),
  fr: () => import('./fr.js'),
  de: () => import('./de.js'),
  it: () => import('./it.js'),
  ru: () => import('./ru.js'),
  ar: () => import('./ar.js'),
  hi: () => import('./hi.js'),
  id: () => import('./id.js'),
  tr: () => import('./tr.js'),
  vi: () => import('./vi.js'),
  th: () => import('./th.js'),
};

export function createLanguageLoader(catalogs, wishCalls, registerWishes) {
  const pending = new Map();

  function load(code) {
    if (code === 'zh' || code === 'zh-Hant' || catalogs[code]?.ready) return Promise.resolve();
    if (!Object.prototype.hasOwnProperty.call(loaders, code)) return Promise.reject(new Error(`Unsupported language: ${code}`));
    if (pending.has(code)) return pending.get(code);

    const loading = loaders[code]().then(({ register }) => {
      // Keep the game's supplemental translations, which are installed before loading a catalog.
      const overrides = catalogs[code];
      try {
        register(catalogs, code === 'en' ? wishCalls : registerWishes);
        Object.assign(catalogs[code].words, overrides?.words);
        Object.assign(catalogs[code].pats, overrides?.pats);
      } catch (error) {
        catalogs[code] = overrides;
        throw error;
      }
    }).finally(() => pending.delete(code));
    pending.set(code, loading);
    return loading;
  }

  return code => {
    // Chinese is built in. Other languages use English for missing translations.
    if (code === 'zh' || code === 'zh-Hant') return load(code);
    return Promise.all([load('en'), load(code)]);
  };
}
