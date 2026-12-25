// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";

import { createCachedQuery, invalidateCacheTag } from "@/lib/cache/cachedQuery";
import { installFakeIncrementalCache } from "./helpers/fakeIncrementalCache";

let uninstall: (() => void) | null = null;

afterEach(() => {
  uninstall?.();
  uninstall = null;
  vi.restoreAllMocks();
});

describe("createCachedQuery", () => {
  it("caches a resolved loader result", async () => {
    const fake = installFakeIncrementalCache();
    uninstall = fake.uninstall;
    const loader = vi.fn(async (id: number) => ({ id, text: "cached" }));
    const cached = createCachedQuery(loader, {
      keyParts: ["unit-success"],
      revalidate: 60,
      tags: ["unit-tag"],
    });

    await expect(cached(7)).resolves.toEqual({ id: 7, text: "cached" });
    await expect(cached(7)).resolves.toEqual({ id: 7, text: "cached" });
    expect(loader).toHaveBeenCalledTimes(1);
    expect(fake.store.size).toBe(1);

    const [stored] = [...fake.store.values()];
    const entry = stored.value as { tags?: string[]; revalidate?: number };
    expect(entry.revalidate).toBe(60);
  });

  it("does not cache a thrown loader error", async () => {
    const fake = installFakeIncrementalCache();
    uninstall = fake.uninstall;
    const loader = vi
      .fn<() => Promise<{ ok: boolean }>>()
      .mockRejectedValueOnce(new Error("upstream failed"))
      .mockResolvedValueOnce({ ok: true });
    const cached = createCachedQuery(loader, {
      keyParts: ["unit-error"],
      revalidate: 60,
    });

    await expect(cached()).rejects.toThrow("upstream failed");
    expect(fake.store.size).toBe(0);

    await expect(cached()).resolves.toEqual({ ok: true });
    await expect(cached()).resolves.toEqual({ ok: true });
    expect(loader).toHaveBeenCalledTimes(2);
    expect(fake.store.size).toBe(1);
  });

  it("falls back to the direct loader outside a Next cache context", async () => {
    uninstall?.();
    uninstall = null;
    const loader = vi.fn(async (value: string) => value.toUpperCase());
    const cached = createCachedQuery(loader, {
      keyParts: ["unit-fallback"],
      revalidate: 60,
    });

    await expect(cached("a")).resolves.toBe("A");
    await expect(cached("a")).resolves.toBe("A");
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("allows tag invalidation to be a no-op outside a Next request", () => {
    expect(() => invalidateCacheTag("unit-tag")).not.toThrow();
  });
});
