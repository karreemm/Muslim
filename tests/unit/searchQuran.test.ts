import { describe, expect, it } from "vitest";

import { searchLocalQuran } from "@/utils/searchQuran";

describe("Quran search normalization", () => {
  it("matches alef and hamza variants", () => {
    const ibrahim = searchLocalQuran("ابراهيم", "all", 1, 5);
    const ahmad = searchLocalQuran("احمد", "all", 1, 5);

    expect(ibrahim.count).toBeGreaterThan(0);
    expect(ahmad.count).toBeGreaterThan(0);
  });

  it("matches ta marbuta and haa variants", () => {
    const prayer = searchLocalQuran("الصلاه", "all", 1, 5);

    expect(prayer.count).toBeGreaterThan(0);
  });
});
