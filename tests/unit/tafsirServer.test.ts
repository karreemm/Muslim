// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";

import quranIndex from "@/data/searchQuran/quran-index.json";
import { getTafsirFirstPage } from "@/lib/services/readQuran/tafsirServer";

interface QuranIndexEntry {
  key: string;
  uthmani: string;
  surah: number;
  ayah: number;
}

const entries = quranIndex as QuranIndexEntry[];

function tafsirResponse(bookId: number, surah: number, ayah: number) {
  return {
    tafseer_id: bookId,
    tafseer_name: "Test Tafsir",
    ayah_url: `/quran/${surah}/${ayah}/`,
    ayah_number: ayah,
    text: `  Tafsir source text for ${bookId}:${surah}:${ayah}  `,
  };
}

function expectedTafsir(bookId: number, surah: number, ayah: number) {
  const { ayah_url: _ayahUrl, ...expected } = tafsirResponse(bookId, surah, ayah);
  return expected;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("getTafsirFirstPage", () => {
  it("loads only the short surah's ayahs and keeps verse and tafsir text verbatim", async () => {
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
      const [, , bookId, surah, ayah] = new URL(url).pathname.split("/");
      return new Response(
        JSON.stringify(tafsirResponse(Number(bookId), Number(surah), Number(ayah))),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await getTafsirFirstPage(1, 1);

    expect(fetchMock).toHaveBeenCalledTimes(7);
    expect(result.ayahNumbers).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(
      fetchMock.mock.calls.every(([, init]) => {
        const options = init as RequestInit | undefined;
        return options?.cache === "no-store" && options.signal instanceof AbortSignal;
      }),
    ).toBe(true);

    const source = entries
      .filter((entry) => entry.surah === 1)
      .sort((a, b) => a.ayah - b.ayah);
    expect(source).toHaveLength(7);
    expect(
      result.verses.map((verse) => ({
        key: verse.verse_key,
        text: verse.words
          .filter((word) => word.char_type_name !== "end")
          .map((word) => word.text_uthmani)
          .join(" "),
      })),
    ).toEqual(source.map((entry) => ({ key: entry.key, text: entry.uthmani })));

    for (const ayah of result.ayahNumbers) {
      expect(result.tafsir[ayah]).toEqual(expectedTafsir(1, 1, ayah));
      expect(result.tafsir[ayah]).not.toHaveProperty("ayah_url");
    }
  });

  it("loads only the first ten ayahs of a long surah", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      const [, , bookId, surah, ayah] = new URL(url).pathname.split("/");
      return new Response(
        JSON.stringify(tafsirResponse(Number(bookId), Number(surah), Number(ayah))),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await getTafsirFirstPage(3, 2);

    expect(fetchMock).toHaveBeenCalledTimes(10);
    expect(result.ayahNumbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(Object.keys(result.tafsir)).toHaveLength(10);

    const source = entries
      .filter((entry) => entry.surah === 2 && entry.ayah >= 1 && entry.ayah <= 10)
      .sort((a, b) => a.ayah - b.ayah);
    expect(source).toHaveLength(10);
    expect(result.verses.map((verse) => verse.words[0].text_uthmani)).toEqual(
      source.map((entry) => entry.uthmani),
    );
    for (const ayah of result.ayahNumbers) {
      expect(result.tafsir[ayah].text).toBe(tafsirResponse(3, 2, ayah).text);
    }
  });

  it("rejects when any ayah's tafsir source fails instead of returning an empty page", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      const ayah = Number(new URL(url).pathname.split("/").at(-1));
      if (ayah === 4) {
        return new Response("upstream error", { status: 503 });
      }
      return new Response(JSON.stringify(tafsirResponse(1, 2, ayah)), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getTafsirFirstPage(1, 2)).rejects.toThrow(/HTTP 503/);
  });

  it("keeps an ayah with empty tafsir text instead of failing the page", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      const [, , bookId, surah, ayah] = new URL(url).pathname.split("/");
      const data = tafsirResponse(Number(bookId), Number(surah), Number(ayah));
      if (Number(ayah) === 4) data.text = "";
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await getTafsirFirstPage(3, 1);

    expect(result.tafsir[4]).toEqual({
      ...expectedTafsir(3, 1, 4),
      text: "",
    });
  });

  it("rejects malformed tafsir payloads", async () => {
    for (const body of [
      null,
      {},
      { text: 123 },
      { text: null },
      [],
      "not-json",
      { text: "ok", tafseer_id: "bad" },
    ]) {
      const fetchMock = vi.fn(async () => {
        if (body === "not-json") {
          return new Response("not-json", {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        return new Response(JSON.stringify(body), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      });
      vi.stubGlobal("fetch", fetchMock);

      await expect(getTafsirFirstPage(1, 1)).rejects.toThrow();
    }
  });
});
