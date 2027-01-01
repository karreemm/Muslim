// @vitest-environment node

import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

describe("proxy legacy Quran links", () => {
  it("redirects /quran/<surah>/<ayah> to the default-locale reader", () => {
    const response = proxy(new NextRequest("https://muslim-app.com/quran/13/1/"));

    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(
      "https://muslim-app.com/ar/read-quran/surah/13?ayah=1",
    );
    expect(response.headers.get("set-cookie")).toContain("language=ar");
  });

  it("uses the language cookie for unprefixed legacy links", () => {
    const response = proxy(
      new NextRequest("https://muslim-app.com/quran/66/7/", {
        headers: { cookie: "language=en" },
      }),
    );

    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(
      "https://muslim-app.com/en/read-quran/surah/66?ayah=7",
    );
  });

  it("leaves invalid legacy links to the normal locale redirect", () => {
    const response = proxy(new NextRequest("https://muslim-app.com/quran/115/1/"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://muslim-app.com/ar/quran/115/1/",
    );
  });
});
