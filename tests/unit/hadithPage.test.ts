// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

const { fetchUpstreamHadithMock } = vi.hoisted(() => ({
  fetchUpstreamHadithMock: vi.fn(),
}));

vi.mock("@/lib/hadith/serverApi", () => ({
  fetchUpstreamHadith: fetchUpstreamHadithMock,
  HadithUpstreamError: class HadithUpstreamError extends Error {
    readonly status: number;
    readonly body: unknown;
    readonly retryAfterSec?: number;

    constructor(status: number, body: unknown, retryAfterSec?: number) {
      super(`Hadith upstream request failed with status ${status}`);
      this.name = "HadithUpstreamError";
      this.status = status;
      this.body = body;
      this.retryAfterSec = retryAfterSec;
    }
  },
}));

import Page from "@/app/[locale]/(pages)/read-hadith/book/[slug]/chapter/[chapterNumber]/page";
import { HadithUpstreamError } from "@/lib/hadith/serverApi";

function chapterParams(chapterNumber = "1") {
  return {
    params: Promise.resolve({
      locale: "en",
      slug: "sahih-muslim",
      chapterNumber,
    }),
  };
}

beforeEach(() => {
  fetchUpstreamHadithMock.mockReset();
});

describe("hadith chapter page", () => {
  it("propagates an upstream failure so ISR does not cache an empty page", async () => {
    fetchUpstreamHadithMock.mockRejectedValueOnce(new Error("Hadith source unavailable"));

    await expect(Page(chapterParams())).rejects.toThrow("Hadith source unavailable");
  });

  it("propagates an upstream 429 as a temporary error, not a 404 or empty page", async () => {
    fetchUpstreamHadithMock.mockRejectedValueOnce(
      new HadithUpstreamError(429, { error: "Too many requests" }, 30),
    );

    const error = await Page(chapterParams()).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(HadithUpstreamError);
    expect((error as HadithUpstreamError).status).toBe(429);
    expect((error as HadithUpstreamError).retryAfterSec).toBe(30);
    // Next's notFound() throws an error with a NEXT_HTTP_ERROR_FALLBACK digest.
    expect((error as { digest?: string }).digest).toBeUndefined();
    expect((error as Error).message).not.toContain("NEXT_NOT_FOUND");
  });
});
