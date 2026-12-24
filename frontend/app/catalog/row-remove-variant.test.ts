import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// The variant of the <Action> or <Button> whose label uses this translation key.
function variantOf(path: string, key: string) {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- constant paths from the tables below
  const source = readFileSync(path, "utf8");
  const label = source.indexOf(`"${key}"`);
  expect(label, `${path} ${key}`).toBeGreaterThan(-1);
  const start = Math.max(
    source.lastIndexOf("<Action", label),
    source.lastIndexOf("<Button", label),
  );
  // Up to the label, not the first ">": an arrow or comparison in an
  // attribute would cut the tag short and hide a later variant.
  const tag = source.slice(start, label);
  return /variant="([a-z]+)"/.exec(tag)?.[1] ?? "secondary";
}

// Card #695: a per-row removal is a quiet secondary across editors, as
// supplier offers' "Remove offer"; red stays on record-level actions.
it.each([
  ["app/news/blocks.tsx", "news:messages.removeBlock"],
  ["app/catalog/cosmetics-input.tsx", "cosmeticsInput.removeGroup"],
  ["app/resale/inventory.tsx", "inventory.removeCharacteristic"],
  ["app/orders/quote-editor.tsx", "quoteEditor.removeLine"],
  ["app/suppliers/routing-workspace.tsx", "routingWorkspace.removeOffer"],
  ["app/catalog/pricing-editor.tsx", "pricingEditor.removeBandNumber"],
])("draws the row removal in %s as secondary", (path, key) => {
  expect(variantOf(path, key)).toBe("secondary");
});

it.each([
  ["app/resale/inventory.tsx", "inventory.discardDraftAndLeave"],
  ["app/orders/parts.tsx", "parts.cancelUnpaidOrder"],
])("keeps the record-level action in %s red", (path, key) => {
  expect(variantOf(path, key)).toBe("destructive");
});

it("keeps the article's leave action red, in the shared leave prompt", () => {
  const source = readFileSync("app/news/editor.tsx", "utf8");
  const label = source.indexOf('"editor.discardAndLeave"');
  const tag = source.slice(source.lastIndexOf("<button", label), label);
  expect(tag).toContain("leave-prompt-leave");
});
