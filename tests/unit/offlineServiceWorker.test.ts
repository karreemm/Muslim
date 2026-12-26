import vm from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as getServiceWorker } from "@/app/sw.js/route";
import {
  AUDIO_OFFLINE_CACHE,
  QURAN_OFFLINE_CACHE,
  RECITATION_OFFLINE_CACHE,
} from "@/lib/offline/constants";
import { coreOfflineRoutes } from "@/lib/offline/coreRoutes";
import {
  disableOfflineMode,
  enableOfflineMode,
  hasOfflineData,
  reconcileOfflineModeAfterRemoval,
  registerInstalledAppOffline,
  syncOfflineServiceWorkerOnVisit,
} from "@/lib/offline/serviceWorker";
import { STORAGE_KEYS, writeString } from "@/lib/storage";

const CORE_ROUTES_AR = coreOfflineRoutes("ar");

function expectCoreRoutes(routes: string[]) {
  for (const route of CORE_ROUTES_AR) {
    expect(routes).toContain(route);
  }
}

type FakeWorker = {
  state: ServiceWorkerState;
  postMessage: ReturnType<typeof vi.fn>;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
};

interface FakeRegistration {
  active: FakeWorker | null;
  installing: FakeWorker | null;
  waiting: FakeWorker | null;
  update: ReturnType<typeof vi.fn>;
  unregister: ReturnType<typeof vi.fn>;
}

function createFakeCacheStorage(initial: Record<string, string[]> = {}) {
  const store = new Map<string, Map<string, Response>>();
  for (const [name, urls] of Object.entries(initial)) {
    store.set(name, new Map(urls.map((url) => [url, new Response("cached")])));
  }
  return {
    store,
    async keys() {
      return [...store.keys()];
    },
    async has(name: string) {
      return store.has(name);
    },
    async delete(name: string) {
      return store.delete(name);
    },
    async open(name: string) {
      if (!store.has(name)) store.set(name, new Map());
      const entries = store.get(name)!;
      return {
        async keys() {
          return [...entries.keys()].map((url) => ({ url }));
        },
        async match(request: string) {
          return entries.get(request);
        },
        async put(request: string, response: Response) {
          entries.set(request, response);
        },
      };
    },
    async match(request: string) {
      for (const entries of store.values()) {
        if (entries.has(request)) return entries.get(request);
      }
      return undefined;
    },
  };
}

function createWorker(): FakeWorker {
  return {
    state: "activated",
    postMessage: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
}

function createRegistration(active = createWorker()): FakeRegistration {
  return {
    active,
    installing: null,
    waiting: null,
    update: vi.fn(async () => undefined),
    unregister: vi.fn(async () => true),
  };
}

function installServiceWorkerMock(
  options: {
    existing?: FakeRegistration[];
    active?: FakeWorker;
  } = {},
) {
  const active = options.active ?? createWorker();
  const registration = createRegistration(active);
  const existing = options.existing ?? [];
  const serviceWorker = {
    getRegistrations: vi.fn(async () => existing),
    register: vi.fn(async () => registration),
    ready: Promise.resolve(registration),
  };
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: serviceWorker,
  });
  return { serviceWorker, registration, active };
}

function lastPrimeMessage(active: FakeWorker) {
  const calls = active.postMessage.mock.calls;
  return calls.at(-1)?.[0] as
    { type: string; routes: string[]; includeRecitationAssets: boolean } | undefined;
}

beforeEach(() => {
  window.localStorage.clear();
  vi.stubEnv("NODE_ENV", "production");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("[]", { status: 200 })),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "serviceWorker");
  window.localStorage.clear();
});

