import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Comments stripped, so a commented-out declaration doesn't count.
const css = readFileSync("app/orders/order-page.css", "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

// Card #647: the order record's card grid lets each card take its own
// height; stretched, the quote card grew ~200 px of empty space at 1440.
it("starts every order-record grid card at its own height", () => {
  expect(css).toMatch(/(^|[},]\s*)\.op-grid\s*\{[^}]*align-items:\s*start;/m);
});
