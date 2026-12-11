import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import RankLadder, { ladderCheck } from "./rank-ladder";
import {
  RankEmblem,
  rankArtwork,
  rankFamily,
  rankFamilyGroups,
} from "./rank-emblem";
import type { Option } from "./model";

// A test-only sheet for one game, so the generic art path is exercised
// without any real publisher art (each game's card adds its own).
vi.mock("./rank-sets/dota-2", () => ({
  rankSet: {
    sheet: {
      src: (size: number, type: string) =>
        `/fixture/ranks-${String(size)}.${type}`,
      cells: ["first", "legend", "third"],
      ceilings: { 128: 1, 256: 1 },
    },
    art: (label: string) => label.split(" ")[0]?.toLowerCase(),
  },
}));

const numbered: Option[] = [
  { key: "g1", label: "Gold 1", units: 0 },
  { key: "g2", label: "Gold 2", units: 0 },
  { key: "g3", label: "Gold 3", units: 0 },
  { key: "p1", label: "Platinum 1", units: 0 },
  { key: "p2", label: "Platinum 2", units: 0 },
  { key: "top", label: "Top Tier", units: 0 },
  { key: "t500", label: "Top 500", units: 0 },
];
const end = (key?: string) => ({ key, stars: undefined });

describe("numbered divisions (#457)", () => {
  it("groups Name 1/2/3 as one tier with its divisions, like Roman ones", () => {
    const groups = rankFamilyGroups(numbered);
    expect(groups.map((group) => group.name)).toEqual([
      "Gold",
      "Platinum",
      "Top Tier",
      "Top 500",
    ]);
    expect(groups[0]?.entries.map((entry) => entry.division)).toEqual([
      "1",
      "2",
      "3",
    ]);
    expect(groups[0]?.entries.map((entry) => entry.option.key)).toEqual([
      "g1",
      "g2",
      "g3",
    ]);
    // A multi-digit number is part of the name, not a division.
    expect(groups[3]?.entries).toHaveLength(1);
    expect(
      rankFamilyGroups([
        { key: "a", label: "Epic V", units: 0 },
        { key: "b", label: "Epic IV", units: 0 },
      ])[0]?.entries.map((entry) => entry.division),
    ).toEqual(["V", "IV"]);
  });
});

describe("typographic stops (#457, §6.11)", () => {
  it("draws a game without art as its rank names, never the boost glyph", () => {
    const { container } = render(
      <RankLadder
        slug="valorant"
        options={numbered}
        current={end("g2")}
        goal={end("p1")}
        check={ladderCheck(numbered, end("g2"), end("p1"), false)}
        messageId="message"
        medallions
      />,
    );
    const emblems = container.querySelectorAll(".rank-goal-emblem");
    expect(emblems.length).toBeGreaterThan(0);
    expect(container.querySelectorAll(".rank-goal-emblem img")).toHaveLength(0);
    expect(container.querySelectorAll(".rank-goal-emblem use")).toHaveLength(0);
    const names = [
      ...container.querySelectorAll(".rank-ladder-stop .rank-goal-emblem-name"),
    ].map((stop) => stop.textContent);
    expect(names).toEqual(["Gold", "Platinum", "Top Tier", "Top 500"]);
    // Every stop on one ladder shares one size, fitted to the longest name.
    const sizes = new Set(
      [...container.querySelectorAll(".rank-ladder-stop text")].map((text) =>
        text.getAttribute("font-size"),
      ),
    );
    expect(sizes.size).toBe(1);
  });
  it("sets the tier name without its division, short words kept together", () => {
    const lines = (name: string, fit?: string[]) => {
      const { container } = render(
        <RankEmblem
          slug="valorant"
          source={undefined}
          name={name}
          fit={fit ?? []}
        />,
      );
      const text = container.querySelector("text");
      return {
        lines: [...(text?.querySelectorAll("tspan") ?? [])].map(
          (line) => line.textContent,
        ),
        size: Number(text?.getAttribute("font-size")),
      };
    };
    expect(lines("Platinum 4").lines).toEqual(["Platinum"]);
    expect(lines("Hall of Legends").lines).toEqual(["Hall of", "Legends"]);
    expect(lines("Top Tier").lines).toEqual(["Top Tier"]);
    expect(lines("A B C D E").lines).toHaveLength(1);
    expect(lines("Gold").size).toBeGreaterThan(lines("Grandmaster").size);
    expect(lines("Gold", ["Grandmaster"]).size).toBe(lines("Grandmaster").size);
  });
  it("falls back to the name when a rank has no cell in its sheet", () => {
    const { container } = render(
      <RankEmblem slug="mobile-legends" source="unknown" name="Epic" />,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("text")).toHaveTextContent("Epic");
  });
});

describe("per-game rank sets (#457, O6)", () => {
  it("draws any game's sheet by cell, and keeps coins Mobile Legends only", () => {
    expect(rankArtwork("dota-2", "Legend 2")).toBe("legend");
    expect(rankArtwork("dota-2", "Unknown 2")).toBeUndefined();
    expect(rankFamily("dota-2", "Legend 2")).toBeUndefined();
    expect(rankFamily("mobile-legends", "Legend II")).toBe("legend");
    expect(rankArtwork("valorant", "Gold 1")).toBeUndefined();
    expect(rankArtwork("constructor", "Gold 1")).toBeUndefined();
    // Card #465: World of Warcraft's tiers, and nothing else; no label maps
    // to the keystone until card #514 places it.
    expect(rankArtwork("world-of-warcraft", "Combatant II")).toBe("combatant");
    expect(rankArtwork("world-of-warcraft", "Gladiator")).toBe("gladiator");
    expect(
      rankArtwork("world-of-warcraft", "Mythic+ dungeons"),
    ).toBeUndefined();
    expect(rankArtwork("world-of-warcraft", "Keystone")).toBeUndefined();
    expect(rankArtwork("world-of-warcraft", "Rival 1800")).toBeUndefined();
    expect(rankArtwork("world-of-warcraft", "Heroic")).toBeUndefined();
    const { container } = render(
      <RankEmblem slug="dota-2" source="legend" name="Legend" />,
    );
    const image = container.querySelector("img");
    expect(image).toHaveAttribute("data-cell", "1");
    expect(image).toHaveAttribute("width", "384");
    expect(image).toHaveAttribute("src", "/fixture/ranks-128.webp");
  });
});
