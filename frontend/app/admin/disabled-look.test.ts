import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const block = (sheet: string, selector: string) => {
  const start = sheet.indexOf(`${selector} {`);
  expect(start, selector).toBeGreaterThan(-1);
  return {
    start,
    body: sheet.slice(start, sheet.indexOf("}", start)),
  };
};

// Card #694: a disabled admin `.button` primary was jade at 45% opacity.
// It now takes the DESIGN.md §6.1 disabled look, after the jade fill.
it("draws a disabled admin button on surface-2 with subtle text", () => {
  const sheet = readFileSync("app/admin/shell.css", "utf8");
  const fill = sheet.indexOf('[data-variant="primary"]) {');
  const disabled = block(
    sheet,
    '.admin-app\n    .button:is(:disabled, [aria-disabled="true"]):not([aria-busy="true"])',
  );
  expect(fill).toBeGreaterThan(-1);
  expect(disabled.start).toBeGreaterThan(fill);
  // It must stay in the features layer, above the primitives' Button rules.
  const layer = sheet.lastIndexOf("@layer", disabled.start);
  expect(sheet.slice(layer, layer + 17)).toBe("@layer features {");
  expect(disabled.body).toContain("background: var(--surface-2);");
  expect(disabled.body).toContain("color: var(--text-subtle);");
  // A faint edge, so it keeps its shape on surface-2 admin panels.
  expect(disabled.body).toContain("border-color: var(--line);");
  // The border is that edge, so the shared inset one (#739) must not add to it.
  expect(disabled.body).toContain("box-shadow: none;");
  expect(disabled.body).not.toContain("opacity");
  // Busy keeps its own #637 rule, which must still come after.
  expect(
    sheet.indexOf('.admin-app .button[aria-busy="true"] {'),
  ).toBeGreaterThan(disabled.start);
});

// The storefront's `button:disabled { opacity }` sits in the legacy layer, so
// the primitives' §6.1 disabled rule outranks it for every `.button`.
it("keeps the storefront dimming below the shared disabled look", () => {
  const styles = readFileSync("app/styles.css", "utf8");
  const legacy = styles.indexOf("@layer legacy {");
  const dim = styles.indexOf("button:disabled {\n    opacity: 0.45;");
  expect(legacy).toBeGreaterThan(-1);
  expect(dim).toBeGreaterThan(legacy);
  expect(styles.slice(legacy, dim)).not.toMatch(/^}/m);
  const shared = block(
    readFileSync("app/ui/controls.css", "utf8"),
    ':is(.btn, .ui-button, .button):is(:disabled, [aria-disabled="true"])',
  );
  expect(shared.body).toContain("background: var(--surface-2);");
  expect(shared.body).toContain("opacity: 1;");
});

// Card #739: a disabled button had the same fill as a surface-2 dialog or menu
// and vanished; a disabled ghost was dimmed twice.
it("keeps a disabled button's edge, and dims a disabled ghost once", () => {
  const controls = readFileSync("app/ui/controls.css", "utf8");
  expect(
    block(
      controls,
      ':is(.btn, .ui-button, .button):is(:disabled, [aria-disabled="true"])',
    ).body,
  ).toContain("box-shadow: inset 0 0 0 1px var(--line);");
  expect(controls).toMatch(
    /\[data-variant="text"\]\s*\):is\(:disabled, \[aria-disabled="true"\]\) \{\s*background: transparent;\s*opacity: 0\.45;\s*color: var\(--text-muted\);\s*box-shadow: none;/,
  );
  // A busy ghost is aria-disabled too, but keeps its own colour.
  expect(controls).toMatch(
    /\[data-variant="text"\]\s*\)\[aria-busy="true"\] \{\s*box-shadow: none;\s*opacity: 1;\s*color: var\(--text-subtle\);/,
  );
  expect(readFileSync("app/admin/shell.css", "utf8")).toMatch(
    /\):not\(\[aria-busy="true"\]\) \{\s*border-color: transparent;\s*background: transparent;\s*opacity: 0\.45;\s*color: var\(--text-muted\);/,
  );
  // The boosting "Continue" outline draws its own border: one edge, not two.
  expect(
    block(
      readFileSync("app/catalog/configurator.css", "utf8"),
      '.selection-card-continue[aria-disabled="true"]',
    ).body,
  ).toContain("box-shadow: none;");
  // Danger-text buttons share the disabled look instead of staying red.
  // Withdrawing a review is the shared destructive button (card #572).
  expect(readFileSync("app/reviews/form.tsx", "utf8")).toMatch(
    /variant="destructive"[\s\S]{0,300}Withdraw my review/,
  );
  block(
    readFileSync("app/ui/leave-prompt.css", "utf8"),
    ".leave-prompt .leave-prompt-leave:not(:disabled)",
  );
});
