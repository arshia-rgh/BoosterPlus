import { expect, it } from "vitest";
import { unitFor } from "./package-scope";

it("reads one star, not one stars (07 design review R4)", () => {
  expect(unitFor("1", "stars")).toBe("star");
  expect(unitFor(1, "stars")).toBe("star");
  expect(unitFor("0", "stars")).toBe("stars");
  expect(unitFor("25", "stars")).toBe("stars");
  // Units that are not plain plurals stay as authored.
  expect(unitFor("1", "%")).toBe("%");
  expect(unitFor("1", "s")).toBe("s");
  expect(unitFor(undefined, "stars")).toBe("stars");
});
