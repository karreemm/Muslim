/**
 * Minimal stand-in for Next's incremental data cache so unit tests can
 * exercise `unstable_cache` without a running Next server.
 */
export function installFakeIncrementalCache() {
  const store = new Map<string, { value: unknown }>();
  const fakeCache = {
    store,
    isOnDemandRevalidate: false,
    async generateSimpleCacheKey(key: string) {
      return key;
    },
    async get(key: string) {
      const entry = store.get(key);
      return entry ? { value: entry.value, isStale: false } : null;
    },
    async set(key: string, value: unknown) {
      store.set(key, { value });
    },
    async delete(key: string) {
      return store.delete(key);
    },
  };

  const globalStore = globalThis as { __incrementalCache?: unknown };
  globalStore.__incrementalCache = fakeCache;

  return {
    store,
    uninstall() {
      delete globalStore.__incrementalCache;
    },
  };
}
