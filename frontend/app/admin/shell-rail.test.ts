import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Release readiness (docs/redesign/10-release-readiness.md, A-1): at 1024 px
// and wider the staff links scrolled underneath a sticky "Collapse sidebar"
// bar, which covered a link at every scroll position (axe target-size, WCAG
// 2.4.11). The links now scroll inside the nav and the bar sits below it.
describe("admin rail at 1024 px and wider", () => {
  // Relative to the frontend root, where Vitest runs.
  const css = readFileSync("app/admin/shell.css", "utf8");
  const wide = css.slice(css.indexOf("@media (min-width: 1024px) {"));
  const rule = (selector: string) => {
    const start = wide.indexOf(`${selector} {`);
    expect(start).toBeGreaterThan(-1);
    return wide.slice(start, wide.indexOf("}", start));
  };

  it("does not overlay the collapse bar on the links", () => {
    expect(rule(".admin-collapse-bar")).not.toMatch(/position:\s*sticky/);
  });

  it("scrolls the links inside the nav", () => {
    expect(rule(".admin-sidebar .admin-rail-nav")).toMatch(
      /overflow-y:\s*auto/,
    );
    expect(rule(".admin-sidebar .admin-rail-nav")).toMatch(
      /min-block-size:\s*0/,
    );
  });
});
