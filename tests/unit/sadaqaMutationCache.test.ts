// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cacheState = vi.hoisted(() => {
  const store = new Map<string, { value: unknown; tags: string[]; revalidate: number }>();
  const revalidateTag = vi.fn();
  return { store, revalidateTag };
});

const revalidateTagMock = cacheState.revalidateTag;

vi.mock("next/cache", () => ({
  unstable_cache:
    (
      loader: (...args: unknown[]) => Promise<unknown>,
      keyParts: string[],
      options?: { revalidate?: number; tags?: string[] },
    ) =>
    async (...args: unknown[]) => {
      const key = JSON.stringify([keyParts, args]);
      const cached = cacheState.store.get(key);
      if (cached) return cached.value;

      const value = await loader(...args);
      cacheState.store.set(key, {
        value,
        revalidate: options?.revalidate ?? 0,
        tags: options?.tags ?? [],
      });
      return value;
    },
  revalidateTag: cacheState.revalidateTag,
}));

import {
  createSadaqaRecord,
  deleteSadaqaRecordBySlug,
  readSadaqaRecordsBySlugs,
  updateSadaqaRecord,
} from "@/lib/sadaqaGarya/sadaqaGaryaStore";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const existingRow = {
  id: "slug-a-id",
  slug: "slug-a",
  name_en: "Name",
  name_ar: "اسم",
  message_en: "",
  message_ar: "",
  created_at: "2026-01-01T00:00:00.000Z",
  delete_token_hash: null,
  indexable: false,
};

function stubSadaqaFetch() {
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";

    if (method === "GET" && url.searchParams.get("slug")?.startsWith("eq.")) {
      if (url.searchParams.get("slug") === "eq.slug-a") {
        return jsonResponse([existingRow]);
      }
      return jsonResponse([]);
    }
    if (method === "GET") return jsonResponse([existingRow]);
    if (method === "POST") return jsonResponse([existingRow]);
    if (method === "PATCH") return jsonResponse([existingRow]);
    if (method === "DELETE") return jsonResponse([{ id: "slug-a-id" }]);
    return jsonResponse([], 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "https://supabase.example");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "unit-service-role-key");
  vi.stubEnv("SUPABASE_SADAQA_TABLE", "sadaqa_garya_records");
  cacheState.store.clear();
  revalidateTagMock.mockReset();
  revalidateTagMock.mockImplementation((tag: string) => {
    for (const [key, entry] of cacheState.store) {
      if (entry.tags.includes(tag)) cacheState.store.delete(key);
    }
  });
});

afterEach(() => {
  cacheState.store.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Sadaqa read cache", () => {
  it("caches reads for one day under the sadaqa-garya tag", async () => {
    const fetchMock = stubSadaqaFetch();

    await readSadaqaRecordsBySlugs(["slug-a"]);
    await readSadaqaRecordsBySlugs(["slug-a"]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(cacheState.store.size).toBe(1);
    const [entry] = [...cacheState.store.values()];
    expect(entry.revalidate).toBe(60 * 60 * 24);
    expect(entry.tags).toContain("sadaqa-garya");
  });

  it("clears cached reads when a memorial is created", async () => {
    const fetchMock = stubSadaqaFetch();
    await readSadaqaRecordsBySlugs(["slug-a"]);
    expect(cacheState.store.size).toBe(1);

    await createSadaqaRecord({
      nameEn: "Name",
      nameAr: "اسم",
      messageEn: "",
      messageAr: "",
    });

    expect(revalidateTagMock).toHaveBeenCalledWith("sadaqa-garya", {
      expire: 0,
    });
    expect(cacheState.store.size).toBe(0);

    const callsBeforeRead = fetchMock.mock.calls.length;
    await readSadaqaRecordsBySlugs(["slug-a"]);
    expect(fetchMock).toHaveBeenCalledTimes(callsBeforeRead + 1);
  });

  it("clears cached reads when a memorial is updated", async () => {
    const fetchMock = stubSadaqaFetch();
    await readSadaqaRecordsBySlugs(["slug-a"]);
    expect(cacheState.store.size).toBe(1);

    await updateSadaqaRecord("slug-a", "delete-token", {
      nameEn: "Updated",
      nameAr: "محدث",
      messageEn: "",
      messageAr: "",
    });

    expect(revalidateTagMock).toHaveBeenCalledWith("sadaqa-garya", {
      expire: 0,
    });
    expect(cacheState.store.size).toBe(0);

    const callsBeforeRead = fetchMock.mock.calls.length;
    await readSadaqaRecordsBySlugs(["slug-a"]);
    expect(fetchMock).toHaveBeenCalledTimes(callsBeforeRead + 1);
  });

  it("clears cached reads when a memorial is deleted", async () => {
    const fetchMock = stubSadaqaFetch();
    await readSadaqaRecordsBySlugs(["slug-a"]);
    expect(cacheState.store.size).toBe(1);

    await expect(deleteSadaqaRecordBySlug("slug-a", "delete-token")).resolves.toBe(
      "deleted",
    );

    expect(revalidateTagMock).toHaveBeenCalledWith("sadaqa-garya", {
      expire: 0,
    });
    expect(cacheState.store.size).toBe(0);

    const callsBeforeRead = fetchMock.mock.calls.length;
    await readSadaqaRecordsBySlugs(["slug-a"]);
    expect(fetchMock).toHaveBeenCalledTimes(callsBeforeRead + 1);
  });
});
