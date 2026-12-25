// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getSadaqaList } from "@/app/api/sadaqa-garya/route";
import { GET as getSadaqaBySlug } from "@/app/api/sadaqa-garya/[slug]/route";
import {
  buildDeleteTokenCookieValue,
  deleteTokenCookieName,
} from "@/lib/sadaqaGarya/sadaqaDeleteCookie";
import { readSadaqaRecordsBySlugs } from "@/lib/sadaqaGarya/sadaqaGaryaStore";
import { installFakeIncrementalCache } from "./helpers/fakeIncrementalCache";

let uninstall: (() => void) | null = null;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function row(slug: string) {
  return {
    id: `${slug}-id`,
    slug,
    name_en: `Name ${slug}`,
    name_ar: `اسم ${slug}`,
    message_en: "",
    message_ar: "",
    created_at: "2026-01-01T00:00:00.000Z",
    indexable: false,
  };
}

function installFakeCache() {
  const fake = installFakeIncrementalCache();
  uninstall = fake.uninstall;
  return fake;
}

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "https://supabase.example");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "unit-service-role-key");
  vi.stubEnv("SUPABASE_SADAQA_TABLE", "sadaqa_garya_records");
});

afterEach(() => {
  uninstall?.();
  uninstall = null;
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Sadaqa store reads", () => {
  it("isolates cached owner lists between different browser cookies", async () => {
    installFakeCache();
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const filter = new URL(String(input)).searchParams.get("slug") ?? "";
      if (filter.includes("slug-a")) return jsonResponse([row("slug-a")]);
      if (filter.includes("slug-b")) return jsonResponse([row("slug-b")]);
      return jsonResponse([]);
    });
    vi.stubGlobal("fetch", fetchMock);

    const requestWithCookie = (slug: string) =>
      getSadaqaList(
        new Request("http://localhost/api/sadaqa-garya", {
          headers: {
            cookie: `${deleteTokenCookieName()}=${buildDeleteTokenCookieValue({
              [slug]: `token-${slug}`,
            })}`,
          },
        }),
      );

    const responseA = await requestWithCookie("slug-a");
    const responseB = await requestWithCookie("slug-b");
    const payloadA = await responseA.json();
    const payloadB = await responseB.json();

    expect(payloadA.ownedSlugs).toEqual(["slug-a"]);
    expect(payloadA.deceased.map((record: { slug: string }) => record.slug)).toEqual([
      "slug-a",
    ]);
    expect(payloadB.ownedSlugs).toEqual(["slug-b"]);
    expect(payloadB.deceased.map((record: { slug: string }) => record.slug)).toEqual([
      "slug-b",
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("queries only the requested owned slugs and caches the result", async () => {
    const fake = installFakeCache();
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse([row("slug-a"), row("slug-b")]),
    );
    vi.stubGlobal("fetch", fetchMock);

    const first = await readSadaqaRecordsBySlugs(["slug-b", "slug-a", "slug-a"]);
    expect(first.map((record) => record.slug)).toEqual(["slug-a", "slug-b"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const url = new URL(String(fetchMock.mock.calls[0][0]));
    expect(url.origin).toBe("https://supabase.example");
    expect(url.pathname).toBe("/rest/v1/sadaqa_garya_records");
    expect(url.searchParams.get("slug")).toBe("in.(slug-a,slug-b)");
    expect(url.searchParams.get("select")).toBe("*");
    expect(url.searchParams.get("limit")).toBeNull();

    const second = await readSadaqaRecordsBySlugs(["slug-a", "slug-b"]);
    expect(second).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fake.store.size).toBe(1);
    const [stored] = [...fake.store.values()];
    const entry = stored.value as { revalidate?: number };
    expect(entry.revalidate).toBe(60 * 60 * 24);
  });

  it("does not query Supabase when there are no owned slugs", async () => {
    installFakeCache();
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);

    await expect(readSadaqaRecordsBySlugs([])).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not cache a malformed Supabase response", async () => {
    const fake = installFakeCache();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ error: "unexpected" }))
      .mockResolvedValueOnce(jsonResponse([row("slug-a")]));
    vi.stubGlobal("fetch", fetchMock);

    await expect(readSadaqaRecordsBySlugs(["slug-a"])).rejects.toThrow(
      "Invalid Sadaqa response from Supabase",
    );
    expect(fake.store.size).toBe(0);

    await expect(readSadaqaRecordsBySlugs(["slug-a"])).resolves.toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fake.store.size).toBe(1);
  });

  it("lists owned memorials via the scoped query and no-store response", async () => {
    installFakeCache();
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = new URL(String(input));
      if (url.searchParams.get("slug") === "in.(slug-a,slug-b)") {
        return jsonResponse([row("slug-a"), row("slug-b")]);
      }
      return jsonResponse([]);
    });
    vi.stubGlobal("fetch", fetchMock);

    const cookie = `${deleteTokenCookieName()}=${buildDeleteTokenCookieValue({
      "slug-a": "token-a",
      "slug-b": "token-b",
    })}`;
    const request = () =>
      getSadaqaList(
        new Request("http://localhost/api/sadaqa-garya", {
          headers: { cookie },
        }),
      );

    const first = await request();
    expect(first.status).toBe(200);
    expect(first.headers.get("cache-control")).toBe("no-store");
    const payload = await first.json();
    expect(payload.ownedSlugs).toEqual(["slug-a", "slug-b"]);
    expect(payload.deceased.map((record: { slug: string }) => record.slug)).toEqual([
      "slug-a",
      "slug-b",
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const second = await request();
    expect(second.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns empty owned list without reading the database", async () => {
    installFakeCache();
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);

    const response = await getSadaqaList(
      new Request("http://localhost/api/sadaqa-garya"),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ deceased: [], ownedSlugs: [] });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns no-store 404 and 500 errors from the slug route", async () => {
    installFakeCache();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse({ error: "db down" }, 500));
    vi.stubGlobal("fetch", fetchMock);

    const notFound = await getSadaqaBySlug(
      new Request("http://localhost/api/sadaqa-garya/missing"),
      { params: Promise.resolve({ slug: "missing" }) },
    );
    expect(notFound.status).toBe(404);
    expect(notFound.headers.get("cache-control")).toBe("no-store");

    const failed = await getSadaqaBySlug(
      new Request("http://localhost/api/sadaqa-garya/error"),
      { params: Promise.resolve({ slug: "error" }) },
    );
    expect(failed.status).toBe(500);
    expect(failed.headers.get("cache-control")).toBe("no-store");
  });

  it("returns a public short cache window for an existing memorial", async () => {
    const fake = installFakeCache();
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse([row("slug-a")]));
    vi.stubGlobal("fetch", fetchMock);

    const response = await getSadaqaBySlug(
      new Request("http://localhost/api/sadaqa-garya/slug-a"),
      { params: Promise.resolve({ slug: "slug-a" }) },
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe(
      "public, s-maxage=60, stale-while-revalidate=300",
    );
    expect((await response.json()).deceased.slug).toBe("slug-a");

    const cached = await getSadaqaBySlug(
      new Request("http://localhost/api/sadaqa-garya/slug-a"),
      { params: Promise.resolve({ slug: "slug-a" }) },
    );
    expect(cached.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fake.store.size).toBeGreaterThan(0);
  });
});
