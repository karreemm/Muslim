import { describe, expect, it } from "vitest";

import {
  isAyahContentQuery,
  isSurahContentQuery,
} from "@/hooks/general/useAyahDropdowns";

describe("passage dropdown search thresholds", () => {
  it("starts surah content search at three words", () => {
    expect(isSurahContentQuery("قل هو")).toBe(false);
    expect(isSurahContentQuery("قل هو الله")).toBe(true);
    expect(isSurahContentQuery("قل هو الله أحد")).toBe(true);
  });

  it("starts ayah content search at three letters", () => {
    expect(isAyahContentQuery("قل")).toBe(false);
    expect(isAyahContentQuery("لله")).toBe(true);
    expect(isAyahContentQuery("قل هو")).toBe(true);
  });

  it("keeps numeric ayah queries on the numeric path", () => {
    expect(isAyahContentQuery("2")).toBe(false);
    expect(isAyahContentQuery("123")).toBe(false);
    expect(isAyahContentQuery("٢٥٥")).toBe(false);
  });
});
