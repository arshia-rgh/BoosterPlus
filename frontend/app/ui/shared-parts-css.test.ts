import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Card #930: shared parts that differed from the approved pages.
const read = (file: string) =>
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- constant paths below
  readFileSync(`app/${file}`, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ");

it("draws storefront field labels at 14 px, after the rule for choices", () => {
  const css = read("ui/type-scale.css");
  const choices = css.indexOf(
    ".experience :is(.catalog-label, .catalog-input) label,",
  );
  const labels = css.indexOf(
    "> label:where(:not(.check, .catalog-check)) { font-size: var(--fs-small); font-weight: 500; }",
  );
  expect(choices).toBeGreaterThan(-1);
  expect(labels).toBeGreaterThan(choices);
  // A choice's own title and its search label name the field too.
  expect(css.slice(choices, labels)).toContain(
    "fieldset:is(.win-rate-preference, .catalog-choice-control) > legend,",
  );
  expect(css.slice(choices, labels)).toMatch(
    /\.win-rate-preference, \.catalog-choice-control \) $/,
  );
  // The division stepper names itself with a span, beside the stars' label.
  expect(read("catalog/rank-ladder.css")).toContain(
    ".rank-ladder-division-label { font-size: var(--fs-small); font-weight: 500; }",
  );
});

it("leaves no gap on a phone where an empty state only offers a draft", () => {
  expect(read("admin/shell.css")).toMatch(
    /@media \(width < 768px\) \{ [^@]*:where\(\.admin-body \.staff-empty\) > p:has\(> \[data-edit-entry\]:only-child\) \{ display: none; \}/,
  );
});

it.each([
  ["home/home.css", ".home-tile-label::before", "8px", "mark-sm"],
  ["catalog/game-band.css", ".game-tile-label .game-square", "8px", "mark-sm"],
  ["home/home.css", ".home-game-square", "10px", "mark"],
  ["ui/primitives/surfaces.css", ".ui-game-tag::before", "10px", "mark"],
  ["catalog/game-band.css", "} .game-square", "12px", "mark"],
])("keeps the game square of %s %s a square", (file, selector, size, token) => {
  const css = read(file);
  const rule = css.slice(css.indexOf(`${selector} {`) + selector.length);
  const body = rule.slice(0, rule.indexOf("}"));
  expect(body).toContain(`block-size: ${size};`);
  expect(body).toContain(`border-radius: var(--radius-${token});`);
});

it("gives only the small game squares a corner below 4 px", () => {
  const tokens = read("ui/tokens.css");
  expect(tokens).toContain("--radius-mark-sm: 2px; --radius-mark: 3px;");
  expect(tokens).toContain("--radius-xs: 4px;");
});

it("keeps each game's figure in view behind its heading", () => {
  const css = read("catalog/game-band.css");
  expect(css).toMatch(
    /:is\( \[data-game="mobile-legends"\], \[data-game="league-of-legends"\], \[data-game="wild-rift"\] \) > \.game-band-art img \{ object-position: 70% 10%; \}/,
  );
  expect(css).toMatch(
    /:is\(\[data-game="dota-2"\], \[data-game="valorant"\]\) > \.game-band-art img \{ object-position: 70% 35%; \}/,
  );
});

it("draws the staff breadcrumb as plain links with a slash", () => {
  const css = read("admin/shell.css");
  expect(css).toContain('.admin-breadcrumbs li + li::before { content: "/"');
  expect(css).toContain(
    ".admin-breadcrumbs a { color: var(--text-muted); text-decoration: none; }",
  );
});
