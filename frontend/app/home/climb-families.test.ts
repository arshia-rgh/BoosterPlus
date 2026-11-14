import { describe, expect, it } from "vitest";
import type { Release } from "../catalog/model";
import {
  catalogFamilies,
  climbSentence,
  defaultClimb,
  moveCurrent,
} from "./climb-families";
import type { RankFamily } from "../scenes/types";

const families: RankFamily[] = [
  "warrior",
  "elite",
  "master",
  "grandmaster",
  "epic",
  "legend",
  "mythic",
];

describe("home Climb demo (threejs-experience-spec §6.6)", () => {
  it("states whole rank levels with no price, estimate or time", () => {
    expect(climbSentence(families, "epic", "legend")).toBe(
      "Epic to Legend: 1 rank level.",
    );
    expect(climbSentence(families, "warrior", "mythic")).toBe(
      "Warrior to Mythic: 6 rank levels.",
    );
  });
  it("starts from Epic → Legend when both exist", () => {
    expect(defaultClimb(families)).toEqual({ from: "epic", to: "legend" });
    expect(defaultClimb(["warrior", "elite"])).toEqual({
      from: "warrior",
      to: "elite",
    });
    expect(defaultClimb(["warrior"])).toBeNull();
  });
  it("moves the target above a raised current family and says so", () => {
    expect(moveCurrent(families, "legend", "legend")).toEqual({
      from: "legend",
      to: "mythic",
      note: "Target moved to Mythic.",
    });
    expect(moveCurrent(families, "elite", "legend")).toEqual({
      from: "elite",
      to: "legend",
      note: "",
    });
    expect(moveCurrent(families, "mythic", "legend")).toBeNull();
  });
  it("derives families from the catalog's rank options, omitting ranks without art", () => {
    const options = [
      "Epic V",
      "Epic IV",
      "Legend V",
      "Legend IV",
      "Mythic",
      "Unknown Tier",
    ].map((label, index) => ({ key: `r${String(index)}`, label }));
    const release = {
      slug: "mobile-legends",
      configuration: {
        services: [
          {
            rules: [{ kind: "progression", from: "current", to: "target" }],
            fields: [{ key: "current", type: "rank", options }],
          },
        ],
      },
    } as unknown as Release;
    expect(catalogFamilies(release)).toEqual(["epic", "legend", "mythic"]);
    expect(catalogFamilies({ ...release, slug: "other-game" })).toEqual([]);
  });
});
