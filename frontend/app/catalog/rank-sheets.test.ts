import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { rankSheet } from "./rank-emblem";
import { rankSets } from "./rank-sets";

// Every game's real sheet (no mocks here), so each game card's art is held
// to its own ceiling the moment it is added (#457).
describe("rank sheets", () => {
  it("gives every licensed sheet at most ten cells and a ceiling per file", () => {
    for (const slug of [
      "mobile-legends",
      "dota-2",
      "league-of-legends",
      "valorant",
      "wild-rift",
      "world-of-warcraft",
    ])
      expect(Object.keys(rankSets)).toContain(slug);
    for (const slug of Object.keys(rankSets)) {
      const sheet = rankSheet(slug);
      if (!sheet) continue;
      expect(sheet.cells.length).toBeLessThanOrEqual(10);
      expect(new Set(sheet.cells).size).toBe(sheet.cells.length);
      for (const size of [128, 256] as const)
        for (const type of ["avif", "webp"] as const) {
          // The path comes solely from the registry's own sheet.
          // eslint-disable-next-line security/detect-non-literal-fs-filename
          const file = readFileSync(`public${sheet.src(size, type)}`);
          // eslint-disable-next-line security/detect-object-injection -- Fixed sizes.
          expect(file.length).toBeLessThan(sheet.ceilings[size]);
        }
    }
    expect(rankSheet("mobile-legends")?.cells).toHaveLength(10);
    // Card #465: Blizzard's six PvP tiers and the Mythic+ keystone (unused
    // until card #514).
    expect(rankSheet("world-of-warcraft")?.cells).toHaveLength(7);
  });
});