describe("service worker cache policy", () => {
  it("keeps content-hashed asset caches stable across deployments and preserves downloaded caches", async () => {
    const source = await getServiceWorker().text();
    expect(source).toContain('const SHELL_CACHE = "muslim-v2-shell";');
    expect(source).toContain('const ASSET_CACHE = "muslim-v2-assets";');
    expect(source).toContain('const DATA_CACHE = "muslim-v2-data";');
    expect(source).toContain('const ROUTE_CACHE = "muslim-v2-routes";');
    for (const cacheName of [
      QURAN_OFFLINE_CACHE,
      AUDIO_OFFLINE_CACHE,
      RECITATION_OFFLINE_CACHE,
    ]) {
      expect(source).toContain(`"${cacheName}"`);
    }
  });

  it("installs only the offline shell and primes routes from the feature request", async () => {
    const source = await getServiceWorker().text();
    const installStart = source.indexOf('self.addEventListener("install"');
    const messageStart = source.indexOf('self.addEventListener("message"');
    const installBlock = source.slice(installStart, messageStart);
    expect(installBlock).toContain("PRECACHE_URLS");
    expect(installBlock).not.toContain("ROUTE_CACHE");
    expect(installBlock).not.toContain("ASSET_CACHE");
    expect(source).toContain('const PRECACHE_URLS = ["/offline.html"];');
    expect(source).not.toContain("buildPrecacheRoutes");
  });

  it("caches route-referenced assets, CSS fonts, and page hashes while priming", async () => {
    const source = await getServiceWorker().text();
    expect(source).toContain("extractCssAssetUrls");
    expect(source).toContain("PAGE_HASHES_URL");
    expect(source).toContain("PAGE_HASH_HEADER");
    expect(source).toContain("ensureCached(DATA_CACHE, CATALOG_URL");
    expect(source).not.toContain("ensureCached(SEARCH_CACHE, SEARCH_URL)");
  });
});

