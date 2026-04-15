// ────────────────────────────────────────────────────────
// CLIENT-SIDE CACHE
// Stores search results in chrome.storage.session (tab-scoped)
// with TTL so repeated searches don't re-hit the backend.
// ────────────────────────────────────────────────────────

const SearchCache = (() => {
  const PREFIX = 'cache:';

  async function get(key) {
    return new Promise(resolve => {
      chrome.storage.session.get([PREFIX + key], result => {
        const entry = result[PREFIX + key];
        if (!entry) return resolve(null);
        if (Date.now() > entry.expiresAt) {
          chrome.storage.session.remove([PREFIX + key]);
          return resolve(null);
        }
        resolve(entry.data);
      });
    });
  }

  async function set(key, data, ttlMs = CACHE_TTL_MS) {
    return new Promise(resolve => {
      chrome.storage.session.set({
        [PREFIX + key]: { data, expiresAt: Date.now() + ttlMs }
      }, resolve);
    });
  }

  async function clear() {
    return new Promise(resolve => {
      chrome.storage.session.get(null, items => {
        const cacheKeys = Object.keys(items).filter(k => k.startsWith(PREFIX));
        chrome.storage.session.remove(cacheKeys, resolve);
      });
    });
  }

  return { get, set, clear };
})();
