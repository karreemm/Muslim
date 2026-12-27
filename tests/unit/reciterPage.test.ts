// @vitest-environment node

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import catalog from "@/public/data/listenQuran/mp3quran-catalog.json";
import { surahNames } from "@/constants/quranData";
import {
  availableSurahs,
  editionReciterName,
  pickReciterEdition,
  type Mp3QuranEdition,
  type ReciterEditionChoice,
} from "@/lib/services/listenQuran/mp3quran";
import {
  getOtherReciterEditionChoices,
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
        "rewayaId",
        "rewayaAr",
        "rewayaEn",
        "styleKey",
        "styleAr",
        "styleEn",
        "surahList",
        "surahTotal",
      ].sort(),
    );
    expect(view.id).toBe(source.id);
    expect(view.nameAr).toBe(source.nameAr);
    expect(view.nameEn).toBe(source.nameEn);
    expect(view.rewayaId).toBe(source.rewayaId);
    expect(view.rewayaAr).toBe(source.rewayaAr);
    expect(view.rewayaEn).toBe(source.rewayaEn);
    expect(view.styleKey).toBe(source.styleKey);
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

  it("passes only compact sibling edition options, excluding the current one", () => {
    const current = resolveReciterEdition("mp3quran.39.39").edition!;
    const others = getOtherReciterEditionChoices(current);
    expect(others.length).toBeGreaterThan(1);
    expect(others.some((item) => item.id === current.id)).toBe(false);
    for (const item of others) {
      expect(Object.keys(item).sort()).toEqual(
        [
          "id",
          "rewayaId",
          "rewayaAr",
          "rewayaEn",
          "styleKey",
          "styleAr",
          "styleEn",
        ].sort(),
      );
      const source = editions.find((edition) => edition.id === item.id)!;
      expect(item.rewayaId).toBe(source.rewayaId);
      expect(item.rewayaAr).toBe(source.rewayaAr);
      expect(item.rewayaEn).toBe(source.rewayaEn);
      expect(item.styleKey).toBe(source.styleKey);
      expect(item.styleAr).toBe(source.styleAr);
      expect(item.styleEn).toBe(source.styleEn);
      expect(source.reciterId).toBe(current.reciterId);
    }
  });

  it("keeps reciter surah pages dynamic so crawlers cannot trigger ISR writes", () => {
    const source = readFileSync(
      path.resolve(
        "app/[locale]/(pages)/listen-quran/reciter/[id]/[surah]/page.tsx",
      ),
      "utf8",
    );
    expect(source).toContain('export const dynamic = "force-dynamic";');
    expect(source).not.toContain("export const revalidate");
    expect(source).not.toContain("generateStaticParams");
  });

  it("switching rewaya and style opens the matching reciter edition", () => {
    const current = resolveReciterEdition("mp3quran.39.39").edition!;
    const view = toReciterEditionView(current);
    const choices: ReciterEditionChoice[] = [
      {
        id: view.id,
        rewayaId: view.rewayaId,
        rewayaAr: view.rewayaAr,
        rewayaEn: view.rewayaEn,
        styleKey: view.styleKey,
        styleAr: view.styleAr,
        styleEn: view.styleEn,
      },
      ...getOtherReciterEditionChoices(current),
    ];

    // Unchanged selection keeps the current edition.
    expect(pickReciterEdition(choices, 1, "murattal")?.id).toBe("mp3quran.39.39");
    // Rewaya-only change keeps Murattal.
    expect(pickReciterEdition(choices, 5, "murattal")?.id).toBe("mp3quran.39.323");
    // Style-only change keeps Hafs.
    expect(pickReciterEdition(choices, 1, "mujawwad")?.id).toBe("mp3quran.39.325");
    // Exact rewaya + style pair.
    expect(pickReciterEdition(choices, 13, "mujawwad")?.id).toBe("mp3quran.39.328");
    // Target id resolves back to the real catalog edition and route path.
    const target = editions.find(
      (edition) => edition.id === pickReciterEdition(choices, 13, "mujawwad")?.id,
    );
    expect(target?.rewayaId).toBe(13);
    expect(target?.styleKey).toBe("mujawwad");
    expect(`/en/listen-quran/reciter/${target?.id}`).toBe(
      "/en/listen-quran/reciter/mp3quran.39.328",
    );
  });
});
