import { describe, expect, it } from "vitest";
import { radioStations } from "@/constants/radioStationsData";

const ALLOWED_STREAM_HOSTS = new Set(["backup.qurango.net", "qurango.net"]);

describe("radio station streams", () => {
  it("uses only direct HTTPS URLs", () => {
    for (const station of radioStations) {
      expect(station.url, station.nameEn).toMatch(/^https:\/\//);
    }
  });

  it("does not route streams through a serverless proxy", () => {
    for (const station of radioStations) {
      expect(station.url, station.nameEn).not.toContain("/api/radio-proxy");
      expect(station.url, station.nameEn).not.toContain("/api/radio-resolve");
      expect(station.url, station.nameEn).not.toContain("live.mp3quran.net");
    }
  });

  it("only uses known HTTPS stream hosts", () => {
    for (const station of radioStations) {
      const host = new URL(station.url).hostname;
      expect(ALLOWED_STREAM_HOSTS.has(host), `${station.nameEn}: ${host}`).toBe(true);
    }
  });

  it("has a unique identity for every rendered station", () => {
    const keys = radioStations.map((station) => `${station.nameEn}::${station.url}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
