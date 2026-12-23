import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const flat = (css: string) =>
  css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
const controls = flat(readFileSync("app/ui/controls.css", "utf8"));
const keyframes = (name: string) =>
  controls.split(`@keyframes ${name} { to { `)[1]?.split(" }")[0];

it("gives every locked field one look, after a wait", () => {
  expect(readFileSync("app/ui/tokens.css", "utf8")).toContain(
    "--lock: 0s 400ms forwards;",
  );
  // No custom property here: WebKit would then keep the old edge.
  expect(keyframes("lock-field")).toBe(
    "border-color: var(--line-strong); background-color: transparent; box-shadow: none; color: var(--text-muted); -webkit-text-fill-color: var(--text-muted); resize: none;",
  );
  expect(keyframes("lock-autofill")).toBe("background-clip: text;");
  expect(keyframes("lock-example")).toBe(
    "color: transparent; -webkit-text-fill-color: transparent;",
  );
  for (const rule of [
    ':is( input:not([type="checkbox"], [type="radio"], [type="range"]), select, textarea ):disabled { opacity: 1; cursor: not-allowed; animation: lock-field var(--lock); }',
    'input[type="file"]:disabled::file-selector-button { cursor: not-allowed; animation: lock-field var(--lock); }',
    ":is(input, textarea):disabled:autofill { animation-name: lock-field, lock-autofill; }",
    ":is(input, textarea):disabled::placeholder { animation: lock-example var(--lock); }",
    // Every date part, or WebKit greys the missing one to 2.2:1.
    "input:disabled::-webkit-datetime-edit, input:disabled::-webkit-datetime-edit-fields-wrapper, input:disabled::-webkit-datetime-edit-text, input:disabled::-webkit-datetime-edit-year-field, input:disabled::-webkit-datetime-edit-month-field, input:disabled::-webkit-datetime-edit-day-field, input:disabled::-webkit-datetime-edit-hour-field, input:disabled::-webkit-datetime-edit-minute-field, input:disabled::-webkit-datetime-edit-ampm-field { color: inherit; }",
  ])
    expect(controls).toContain(rule);
  expect(controls.split("@media (forced-colors: active) {")[1]).toContain(
    'input:not([type="checkbox"], [type="radio"], [type="range"]):disabled { border-color: GrayText; color: GrayText; animation: none; }',
  );
  // The message box draws the field around its textarea.
  expect(keyframes("lock-composer")).toBe(
    "background-color: transparent; box-shadow: inset 0 0 0 1px var(--line-strong);",
  );
  expect(flat(readFileSync("app/support/conversation.css", "utf8"))).toContain(
    ".composer-box:has(> textarea:disabled) { animation: lock-composer var(--lock); }",
  );
});

it("lets choices in a locked form wait, and a single one change at once", () => {
  for (const css of [
    controls,
    readFileSync("app/ui/primitives/switch.css", "utf8"),
    readFileSync("app/catalog/choice-cards.css", "utf8"),
    readFileSync("app/catalog/rank-ladder.css", "utf8"),
    readFileSync("app/identity/action-verification.css", "utf8"),
    readFileSync("app/discounts/discounts.css", "utf8"),
    readFileSync("app/home/home.css", "utf8"),
  ])
    expect(css).toMatch(/opacity: var\(--lock-fade, 0\.\d+\);/);
  expect(keyframes("lock-fade")).toBe("--lock-fade: initial;");
  expect(keyframes("lock-words")).toBe("color: var(--text-muted);");
  for (const rule of [
    ":is(fieldset, .switch):disabled, .rank-ladder[data-disabled], :is(.check, .catalog-check, .sign-in-consent label) > input:disabled { --lock-fade: 1; animation: lock-fade var(--lock); }",
    ':has(> input:is([type="checkbox"], [type="radio"]):disabled) { animation: lock-words var(--lock); }',
    ":is(.segmented-control > button, .ui-chip, .seller-discount-chip):disabled { opacity: var(--lock-fade, 0.45); cursor: not-allowed; }",
    ":where(label:has(> input[disabled]), :is(input, button)[disabled]) { --lock-fade: initial; }",
    "label:not(.check, .catalog-check, .sign-in-consent label):has( > input[disabled] ) { animation-delay: 0s; }",
  ])
    expect(controls).toContain(rule);
  // Rank tiles change with the rest of the form: their opacity never fades.
  for (const rule of [
    ...flat(readFileSync("app/catalog/rank-ladder.css", "utf8")).split(
      ".rank-ladder-stop {",
    ),
    ...flat(readFileSync("app/home/home.css", "utf8")).split(".home-rank {"),
  ])
    expect(rule.split("}")[0]).not.toMatch(/[ ,]opacity var\(/);
  // An unavailable rank looks the same however long the form is locked.
  expect(flat(readFileSync("app/catalog/rank-ladder.css", "utf8"))).toContain(
    ".rank-ladder-stop[data-off] { --lock-fade: 0.38; opacity: 0.38; }",
  );
});
