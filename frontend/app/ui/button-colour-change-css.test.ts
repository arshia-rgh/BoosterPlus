import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Card #867: a green button's words could not be read while it turned busy
// or disabled and back, because ground and text faded across each other.
// Only hover and press fade, through --btn-fill, --btn-ink and --btn-edge.
const rules = (file: string) =>
  file.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
const controls = rules(readFileSync("app/ui/controls.css", "utf8"));
const admin = rules(readFileSync("app/admin/shell.css", "utf8"));

it("fades hover and press only, never the button's real colours", () => {
  expect(controls).toMatch(
    /:is\(\.btn, \.ui-button, \.button\) \{[^}]*background: var\(--btn-fill\); color: var\(--btn-ink\); box-shadow: inset 0 0 0 1px var\(--btn-edge\); transition: --btn-fill [^,;]+, --btn-ink [^,;]+, --btn-edge [^,;]+, transform [^,;]+; \}/,
  );
  // An unregistered property cannot fade.
  for (const name of ["fill", "ink", "edge"])
    expect(controls).toContain(`@property --btn-${name} { syntax: "<color>";`);
  // Hover holds while disabled, so a button comes back in its hover colour.
  expect(controls).toMatch(
    /\.button\):hover \{ --btn-fill: var\(--btn-hover-bg\); --btn-ink: var\(--btn-hover-fg\); --btn-edge: var\(--btn-hover-ring\); \}/,
  );
});

it("sets the disabled colours directly, so they change at once", () => {
  expect(controls).toMatch(
    /\.button\):is\(:disabled, \[aria-disabled="true"\]\) \{ background: var\(--surface-2\); color: var\(--text-subtle\);/,
  );
});

it("gives the admin's older buttons their colours through the same properties", () => {
  const older = admin.slice(
    admin.indexOf(".admin-app .button:is(:not(.secondary"),
    admin.indexOf(".admin-app .button:is(:disabled"),
  );
  expect(older).toContain("--btn-bg: var(--action);");
  expect(older).not.toMatch(/[ ;{](background|color|transition):/);
});
