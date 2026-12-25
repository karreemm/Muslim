// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

const searchLocalQuranMock = vi.hoisted(() => vi.fn());

vi.mock("@/utils/searchQuran", () => ({
  searchLocalQuran: searchLocalQuranMock,
}));

import { GET } from "@/app/api/search-quran/route";

beforeEach(() => {
  searchLocalQuranMock.mockReset();
});

describe("GET /api/search-quran failure handling", () => {
  it("returns 500 with no-store when local search throws", async () => {
    searchLocalQuranMock.mockImplementation(() => {
      throw new Error("search failed");
    });

    const response = await GET(new Request("http://localhost/api/search-quran?q=test"));
    expect(response.status).toBe(500);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("returns 404 with no-store for an empty result set", async () => {
    searchLocalQuranMock.mockReturnValue({
      count: 0,
      totalPages: 0,
      matches: [],
    });

    const response = await GET(new Request("http://localhost/api/search-quran?q=zzzzzz"));
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
