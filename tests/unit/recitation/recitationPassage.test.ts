// @vitest-environment node

import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getRecitationPassage } from "@/lib/recitation/data/recitationPassage";
import { clearRecitationPassageCache } from "@/lib/recitation/data/recitationPassage";
import { clearQuranLayoutCache } from "@/lib/quranLayout/client";

const layoutDir = path.join(process.cwd(), "public/layout");
const index = JSON.parse(
  fs.readFileSync(path.join(layoutDir, "index.json"), "utf8"),
) as {
  verseToPages: Record<string, number[]>;
};

function layoutFetch(input: string | URL | Request) {
  const raw = typeof input === "string" ? input : input.toString();
  const pathname = raw.split("?")[0];
  const relative = pathname.replace(/^\/layout\//, "");
  const file = path.join(layoutDir, relative);

  if (!fs.existsSync(file)) {
    return new Response("not found", { status: 404 });
  }

  return new Response(fs.readFileSync(file, "utf8"), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

beforeEach(() => {
  clearQuranLayoutCache();
  clearRecitationPassageCache();
  vi.stubGlobal("fetch", vi.fn(layoutFetch));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("recitation passage", () => {
  it("loads only the pages containing a range", async () => {
    const passage = await getRecitationPassage(2, 255, 257);
    const expectedPages = [
      ...new Set(
        [255, 256, 257].flatMap(
          (ayah) => index.verseToPages[`2:${ayah}`] ?? [],
        ),
      ),
    ].sort((a, b) => a - b);

    expect(passage.pageNumbers).toEqual(expectedPages);
    expect(passage.expectedAyahs).toHaveLength(3);
    expect(passage.expectedAyahs[0].words.length).toBeGreaterThan(0);
    expect(passage.inScopeWordIds.size).toBeGreaterThan(0);
  });

  it("keeps 37:130 as four engine words over one page", async () => {
    const passage = await getRecitationPassage(37, 130, 130);

    expect(passage.pageNumbers).toEqual([451]);
    expect(passage.expectedAyahs).toHaveLength(1);
    expect(passage.expectedAyahs[0].words).toHaveLength(4);
    expect(passage.expectedAyahs[0].words.map((word) => word.key)).toEqual([
      "37:130:1",
      "37:130:2",
      "37:130:3",
      "37:130:4",
    ]);
    expect(passage.inScopeWordIds.size).toBe(4);
  });

  it("rejects invalid ranges without fetching", async () => {
    await expect(getRecitationPassage(2, 10, 9)).rejects.toThrow(
      "Invalid ayah range",
    );
    await expect(getRecitationPassage(0, 1, 1)).rejects.toThrow(
      "Invalid surah",
    );
    expect(fetch).not.toHaveBeenCalled();
  });
});
