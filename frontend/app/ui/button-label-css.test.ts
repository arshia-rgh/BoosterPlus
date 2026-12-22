import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Card #726: a shared Button that also carries the legacy `button` class must
// stay a grid, or its hidden busy label takes space and pushes the visible
// label off-centre.
it("keeps a Button with the button class a grid above the legacy .button", () => {
  const css = readFileSync("app/ui/controls.css", "utf8").replace(
    /\/\*[\s\S]*?\*\//g,
    "",
  );
  // The bare selector: scoped to one page, it leaves every other page broken.
  expect(css).toMatch(
    /\n@layer primitives \{\s*\.ui-button \{\s*display: inline-grid;/,
  );
  expect(readFileSync("app/ui/primitives.css", "utf8")).toMatch(
    /\n {2}\.ui-button-label \{\s*grid-area: 1 \/ 1;/,
  );
});

it("keeps it a grid in the admin, whose .button rule sits in a higher layer", () => {
  expect(readFileSync("app/admin/shell.css", "utf8")).toMatch(
    /\n {2}\.admin-app \.ui-button\.ui-button \{\s*display: inline-grid;/,
  );
});
