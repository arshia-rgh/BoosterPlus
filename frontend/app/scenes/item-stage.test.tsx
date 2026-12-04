import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { itemAmount, sharedGameArt } from "../shop/artwork";
import { validArtwork } from "../artwork/model";
import { diamondTier } from "./item-stage";

/** The detail page's rule (§9.3), with the card's own tests. */
const tier = (asset: string, title: string) =>
  diamondTier(sharedGameArt(asset) || !validArtwork(asset), itemAmount(title));
const shared = "/catalog-assets/game-mlbb-1536.jpg";

describe("shop item stage eligibility (§9.3)", () => {
  it.each([
    ["5 Diamonds · Global", 1],
    ["99 Diamonds", 1],
    ["100 Diamonds · Global", 3],
    ["499 diamonds", 3],
    ["500 Diamonds", 5],
    ["1,999 Diamonds · ID", 5],
    ["2,000 Diamonds", 7],
    ["6000 DIAMONDS · Global", 7],
  ])("%s on shared art → %i crystals", (title, crystals) => {
    expect(tier(shared, title)).toBe(crystals);
  });
  it("items without valid artwork are eligible like shared art", () => {
    expect(tier("", "86 Diamonds")).toBe(1);
  });
  it.each([
    [
      "an item with its own art",
      "/catalog-assets/mlbb-86-diamonds.webp",
      "86 Diamonds",
    ],
    ["a pass", shared, "1 Weekly Diamond Pass"],
    ["a bundle", shared, "Twilight Pass"],
    ["a voucher", shared, "25 USD Voucher"],
    ["an unparsed title", shared, "Diamonds 86"],
    ["a zero amount", shared, "0 Diamonds"],
    ["a near-unit", shared, "86 Diamonds Bonus"],
  ])("no stage for %s", (_label, asset, title) => {
    expect(tier(asset, title)).toBeNull();
  });
});

const forbidden =
  /from\s+["'](?:\.\.\/)+(?:orders|payments|wallet|identity|api)\b|from\s+["'][^"']*\/(?:orders|payments|wallet|identity)\//;

describe("commerce boundaries (§14.6)", () => {
  it("scene, moment and item modules import no order, payment, wallet, identity or API code", () => {
    const directory = join(import.meta.dirname, ".");
    const files = [
      ...readdirSync(directory)
        .filter((name) =>
          /^(scene-|moment-|item-|stage|host|gate|types|assets|models)/.test(
            name,
          ),
        )
        .filter((name) => /\.tsx?$/.test(name) && !name.includes(".test."))
        .map((name) => join(directory, name)),
      ...readdirSync(join(directory, "world")).map((name) =>
        join(directory, "world", name),
      ),
    ];
    expect(files.length).toBeGreaterThan(8);
    for (const file of files)
      expect({
        file,
        // eslint-disable-next-line security/detect-non-literal-fs-filename -- paths come from this directory listing.
        imports: forbidden.test(readFileSync(file, "utf8")),
      }).toEqual({
        file,
        imports: false,
      });
  });
});
