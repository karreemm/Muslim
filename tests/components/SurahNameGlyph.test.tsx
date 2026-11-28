import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SurahNameGlyph } from "@/components/quran/SurahNameGlyph";

describe("SurahNameGlyph", () => {
  it("renders the zero-padded chapter number as an aria-hidden ligature", () => {
    const { container } = render(<SurahNameGlyph surahNumber={4} />);

    const glyph = screen.getByText("004");
    expect(glyph).toHaveAttribute("aria-hidden", "true");
    expect(glyph).toHaveClass("surah-name-glyph");
    expect(container.querySelector(".surah-name-glyph")).toBe(glyph);
  });

  it("renders the surah prefix and chapter number together", () => {
    const { container } = render(<SurahNameGlyph surahNumber={114} withPrefix />);

    expect(container.querySelector(".surah-name-glyph")?.textContent).toBe("114surah");
  });
});
