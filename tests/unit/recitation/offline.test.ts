import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULTS,
  MODEL_REGISTRY,
  REFERENCE,
  verifierKey,
} from "@tilawa/core";

import {
  QURAN_OFFLINE_CACHE,
  RECITATION_OFFLINE_CACHE,
} from "@/lib/offline/constants";
import {
  checkRecitationOfflineReady,
  getRecitationOfflineUrls,
} from "@/lib/recitation/offline";

function fakeCacheStorage(initial: Record<string, string[]>) {
  const store = new Map<string, Set<string>>(
    Object.entries(initial).map(([name, urls]) => [name, new Set(urls)]),
  );
  return {
    async has(name: string) {
      return store.has(name);
    },
    async open(name: string) {
      if (!store.has(name)) store.set(name, new Set());
      const urls = store.get(name)!;
      return {
        async keys() {
          return [...urls].map((url) => ({ url }));
        },
      };
    },
  };
}

function readyUrls() {
  const tier = MODEL_REGISTRY.tiers.find((item) => item.tier === "full")!;
  const verifier = MODEL_REGISTRY.verifier!;
  return {
    model: `https://tilawa.models/${tier.id}@${tier.version}/${tier.manifest.file}`,
    reference: `https://tilawa.models/${REFERENCE.path}`,
    verifier: `https://tilawa.models/${verifierKey(verifier)}`,
    recitation: getRecitationOfflineUrls().map(
      (url) => new URL(url, window.location.origin).href,
    ),
  };
}

beforeEach(() => {
  vi.stubGlobal("navigator", {
    deviceMemory: 8,
    userAgent: "Desktop Test Browser",
    userAgentData: { mobile: false },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("recitation offline readiness", () => {
  it("requires the V5 pronunciation verifier alongside the tier and reference", async () => {
    const urls = readyUrls();
    vi.stubGlobal(
      "caches",
      fakeCacheStorage({
        [DEFAULTS.cacheName]: [urls.model, urls.reference, urls.verifier],
        [RECITATION_OFFLINE_CACHE]: urls.recitation,
        [QURAN_OFFLINE_CACHE]: [],
      }),
    );

    await expect(checkRecitationOfflineReady()).resolves.toBe(true);
  });

  it("is not ready when the verifier is missing", async () => {
    const urls = readyUrls();
    vi.stubGlobal(
      "caches",
      fakeCacheStorage({
        [DEFAULTS.cacheName]: [urls.model, urls.reference],
        [RECITATION_OFFLINE_CACHE]: urls.recitation,
        [QURAN_OFFLINE_CACHE]: [],
      }),
    );

    await expect(checkRecitationOfflineReady()).resolves.toBe(false);
  });
});
