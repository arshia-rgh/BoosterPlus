import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Card #855: admin showed failed saves in plain white. One rule gives every
// plain error sentence the danger colour; notes, boxes and unsaved-changes
// prompts are alerts too, and keep their own colours (DESIGN §6.6).
it("shows errors in the danger colour on every site", () => {
  const css = readFileSync("app/ui/controls.css", "utf8").replace(
    /\/\*.*?\*\//gs,
    "",
  );
  expect(css).toMatch(
    /@layer primitives \{(?:(?!@layer).)*:where\(:is\(p, div\):not\(\[class\]\), \.ui-feedback\)\[role="alert"\] \{\s*color: var\(--danger\);\s*\}/s,
  );
  // Nothing wider: a bare [role="alert"] would also paint the prompts.
  expect(css).not.toMatch(/(?:^|[\s,(}])\[role="alert"\]/);
  // Alerts that a page's own colour would hide.
  for (const [file, rule] of [
    [
      readFileSync("app/support/conversation.css", "utf8"),
      /\.form-message \.message-bubble \[role="alert"\] \{\s*color: var\(--danger\);/,
    ],
    [
      readFileSync("app/admin/catalog-pages.css", "utf8"),
      /\.discount-hint\[role="alert"\] \{\s*color: var\(--danger\);/,
    ],
    [
      readFileSync("app/discounts/discounts.css", "utf8"),
      /\.discount-row\[data-state="error"\],\s*\.discount-panel\[role="alert"\] \{\s*color: var\(--danger\);/,
    ],
    [
      readFileSync("app/suppliers/routing-review.css", "utf8"),
      /\.routing-review-error \{[^}]*color: var\(--danger\);/,
    ],
    [
      readFileSync("app/fulfillment/progress-sessions.css", "utf8"),
      /\.assign-summary \{[^}]*color: var\(--danger\);/,
    ],
  ] as const)
    expect(file).toMatch(rule);
  // Boxes that show such a sentence, in the same layer.
  const feedback = readFileSync("app/ui/feedback.css", "utf8");
  expect(feedback).toMatch(
    /\.ui-region-error > p \{[^}]*color: var\(--text\);/,
  );
  expect(feedback).toMatch(
    /\.ui-panel-state\[data-kind="error"\] \.ui-feedback \{\s*color: var\(--text\);/,
  );
});