describe("route cache migration", () => {
  it("keeps the previous route cache usable offline until the new route cache is fully primed", async () => {
    const source = await getServiceWorker().text();
    const origin = "https://app.test";
    const store = new Map<string, Map<string, Response>>();
    const keyFor = (request: string | { url: string }) => {
      const raw = typeof request === "string" ? request : request.url;
      const url = new URL(raw, origin);
      return `${url.pathname}${url.search}`;
    };
    const getCache = (name: string) => {
      if (!store.has(name)) store.set(name, new Map());
      const entries = store.get(name)!;
      return {
        async match(
          request: string | { url: string },
          options: { ignoreSearch?: boolean } = {},
        ) {
          const key = keyFor(request);
          if (entries.has(key)) return entries.get(key)!.clone();
          if (options.ignoreSearch) {
            const path = key.split("?")[0];
            for (const [entryKey, response] of entries) {
              if (entryKey.split("?")[0] === path) return response.clone();
            }
          }
          return undefined;
        },
        async put(request: string | { url: string }, response: Response) {
          entries.set(keyFor(request), response.clone());
        },
        async keys() {
          return [...entries.keys()].map((key) => ({
            url: `${origin}${key}`,
          }));
        },
      };
    };
    const cachesMock = {
      async open(name: string) {
        return getCache(name);
      },
      async keys() {
        return [...store.keys()];
      },
      async delete(name: string) {
        return store.delete(name);
      },
      async has(name: string) {
        return store.has(name);
      },
      async match(
        request: string | { url: string },
        options: { ignoreSearch?: boolean } = {},
      ) {
        for (const name of store.keys()) {
          const match = await getCache(name).match(request, options);
          if (match) return match;
        }
        return undefined;
      },
    };

    let fetchImpl: (input: string | { url: string }) => Promise<Response> = async () => {
      throw new Error("offline");
    };
    const listeners = new Map<string, ((event: unknown) => void)[]>();
    const self = {
      location: { origin },
      addEventListener(type: string, handler: (event: unknown) => void) {
        listeners.set(type, [...(listeners.get(type) ?? []), handler]);
      },
      skipWaiting: vi.fn(async () => undefined),
      clients: { claim: vi.fn(async () => undefined) },
    };
    vm.runInNewContext(source, {
      self,
      caches: cachesMock,
      fetch: (input: string | { url: string }) => fetchImpl(input),
      URL,
      Response,
      Headers,
      console,
    });

    async function emit(type: string, event: Record<string, unknown>) {
      let wait: Promise<unknown> | undefined;
      let response: Promise<Response> | undefined;
      const fullEvent = {
        ...event,
        waitUntil(promise: Promise<unknown>) {
          wait = promise;
        },
        respondWith(promise: Promise<Response>) {
          response = promise;
        },
      };
      for (const handler of listeners.get(type) ?? []) handler(fullEvent);
      if (wait) await wait;
      return response ? await response : undefined;
    }

    const route = "/en/read-quran/surah/1";
    const oldCache = getCache("muslim-v2-old-routes");
    await oldCache.put(route, new Response("old-html", { status: 200 }));

    // Activation must not delete the old route cache before the replacement
    // has been primed.
    await emit("activate", {});
    expect(store.has("muslim-v2-old-routes")).toBe(true);

    // Priming fails (offline): the old route cache stays and still answers
    // offline navigations.
    await emit("message", {
      data: {
        type: "PRIME_OFFLINE_APP",
        routes: [route],
        includeRecitationAssets: false,
      },
    });
    expect(store.has("muslim-v2-old-routes")).toBe(true);
    const offlineResponse = await emit("fetch", {
      request: {
        method: "GET",
        url: `${origin}${route}`,
        mode: "navigate",
        headers: new Headers(),
      },
    });
    expect(await offlineResponse!.text()).toBe("old-html");

    // Once priming succeeds, the old route cache is pruned and the new one
    // serves the fresh HTML.
    fetchImpl = async (input) => {
      const path = keyFor(input);
      if (path === route) {
        return new Response("<html><body>new-html</body></html>", {
          status: 200,
        });
      }
      if (path === "/offline-assets.json") {
        return new Response("[]", { status: 200 });
      }
      if (path.startsWith("/data/")) {
        return new Response("{}", { status: 200 });
      }
      return new Response("not found", { status: 404 });
    };
    await emit("message", {
      data: {
        type: "PRIME_OFFLINE_APP",
        routes: [route],
        includeRecitationAssets: false,
      },
    });
    expect(store.has("muslim-v2-old-routes")).toBe(false);
    const newCacheName = [...store.keys()].find(
      (key) => key.endsWith("-routes") && key !== "muslim-v2-old-routes",
    );
    expect(newCacheName).toBeTruthy();
    const fresh = await getCache(newCacheName!).match(route);
    expect(await fresh!.text()).toContain("new-html");
  });
});

