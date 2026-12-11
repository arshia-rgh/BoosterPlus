import { describe, expect, it } from "vitest";
import { rankArtwork } from "../rank-emblem";

// Card #463: one badge per tier; every division shows its tier's badge.
describe("VALORANT rank art", () => {
  it("maps tiers with or without a division, and nothing else", () => {
    expect(rankArtwork("valorant", "Iron 1")).toBe("iron");
    expect(rankArtwork("valorant", "Gold2")).toBe("gold");
    expect(rankArtwork("valorant", " Ascendant  3 ")).toBe("ascendant");
    expect(rankArtwork("valorant", "Immortal")).toBe("immortal");
    expect(rankArtwork("valorant", "Radiant")).toBe("radiant");
    expect(rankArtwork("valorant", "Radiant 1")).toBeUndefined();
    expect(rankArtwork("valorant", "Gold 4")).toBeUndefined();
    expect(rankArtwork("valorant", "Gold Lane")).toBeUndefined();
    expect(rankArtwork("valorant", "Unranked")).toBeUndefined();
  });
});
