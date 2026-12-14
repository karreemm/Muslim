import { describe, expect, it } from "vitest";
import catalog from "../../public/data/listenQuran/mp3quran-catalog.json";
import everyAyahNames from "@/data/audio/everyayah-names.json";
import { radioStations } from "@/constants/radioStationsData";
import { reciters } from "@/constants/recitersData";
import {
  RECITERS,
  formatReciterName,
  getReciterByEveryAyahId,
  getReciterById,
  getReciterByMp3QuranId,
  reciterMatchesQuery,
} from "@/lib/reciters/registry";
import { editionReciterName } from "@/lib/services/listenQuran/mp3quran";

const mp3ReciterIds = [...new Set(catalog.editions.map((edition) => edition.reciterId))];

describe("reciter registry", () => {
  it("has unique ids and non-empty names", () => {
    const ids = new Set(RECITERS.map((reciter) => reciter.id));
    expect(ids.size).toBe(RECITERS.length);
    for (const reciter of RECITERS) {
      expect(reciter.nameAr.trim(), reciter.id).not.toBe("");
      expect(reciter.nameEn.trim(), reciter.id).not.toBe("");
    }
  });

  it("maps every mp3Quran reciter", () => {
    for (const reciterId of mp3ReciterIds) {
      expect(getReciterByMp3QuranId(reciterId), String(reciterId)).toBeDefined();
    }
  });

  it("maps every EveryAyah reciter", () => {
    for (const reciter of everyAyahNames.reciters) {
      expect(getReciterByEveryAyahId(reciter.id), reciter.id).toBeDefined();
    }
  });

  it("maps every radio reciter station", () => {
    for (const station of radioStations) {
      if (station.category !== "reciters") continue;
      expect(station.reciterId, station.nameEn).toBeTruthy();
      expect(getReciterById(station.reciterId), station.nameEn).toBeDefined();
    }
  });

  it("uses the same base name in read, listen, and radio", () => {
    const readName = reciters.find((reciter) => reciter.id === "ar.husarymujawwad");
    const listenEdition = catalog.editions.find((edition) => edition.reciterId === 118);
    const radio = radioStations.find(
      (station) => station.reciterId === "mahmoud-khalil-al-husary",
    );

    expect(readName?.NameEn).toContain("Mahmoud Khalil Al-Husary");
    expect(listenEdition && editionReciterName(listenEdition, "en")).toBe(
      "Mahmoud Khalil Al-Husary",
    );
    expect(radio && formatReciterName(radio.reciterId, "en", radio.variantEn)).toContain(
      "Mahmoud Khalil Al-Husary",
    );
  });

  it("shows the Husary teaching style in Arabic in the read player", () => {
    const teaching = reciters.find(
      (reciter) => reciter.id === "everyayah.husary-muallim",
    );

    expect(teaching?.NameAr).toContain("المعلّم");
    expect(teaching?.NameAr).not.toContain("Mu'allim");
  });

  it("matches aliases in either language", () => {
    const minshawi = getReciterById("muhammad-siddiq-al-minshawi");
    expect(minshawi).toBeDefined();
    expect(reciterMatchesQuery(minshawi, "Al-Minshawi")).toBe(true);
    expect(reciterMatchesQuery(minshawi, "المنشاوي")).toBe(true);
    expect(reciterMatchesQuery(minshawi, "not a reciter")).toBe(false);
  });
});
