import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Card #650: the unpayable pay card's "Message support" is a button, not an
// underlined link, like the receipt actions.
describe("order-page.css pay-card actions", () => {
  it("removes the link underline from pay-card action buttons", () => {
    const css = readFileSync("app/orders/order-page.css", "utf8").replace(
      /\/\*[\s\S]*?\*\//g,
      "",
    );
    expect(css).toMatch(
      /:is\(\.op-receipt,\s*\.op-pay-wallet\)\s*\.op-actions\s*\.btn\s*\{[^}]*text-decoration:\s*none;/,
    );
  });
});
