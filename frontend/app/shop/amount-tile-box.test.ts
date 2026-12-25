import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Card #1114: the amount stand-in (`.shop-amount-tile`) is absolutely placed
// over its picture box. A box that is not positioned lets it escape onto the
// page: on an article it lay over the text when the item's picture failed.
const shopBoard = readFileSync("app/shop/shop-board.css", "utf8");
const newsPublic = readFileSync("app/news/news-public.css", "utf8");

/** The declarations of the rule whose whole selector is `selector`. */
function rule(css: string, selector: RegExp) {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...plain.matchAll(/(?<=^|[{};])\s*([^{};]+?)\s*\{([^{}]*)\}/g)]
    .filter((match) => selector.test(match[1] ?? ""))
    .map((match) => match[2] ?? "")
    .join(";");
}

it("keeps the amount stand-in absolutely placed over its box", () => {
  expect(rule(shopBoard, /^\.shop-amount-tile$/)).toMatch(
    /position:\s*absolute;[\s\S]*inset:\s*0/,
  );
});

it.each([
  ["the Shop's tiles", shopBoard, /^\.shop-tile-media$/],
  ["the product page", shopBoard, /^\.shop-pd-art$/],
  ["an article's promoted offer", newsPublic, /^\.article-offer-media$/],
] as const)("positions the picture box of %s", (_name, css, selector) => {
  expect(rule(css, selector)).toMatch(/position:\s*(relative|absolute|sticky)/);
});

it("ends a clamped name at its own end on an Arabic page", () => {
  expect(
    rule(newsPublic, /^\.article-offer-media \.shop-amount-tile::before$/),
  ).toMatch(/unicode-bidi:\s*plaintext/);
});
