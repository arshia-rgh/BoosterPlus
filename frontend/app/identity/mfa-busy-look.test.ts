import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Card #637: a busy (aria-disabled) authenticator submit keeps the
// primitives' surface-2 look, so its jade fill must skip busy and disabled.
it("paints the authenticator submit jade only when it can be pressed", () => {
  const sheet = readFileSync("app/identity/mfa-setup.css", "utf8").replace(
    /\/\*[\s\S]*?\*\//g,
    "",
  );
  const jade = [
    ...sheet.matchAll(/([^{}]+)\{[^}]*background:\s*var\(--action[^)]*\)/g),
  ]
    .map((match) => (match[1] ?? "").trim())
    .filter((selector) => selector.includes('[type="submit"]'));
  expect(jade.length).toBeGreaterThan(0);
  for (const selector of jade)
    expect(selector).toContain(':not(:disabled, [aria-disabled="true"])');
});

// The admin host paints primaries jade in features, so busy needs its own
// surface-2 rule after that fill (#637).
it("draws a busy admin button on surface-2 after the jade primary fill", () => {
  const sheet = readFileSync("app/admin/shell.css", "utf8");
  const fill = sheet.indexOf('[data-variant="primary"]) {');
  const busy = sheet.search(
    /\.admin-app \.button\[aria-busy="true"\] \{[^}]*background: var\(--surface-2\)/,
  );
  expect(fill).toBeGreaterThan(-1);
  expect(busy).toBeGreaterThan(fill);
});

// A busy button keeps a line on surface-2 grounds, where its fill vanishes.
it("outlines busy buttons so they hold their shape on surface-2", () => {
  const controls = readFileSync("app/ui/controls.css", "utf8");
  expect(controls).toMatch(
    /\[aria-busy="true"\] \{\s*box-shadow: inset 0 0 0 1px var\(--line-strong\)/,
  );
  // The shared rule draws the admin line too; a border would double it.
  expect(readFileSync("app/admin/shell.css", "utf8")).toMatch(
    /\.admin-app \.button\[aria-busy="true"\] \{\s*border-color: transparent/,
  );
});

// The busy copy shares the label's cell: when ring and longest word can't
// share a line, the ring wraps rather than a word breaking (#637, e2e
// integratedCapture at 320 px and 200% text).
it("wraps the busy ring before any word breaks", () => {
  const sheet = readFileSync("app/ui/primitives.css", "utf8");
  expect(sheet).toMatch(/\.ui-button-busy \{\s*flex-wrap: wrap;/);
  const text = /\.ui-button-busy-text \{([^}]*)\}/.exec(sheet)?.[1] ?? "";
  // The label's own flex layout, so a busy icon or image keeps its gap.
  expect(text).toMatch(/display: inline-flex;[\s\S]*gap: inherit;/);
  expect(text).toMatch(
    /flex: 1 1 min-content;\s*min-inline-size: 0;\s*max-inline-size: max-content;/,
  );
  // Only the busy copy drops its floor: the idle label keeps every
  // button at least as wide as its longest word.
  const busy = /\.ui-button-busy \{([^}]*)\}/.exec(sheet)?.[1] ?? "";
  expect(busy).toMatch(/min-inline-size: 0;/);
  const label = /\.ui-button-label \{([^}]*)\}/.exec(sheet)?.[1] ?? "";
  expect(label).not.toMatch(/min-inline-size/);
  expect(text).toMatch(/overflow-wrap: break-word;/);
});

// A busy ghost keeps focus (#681), so the 45% disabled-ghost fade, which
// would also fade its focus ring, gives way to full opacity; like an idle
// ghost it draws no busy edge, which would crowd an unpadded ghost's text.
it("keeps a busy ghost button at full strength", () => {
  const controls = readFileSync("app/ui/controls.css", "utf8");
  const fade = controls.search(
    /\[data-variant="text"\]\s*\):is\(:disabled, \[aria-disabled="true"\]\) \{\s*background: transparent;\s*opacity: 0\.45;/,
  );
  const busy = controls.search(
    /\[data-variant="text"\]\s*\)\[aria-busy="true"\] \{\s*box-shadow: none;\s*opacity: 1;/,
  );
  expect(fade).toBeGreaterThan(-1);
  expect(busy).toBeGreaterThan(fade);
});
