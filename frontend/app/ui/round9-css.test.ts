import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("keeps a phone confirm an auto-height bottom sheet with 44 px buttons (round 9, G3)", () => {
  const css = readFileSync("app/ui/leave-prompt.css", "utf8");
  expect(css).toMatch(
    /@media not \(min-width: 480px\)\s*\{\s*dialog:modal\[role="alertdialog"\]\s*\{[^}]*block-size: auto;[^}]*inset: auto 0 0;/,
  );
  expect(css).toMatch(
    /\.leave-prompt-actions > \.btn\s*\{\s*min-block-size: var\(--control-h-md\);/,
  );
});

it("sticks the record section tabs at the top of the window on the page ground (round 9, G5; the header scrolls away, #558)", () => {
  const css = readFileSync("app/ui/workspace.css", "utf8");
  expect(css).toMatch(
    /\.record-shell \.record-sticky-context\s*\{\s*position: sticky;\s*[^}]*inset-block-start: calc\(\s*var\(--sticky-top\) \+ max\(0px, var\(--connection-room\) - 12px\)\s*\);[^}]*background: var\(--canvas\);/,
  );
});