describe("external asset base and existing downloads", () => {
  it("serves legacy same-origin layout and font cache entries for external asset requests", async () => {
    vi.stubEnv("NEXT_PUBLIC_ASSET_BASE_URL", "https://assets.example.com");
    const source = await getServiceWorker().text();
    expect(source).toContain('const ASSET_BASE_URL = "https://assets.example.com";');

    const origin = "https://app.example";
    const assetOrigin = "https://assets.example.com";
    const store = new Map<string, Map<string, Response>>();
    const normalizeUrl = (request: string | { url: string }) =>
      new URL(typeof request === "string" ? request : request.url, origin).href;
    const getCache = (name: string) => {
      if (!store.has(name)) store.set(name, new Map());
      const entries = store.get(name)!;
      return {
        async match(request: string | { url: string }) {
          return entries.get(normalizeUrl(request))?.clone();
        },
        async put(request: string | { url: string }, response: Response) {
          entries.set(normalizeUrl(request), response.clone());
        },
        async keys() {
          return [...entries.keys()].map((url) => ({ url }));
        },
      };
    };
    const cachesMock = {
      async open(name: string) {
        return getCache(name);
      },
      async keys() {
        return [...store.keys()];
      },
      async delete(name: string) {
        return store.delete(name);
      },
      async has(name: string) {
        return store.has(name);
      },
      async match(request: string | { url: string }) {
        for (const name of store.keys()) {
          const match = await getCache(name).match(request);
          if (match) return match;
        }
        return undefined;
      },
    };

    const legacyLayoutUrl = `${origin}/layout/pages/7.json?v=af88d379b63f`;
    const legacyFontUrl = `${origin}/fonts/pages/p7.woff2?v=1`;
    await getCache(QURAN_OFFLINE_CACHE).put(
      legacyLayoutUrl,
      new Response('{"legacy":true}', {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    await getCache(QURAN_OFFLINE_CACHE).put(
      legacyFontUrl,
      new Response("legacy-font", {
        status: 200,
        headers: { "content-type": "font/woff2" },
      }),
    );

    let fetchCalls = 0;
    const listeners = new Map<string, ((event: unknown) => void)[]>();
    const self = {
      location: { origin },
      addEventListener(type: string, handler: (event: unknown) => void) {
        listeners.set(type, [...(listeners.get(type) ?? []), handler]);
      },
      skipWaiting: vi.fn(async () => undefined),
      clients: { claim: vi.fn(async () => undefined) },
    };
    vm.runInNewContext(source, {
      self,
      caches: cachesMock,
      fetch: () => {
        fetchCalls += 1;
        throw new Error("offline");
      },
      URL,
      Response,
      Headers,
      console,
    });

    async function emitFetch(url: string) {
      let response: Promise<Response> | undefined;
      const event = {
        request: {
          method: "GET",
          url,
          headers: new Headers(),
          cache: "default",
        },
        respondWith(promise: Promise<Response>) {
          response = promise;
        },
      };
      for (const handler of listeners.get("fetch") ?? []) handler(event);
      return response ? await response : undefined;
    }

    const layout = await emitFetch(`${assetOrigin}/layout/pages/7.json?v=af88d379b63f`);
    expect(await layout!.text()).toBe('{"legacy":true}');
    expect(layout!.headers.get("content-type")).toBe("application/json");
    expect(layout!.headers.get("access-control-allow-origin")).toBe("*");

    const font = await emitFetch(`${assetOrigin}/fonts/pages/p7.woff2?v=1`);
    expect(await font!.text()).toBe("legacy-font");
    expect(font!.headers.get("content-type")).toBe("font/woff2");
    expect(font!.headers.get("access-control-allow-origin")).toBe("*");
    expect(fetchCalls).toBe(0);
  });
});

describe("offline service worker lifecycle", () => {
  it("removes an old auto-registered worker and its caches for visitors without offline mode", async () => {
    const oldRegistration = createRegistration();
    const { serviceWorker } = installServiceWorkerMock({
      existing: [oldRegistration],
    });
    vi.stubGlobal(
      "caches",
      createFakeCacheStorage({
        "muslim-local-shell": ["/offline.html"],
        "muslim-local-routes": ["/en"],
        "muslim-search-index-v1": ["/data/search-quran/quran-index.json"],
      }),
    );

    await syncOfflineServiceWorkerOnVisit();

    expect(oldRegistration.unregister).toHaveBeenCalledTimes(1);
    expect(serviceWorker.register).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(STORAGE_KEYS.offlineModeEnabled)).toBeNull();
    expect(await caches.keys()).toEqual([]);
  });

  describe("preserves downloads from before this change with no opt-in flag", () => {
    it("keeps downloaded Quran pages and primes only reader routes", async () => {
      vi.stubGlobal(
        "caches",
        createFakeCacheStorage({
          [QURAN_OFFLINE_CACHE]: ["/layout/pages/1.json"],
          "muslim-local-routes": ["/en"],
        }),
      );
      const { serviceWorker, active } = installServiceWorkerMock();

      await syncOfflineServiceWorkerOnVisit();

      expect(serviceWorker.register).toHaveBeenCalledTimes(1);
      expect(window.localStorage.getItem(STORAGE_KEYS.offlineModeEnabled)).toBe("1");
      expect(await caches.keys()).toContain(QURAN_OFFLINE_CACHE);
      // Page-side cleanup is skipped; the new worker's activate step removes
      // legacy worker caches while keeping downloaded-content caches.
      expect(await caches.keys()).toContain("muslim-local-routes");
      const message = lastPrimeMessage(active)!;
      expect(message.type).toBe("PRIME_OFFLINE_APP");
      expect(message.includeRecitationAssets).toBe(false);
      expectCoreRoutes(message.routes);
      expect(message.routes).toContain("/ar/read-quran/surah/1");
      expect(message.routes).toContain("/ar/read-quran/juz/30");
    });

    it("keeps read-mode audio and primes only its reader route", async () => {
      writeString(
        STORAGE_KEYS.offlineAudioManifest,
        JSON.stringify([
          {
            id: "ayah:ar.alafasy:2",
            mode: "ayah",
            surah: 2,
            sourceId: "ar.alafasy",
            urls: ["https://example.test/audio.mp3"],
          },
        ]),
      );
      vi.stubGlobal(
        "caches",
        createFakeCacheStorage({
          [AUDIO_OFFLINE_CACHE]: ["https://example.test/audio.mp3"],
        }),
      );
      const { active } = installServiceWorkerMock();

      await syncOfflineServiceWorkerOnVisit();

      expect(await caches.keys()).toContain(AUDIO_OFFLINE_CACHE);
      expect(window.localStorage.getItem(STORAGE_KEYS.offlineModeEnabled)).toBe("1");
      const message = lastPrimeMessage(active)!;
      expect(message.includeRecitationAssets).toBe(false);
      expectCoreRoutes(message.routes);
      expect(message.routes).toContain("/ar/read-quran/surah/2");
    });

    it("keeps listen-mode audio and primes only its listening routes", async () => {
      writeString(
        STORAGE_KEYS.offlineAudioManifest,
        JSON.stringify([
          {
            id: "surah:mp3quran.123.123:3",
            mode: "surah",
            surah: 3,
            sourceId: "mp3quran.123.123",
            urls: ["https://example.test/surah.mp3"],
          },
        ]),
      );
      vi.stubGlobal(
        "caches",
        createFakeCacheStorage({
          [AUDIO_OFFLINE_CACHE]: ["https://example.test/surah.mp3"],
        }),
      );
      const { active } = installServiceWorkerMock();

      await syncOfflineServiceWorkerOnVisit();

      expect(await caches.keys()).toContain(AUDIO_OFFLINE_CACHE);
      const message = lastPrimeMessage(active)!;
      expect(message.includeRecitationAssets).toBe(false);
      expectCoreRoutes(message.routes);
      expect(message.routes).toContain("/ar/listen-quran/reciter/mp3quran.123.123");
      expect(message.routes).toContain("/ar/listen-quran/reciter/mp3quran.123.123/3");
      expect(
        message.routes.some((route) => route.startsWith("/ar/read-quran/surah/")),
      ).toBe(false);
    });

    it("keeps recitation data and requests recitation runtime assets", async () => {
      vi.stubGlobal(
        "caches",
        createFakeCacheStorage({
          [RECITATION_OFFLINE_CACHE]: ["/layout/pages/1.json"],
        }),
      );
      const { active } = installServiceWorkerMock();

      await syncOfflineServiceWorkerOnVisit();

      expect(await caches.keys()).toContain(RECITATION_OFFLINE_CACHE);
      const message = lastPrimeMessage(active)!;
      expect(message.includeRecitationAssets).toBe(true);
      expectCoreRoutes(message.routes);
      expect(message.routes).toContain("/ar/recitation");
    });
  });

  describe("explicit opt-in targets", () => {
    it("primes the full reader without recitation assets for Quran downloads", async () => {
      vi.stubGlobal("caches", createFakeCacheStorage());
      const { active, serviceWorker } = installServiceWorkerMock();

      await enableOfflineMode({ feature: "quran" });

      expect(serviceWorker.register).toHaveBeenCalledTimes(1);
      const message = lastPrimeMessage(active)!;
      expect(message.includeRecitationAssets).toBe(false);
      expectCoreRoutes(message.routes);
      expect(message.routes).toContain("/ar/read-quran/surah/1");
      expect(message.routes).toContain("/ar/read-quran/juz/30");
      expect(
        message.routes.filter((route) => route.startsWith("/ar/read-quran/")),
      ).toHaveLength(144);
    });

    it("primes the core set plus only the surah for read-mode audio downloads", async () => {
      vi.stubGlobal("caches", createFakeCacheStorage());
      const { active } = installServiceWorkerMock();

      await enableOfflineMode({ feature: "read-audio", surahNumber: 5 });

      const message = lastPrimeMessage(active)!;
      expect(message.includeRecitationAssets).toBe(false);
      expectCoreRoutes(message.routes);
      expect(message.routes).toContain("/ar/read-quran/surah/5");
      expect(message.routes).not.toContain("/ar/read-quran/surah/6");
    });

    it("primes the core set plus only the reciter/surah listening route for listen-mode audio", async () => {
      vi.stubGlobal("caches", createFakeCacheStorage());
      const { active } = installServiceWorkerMock();

      await enableOfflineMode({
        feature: "listen-audio",
        editionId: "mp3quran.123.123",
        surahNumber: 7,
      });

      const message = lastPrimeMessage(active)!;
      expect(message.includeRecitationAssets).toBe(false);
      expectCoreRoutes(message.routes);
      expect(message.routes).toContain("/ar/listen-quran/reciter/mp3quran.123.123");
      expect(message.routes).toContain("/ar/listen-quran/reciter/mp3quran.123.123/7");
    });

    it("requests recitation assets only for recitation downloads", async () => {
      vi.stubGlobal("caches", createFakeCacheStorage());
      const { active } = installServiceWorkerMock();

      await enableOfflineMode({ feature: "recitation" });

      const message = lastPrimeMessage(active)!;
      expect(message.includeRecitationAssets).toBe(true);
      expectCoreRoutes(message.routes);
      expect(message.routes).toContain("/ar/recitation");
    });
  });

  it("disables offline mode, unregisters the worker, and clears managed caches", async () => {
    const audioCache = createFakeCacheStorage({
      [AUDIO_OFFLINE_CACHE]: ["https://example.test/001001.mp3"],
      "muslim-v2-shell": ["/offline.html"],
    });
    vi.stubGlobal("caches", audioCache);
    const registration = createRegistration();
    installServiceWorkerMock({ existing: [registration] });
    window.localStorage.setItem(STORAGE_KEYS.offlineModeEnabled, "1");

    await disableOfflineMode();

    expect(registration.unregister).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem(STORAGE_KEYS.offlineModeEnabled)).toBe("0");
    expect(await caches.keys()).toEqual([]);
  });

  it("keeps the worker while another download type still exists", async () => {
    vi.stubGlobal(
      "caches",
      createFakeCacheStorage({
        [QURAN_OFFLINE_CACHE]: ["/layout/pages/1.json"],
        [AUDIO_OFFLINE_CACHE]: [],
      }),
    );
    const registration = createRegistration();
    const { serviceWorker } = installServiceWorkerMock({
      existing: [registration],
    });
    window.localStorage.setItem(STORAGE_KEYS.offlineModeEnabled, "1");

    await reconcileOfflineModeAfterRemoval();

    expect(registration.unregister).not.toHaveBeenCalled();
    expect(serviceWorker.register).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(STORAGE_KEYS.offlineModeEnabled)).toBe("1");
    expect(await caches.keys()).toContain(QURAN_OFFLINE_CACHE);
  });

  it("removes the worker only after the last offline download is deleted", async () => {
    const cacheStorage = createFakeCacheStorage({
      [AUDIO_OFFLINE_CACHE]: [],
      "muslim-v2-shell": ["/offline.html"],
    });
    vi.stubGlobal("caches", cacheStorage);
    const registration = createRegistration();
    const { serviceWorker } = installServiceWorkerMock({
      existing: [registration],
    });
    window.localStorage.setItem(STORAGE_KEYS.offlineModeEnabled, "1");

    await reconcileOfflineModeAfterRemoval();

    expect(registration.unregister).toHaveBeenCalledTimes(1);
    expect(serviceWorker.register).not.toHaveBeenCalled();
    expect(await caches.keys()).toEqual([]);
    expect(await hasOfflineData()).toBe(false);
  });
});

