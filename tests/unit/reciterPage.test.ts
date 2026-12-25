// @vitest-environment node

import { describe, expect, it } from "vitest";

import catalog from "@/public/data/listenQuran/mp3quran-catalog.json";
import { surahNames } from "@/constants/quranData";
import {
  availableSurahs,
  editionReciterName,
  type Mp3QuranEdition,
} from "@/lib/services/listenQuran/mp3quran";
import {
  resolveReciterEdition,
  toReciterEditionView,
} from "@/lib/services/listenQuran/reciterEdition";

const editions = catalog.editions as unknown as Mp3QuranEdition[];

describe("reciter landing server data", () => {
  it.each([
    ["a short edition", "mp3quran.307.319"],
    [
      "a full 114-surah edition",
      editions.find((edition) => edition.surahList.length === 114)!.id,
    ],
  ])("passes only the selected edition's fields for %s", (_label, id) => {
    const source = editions.find((edition) => edition.id === id)!;
    const resolved = resolveReciterEdition(id);
    expect(resolved.edition).toBe(source);

    const view = toReciterEditionView(resolved.edition!);
    expect(Object.keys(view).sort()).toEqual(
      [
        "id",
        "nameAr",
        "nameEn",
        "reciterId",
        "rewayaAr",
        "rewayaEn",
        "styleAr",
        "styleEn",
        "surahList",
        "surahTotal",
      ].sort(),
    );
    expect(view.id).toBe(source.id);
    expect(view.nameAr).toBe(source.nameAr);
    expect(view.nameEn).toBe(source.nameEn);
    expect(view.rewayaAr).toBe(source.rewayaAr);
    expect(view.rewayaEn).toBe(source.rewayaEn);
    expect(view.styleAr).toBe(source.styleAr);
    expect(view.styleEn).toBe(source.styleEn);
    expect(view.surahTotal).toBe(source.surahTotal);
    expect(view.surahList).toEqual(source.surahList);

    // Must be a plain serializable payload for the static page boundary.
    expect(JSON.parse(JSON.stringify(view))).toEqual(view);
    expect("server" in view).toBe(false);
    expect("durationOverrides" in view).toBe(false);
  });

  it("derives display name and surah list from the selected edition", () => {
    const source = editions.find((edition) => edition.surahList.length === 114)!;
    const resolved = resolveReciterEdition(source.id).edition!;
    expect(editionReciterName(resolved, "ar").length).toBeGreaterThan(0);
    expect(editionReciterName(resolved, "en").length).toBeGreaterThan(0);
    expect(availableSurahs(resolved)).toEqual(
      [...source.surahList].sort((a, b) => a - b),
    );
    expect(availableSurahs(resolved)).toHaveLength(114);
    expect(surahNames).toHaveLength(114);
  });

  it("maps legacy reciter ids to the canonical edition", () => {
    const resolved = resolveReciterEdition("ar.alafasy");
    expect(resolved.editionId).toBe("mp3quran.123.123");
    expect(resolved.edition?.id).toBe("mp3quran.123.123");
  });
});
