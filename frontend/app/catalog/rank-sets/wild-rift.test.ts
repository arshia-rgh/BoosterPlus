import { expect, it } from "vitest";
import { rankArtwork } from "../rank-emblem";

it("finds Riot's emblem for each sold Wild Rift tier and its divisions, and none for anything else", () => {
  expect(rankArtwork("wild-rift", "Iron")).toBe("iron");
  expect(rankArtwork("wild-rift", "Gold IV")).toBe("gold");
  expect(rankArtwork("wild-rift", " grandmaster ")).toBe("grandmaster");
  expect(rankArtwork("wild-rift", "Challenger")).toBe("challenger");
  for (const label of ["Sovereign", "Gold V", "Gold IV extra", "Mythic", ""])
    expect(rankArtwork("wild-rift", label)).toBeUndefined();
});