describe("installed app offline core", () => {
  function stubStandaloneMode(matches: boolean) {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: matches && query.includes("display-mode: standalone"),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })) as typeof window.matchMedia;
    return () => {
      window.matchMedia = original;
    };
  }

  it("registers and primes the current-language core set on standalone launch", async () => {
    const restoreMatchMedia = stubStandaloneMode(true);
    try {
      vi.stubGlobal("caches", createFakeCacheStorage());
      const { serviceWorker, active } = installServiceWorkerMock();

      await syncOfflineServiceWorkerOnVisit();

      expect(serviceWorker.register).toHaveBeenCalledTimes(1);
      expect(window.localStorage.getItem(STORAGE_KEYS.offlineInstalledApp)).toBe("1");
      const message = lastPrimeMessage(active)!;
      expect(new Set(message.routes)).toEqual(new Set(CORE_ROUTES_AR));
      expect(message.includeRecitationAssets).toBe(false);
    } finally {
      restoreMatchMedia();
    }
  });

  it("registers and primes the core set from the appinstalled event", async () => {
    vi.stubGlobal("caches", createFakeCacheStorage());
    const { serviceWorker, active } = installServiceWorkerMock();

    await registerInstalledAppOffline();

    expect(serviceWorker.register).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem(STORAGE_KEYS.offlineInstalledApp)).toBe("1");
    const message = lastPrimeMessage(active)!;
    expect(new Set(message.routes)).toEqual(new Set(CORE_ROUTES_AR));
  });

  it("detects first launch in iOS standalone mode", async () => {
    const nav = navigator as Navigator & { standalone?: boolean };
    Object.defineProperty(nav, "standalone", {
      configurable: true,
      value: true,
    });
    try {
      vi.stubGlobal("caches", createFakeCacheStorage());
      const { serviceWorker, active } = installServiceWorkerMock();

      await syncOfflineServiceWorkerOnVisit();

      expect(serviceWorker.register).toHaveBeenCalledTimes(1);
      const message = lastPrimeMessage(active)!;
      expect(new Set(message.routes)).toEqual(new Set(CORE_ROUTES_AR));
    } finally {
      Reflect.deleteProperty(nav, "standalone");
    }
  });

  it("keeps the installed app worker and cache when a download is removed", async () => {
    window.localStorage.setItem(STORAGE_KEYS.offlineInstalledApp, "1");
    vi.stubGlobal(
      "caches",
      createFakeCacheStorage({ "muslim-v2-shell": ["/offline.html"] }),
    );
    const registration = createRegistration();
    const { serviceWorker, active } = installServiceWorkerMock({
      existing: [registration],
    });

    await reconcileOfflineModeAfterRemoval();

    expect(registration.unregister).not.toHaveBeenCalled();
    expect(serviceWorker.register).toHaveBeenCalledTimes(1);
    expect(await caches.keys()).toContain("muslim-v2-shell");
    const message = lastPrimeMessage(active)!;
    expect(new Set(message.routes)).toEqual(new Set(CORE_ROUTES_AR));
  });
});
