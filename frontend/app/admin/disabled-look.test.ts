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
    '.admin-app .button:is(:disabled, [aria-disabled="true"])',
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
