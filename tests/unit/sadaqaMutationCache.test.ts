// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const revalidateTagMock = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({
  unstable_cache:
    (loader: (...args: unknown[]) => Promise<unknown>) =>
    (...args: unknown[]) =>
      loader(...args),
  revalidateTag: revalidateTagMock,
}));

import {
  createSadaqaRecord,
  deleteSadaqaRecordBySlug,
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

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "https://supabase.example");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "unit-service-role-key");
  vi.stubEnv("SUPABASE_SADAQA_TABLE", "sadaqa_garya_records");
  revalidateTagMock.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Sadaqa mutation cache invalidation", () => {
  it("invalidates the sadaqa cache tag after create, update and delete", async () => {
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

    await createSadaqaRecord({
      nameEn: "Name",
      nameAr: "اسم",
      messageEn: "",
      messageAr: "",
    });
    expect(revalidateTagMock).toHaveBeenCalledWith("sadaqa-garya", {
      expire: 0,
    });

    revalidateTagMock.mockClear();
    await updateSadaqaRecord("slug-a", "delete-token", {
      nameEn: "Updated",
      nameAr: "محدث",
      messageEn: "",
      messageAr: "",
    });
    expect(revalidateTagMock).toHaveBeenCalledWith("sadaqa-garya", {
      expire: 0,
    });

    revalidateTagMock.mockClear();
    await expect(deleteSadaqaRecordBySlug("slug-a", "delete-token")).resolves.toBe(
      "deleted",
    );
    expect(revalidateTagMock).toHaveBeenCalledWith("sadaqa-garya", {
      expire: 0,
    });
  });
});
