import { describe, expect, it } from "vitest";

import {
  DEFAULT_BOTTOM_NAV_IDS,
  NAV_DESTINATIONS,
  NAV_DESTINATION_MAP,
  isDestinationActive,
  isDestinationEnabled,
} from "@/constants/navigation";
import { RECITATION_ENABLED } from "@/lib/recitation/constants";

describe("navigation destinations", () => {
  it("has unique ids and routes", () => {
    const ids = NAV_DESTINATIONS.map((destination) => destination.id);
    const hrefs = NAV_DESTINATIONS.map((destination) => destination.href);

    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("keeps read and listen visually distinct", () => {
    expect(NAV_DESTINATION_MAP.read.icon).not.toBe(
      NAV_DESTINATION_MAP.listen.icon,
    );
  });

  it("keeps sadaqa and my-sadaqat visually distinct", () => {
    expect(NAV_DESTINATION_MAP.sadaqa.icon).not.toBe(
      NAV_DESTINATION_MAP["my-sadaqat"].icon,
    );
  });

  it("defines the recitation destination behind its flag", () => {
    const recitation = NAV_DESTINATION_MAP.recitation;
    expect(recitation.href).toBe("/recitation");
    expect(recitation.labelKey).toBe("navbar.recitation");
    expect(recitation.descriptionKey).toBe("navbar.descriptions.recitation");
    expect(recitation.group).toBe("quran");
    expect(isDestinationEnabled(recitation)).toBe(RECITATION_ENABLED);
  });

  it("resolves active destinations for nested routes", () => {
    expect(isDestinationActive("read", "/read-quran/surah/1")).toBe(true);
    expect(
      isDestinationActive("listen", "/listen-quran/reciter/ar.alafasy"),
    ).toBe(true);
    expect(isDestinationActive("recitation", "/recitation")).toBe(true);
    expect(isDestinationActive("recitation", "/recitation/history")).toBe(
      false,
    );
    expect(
      isDestinationActive("recitation-history", "/recitation/history"),
    ).toBe(true);
    expect(isDestinationActive("my-sadaqat", "/sadaqat")).toBe(true);
    expect(isDestinationActive("sadaqa", "/sadaqa-garya/example")).toBe(true);
  });

  it("does not confuse similar routes", () => {
    expect(isDestinationActive("sadaqa", "/sadaqat")).toBe(false);
    expect(isDestinationActive("home", "/read-quran")).toBe(false);
    expect(isDestinationActive("prayer", "/prayer-times-extra")).toBe(false);
  });

  it("ships a valid default bottom bar", () => {
    expect(DEFAULT_BOTTOM_NAV_IDS).toHaveLength(4);
    expect(DEFAULT_BOTTOM_NAV_IDS[0]).toBe("home");
    expect(
      DEFAULT_BOTTOM_NAV_IDS.every((id) => id in NAV_DESTINATION_MAP),
    ).toBe(true);
  });
});
