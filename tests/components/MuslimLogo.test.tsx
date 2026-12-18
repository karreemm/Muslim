import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MuslimIcon, MuslimLogo } from "@/components/icons/MuslimLogo";

describe("MuslimLogo", () => {
  it("renders the two-tone wordmark using the theme logo variables", () => {
    const { container } = render(<MuslimLogo size={40} />);

    const svg = screen.getByRole("img", { name: "Muslim app" });
    expect(svg).toHaveAttribute("height", "40");
    expect(svg).toHaveAttribute("width", String(40 * (3184 / 741)));
    expect(screen.getByRole("img", { name: "Muslim app" })).toBe(svg);

    const groups = container.querySelectorAll("svg > g > g");
    expect(groups).toHaveLength(2);
    expect(groups[0]).toHaveAttribute("fill", "hsl(var(--primary))");
    expect(groups[1]).toHaveAttribute("fill", "hsl(var(--primary))");
  });

  it("renders the compact icon with the Muslim brand colour", () => {
    const { container } = render(<MuslimIcon size={32} title="Muslim icon" />);

    const svg = screen.getByRole("img", { name: "Muslim icon" });
    expect(svg).toHaveAttribute("width", "32");
    expect(svg).toHaveAttribute("height", "32");
    expect(svg).toHaveAttribute("fill", "hsl(var(--primary))");
    expect(container.querySelector("svg path")).toBeTruthy();
  });
});
