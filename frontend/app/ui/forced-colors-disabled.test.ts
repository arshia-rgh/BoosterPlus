import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const uncommented = (sheet: string) => sheet.replace(/\/\*[\s\S]*?\*\//g, "");

// Card #691: forced colors greys only native :disabled, and a busy Button is
// aria-disabled (#637), so the buttons' forced-colors block greys both.
it("greys busy and aria-disabled buttons in forced colors", () => {
  const sheet = uncommented(readFileSync("app/ui/controls.css", "utf8"));
  const blocks = [
    ...sheet.matchAll(/@media \(forced-colors: active\) \{([\s\S]*?)\n\}/g),
  ].map((match) => match[1] ?? "");
  const rule = blocks
    .map((block) =>
      /:is\(\.btn, \.ui-button, \.button\):is\(\s*:disabled,\s*\[aria-disabled="true"\]\s*\) \{([^}]*)\}/.exec(
        block,
      ),
    )
    .find(Boolean);
  expect(rule?.[1]).toMatch(/^\s*border-color: GrayText;/m);
  expect(rule?.[1]).toMatch(/^\s*color: GrayText;/m);
  expect(rule?.[1]).toMatch(/^\s*opacity: 1;/m);
});

// The two `:disabled`-only button rules also match aria-disabled now.
it("treats aria-disabled like disabled in the chat form and Pay card", () => {
  const forms = uncommented(
    readFileSync("app/support/forms/forms.css", "utf8"),
  );
  expect(forms).toContain(
    '.chat-form-dialog button:is(:disabled, [aria-disabled="true"]) {',
  );
  expect(forms).not.toMatch(/:hover:not\(:disabled\)/);
  expect(
    uncommented(readFileSync("app/orders/order-page.css", "utf8")),
  ).toContain(
    '.op-pay :is(.btn, .button):is(:disabled, [aria-disabled="true"]) {',
  );
});
