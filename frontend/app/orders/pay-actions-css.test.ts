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
  // Card #1045: Amount due is the large money size; the rule names the class the
  // price really prints.
  it("sets Amount due to the KPI size on the price it prints", () => {
    const css = readFileSync("app/orders/order-page.css", "utf8").replace(
      /\/\*[\s\S]*?\*\//g,
      "",
    );
    expect(css).toMatch(
      /\.op-pay\s+\.order-pay-total\s+\.ui-price-now\s*\{[^}]*font-size:\s*var\(--fs-kpi\);/,
    );
  });
  // Card #1045 (design-taste r1): the champagne consent amount stays whole.
  it("keeps the consent amount on one line", () => {
    const css = readFileSync("app/orders/order-page.css", "utf8").replace(
      /\/\*[\s\S]*?\*\//g,
      "",
    );
    expect(css).toMatch(
      /\.op-pay-form\s+\.consent-check\s+\.money\s*\{[^}]*white-space:\s*nowrap;/,
    );
  });
});
