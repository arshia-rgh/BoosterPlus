import { describe, expect, it } from "vitest";
import { longRankName } from "./rank-emblem";

describe("longRankName (F-12)", () => {
  it("marks only long one-word names, which are set smaller and whole", () => {
    expect(longRankName("Grandmaster")).toBe(true);
    expect(longRankName("Mythical Immortal")).toBe(false);
    expect(longRankName("Legend")).toBe(false);
    expect(longRankName("Grandmaster V")).toBe(false);
  });
});
