import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Card #555, DESIGN §6.6 and §10.2: the waiting ring and the skeleton sweep
// stop after 5 s (so they need no Pause), and the ring is still near money.
const css = (file: string) =>
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- the repository's own stylesheets, named below.
  readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const ms = new Map([
  ["--dur-fill", 600],
  ["--dur-slow", 280],
]);

function runFor(sheet: string, name: string) {
  // eslint-disable-next-line security/detect-non-literal-regexp -- the keyframe names are literals in this file.
  const match = new RegExp(
    String.raw`animation:\s*${name}\s+calc\(var\((--dur-[a-z]+)\)\s*\*\s*([\d.]+)\)\s+[a-z-]+\s+(\d+)`,
  ).exec(sheet);
  expect(match, name).not.toBeNull();
  const [, token = "", factor = "0", count = "0"] = match ?? [];
  return (ms.get(token) ?? 0) * Number(factor) * Number(count);
}

it("stops the waiting ring and the skeleton sweep within 5 s", () => {
  const loader = css("app/ui/loading.css");
  const skeleton = css("app/ui/primitives/badge.css");
  expect(loader + skeleton).not.toMatch(/\binfinite\b/);
  // The ring waits 400 ms before it shows (DESIGN §10.3), then turns.
  expect(loader).toMatch(
    /animation-delay:\s*calc\(var\(--dur-fill\) \* 2 \/ 3\)/,
  );
  expect(runFor(loader, "portal-loader-turn") + 400).toBeLessThanOrEqual(5000);
  expect(runFor(skeleton, "skeleton-sheen")).toBeLessThanOrEqual(5000);
});

it("keeps the ring still in money dialogs and in a hidden busy label", () => {
  const still = /([^{}]+)\{\s*animation:\s*none;\s*\}/g;
  const selectors = [...css("app/ui/loading.css").matchAll(still)]
    .map((match) => match[1] ?? "")
    .join(" ");
  for (const place of [
    "[data-money-dialog]",
    ".payment-preparation-dialog",
    ".wallet-request-dialog",
    '.ui-button-label[data-visible="false"]',
  ])
    expect(selectors).toContain(place);
});

it("closes a dialog at once: no display or overlay hold after close (card #698)", () => {
  // Nothing animates a dialog out (DESIGN §6.4 is entry only), so a held
  // display only froze the frame while callers cleared the title and body.
  const controls = css("app/ui/controls.css");
  expect(controls).toMatch(/@starting-style\s*\{\s*dialog\[open\]/);
  expect(controls).not.toMatch(/allow-discrete|transition-behavior/);
});
