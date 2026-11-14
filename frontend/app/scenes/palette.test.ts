import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { scenePalette } from "./palette";

describe("scenePalette (threejs-experience-spec §5.2)", () => {
  // Relative to the frontend root, where Vitest runs.
  const tokens = readFileSync("app/ui/tokens.css", "utf8");
  it.each(Object.entries(scenePalette))(
    "%s matches ui/tokens.css",
    (name, value) => {
      // eslint-disable-next-line security/detect-non-literal-regexp -- Token names come from the typed palette, not input.
      const match = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i").exec(
        tokens,
      );
      expect(match?.[1]?.toLowerCase()).toBe(value);
    },
  );
  it("holds no champagne (money) or violet colour", () => {
    expect(
      Object.keys(scenePalette).some((name) =>
        /champagne|gold|violet|lavender/.test(name),
      ),
    ).toBe(false);
  });
});
