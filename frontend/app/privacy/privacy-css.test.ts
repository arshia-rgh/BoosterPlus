import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Comments stripped, so a commented-out declaration doesn't count.
const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const privacy = strip(readFileSync("app/privacy/privacy.css", "utf8"));
const settings = strip(
  readFileSync("app/identity/account-settings.css", "utf8"),
);
const signIn = strip(readFileSync("app/identity/sign-in.css", "utf8"));

// Card #564. jsdom has no layout: these only keep the rules in place.
it("keeps an icon beside its words in privacy notes and the staff status", () => {
  expect(privacy).toMatch(
    /\.privacy-card \.ui-note\s*\{[^}]*flex-wrap:\s*nowrap;/,
  );
  expect(settings).toMatch(
    /\.settings-status\[data-rule\]\s*\{[^}]*flex-wrap:\s*nowrap;/,
  );
  expect(settings).toMatch(
    /\.settings-status,\s*\.settings-google\s*\{[^}]*flex-wrap:\s*wrap;/,
  );
});

it("lets a long status wrap instead of widening the page or its card", () => {
  const narrow = privacy.split("@media not (min-width: 1280px)")[1];
  expect(narrow).toMatch(
    /\.privacy-table td > \.list-pill\s*\{[^}]*white-space:\s*normal;/,
  );
  expect(privacy).toMatch(
    /\.privacy-rail-item > \.list-pill,\s*\.privacy-facts \.list-pill\s*\{[^}]*white-space:\s*normal;/,
  );
});

it("keeps the cancel dialog out of its table cell's text rules", () => {
  expect(privacy).toMatch(
    /\.privacy-dialog\s*\{[^}]*text-align:\s*start;[^}]*white-space:\s*normal;/,
  );
});

it("drops Show reference below its label when both don't fit", () => {
  expect(settings).toMatch(
    /\.settings-reference > \.settings-row-text\s*\{[^}]*flex-basis:\s*max-content;/,
  );
  expect(settings).toMatch(
    /\.settings-reference \.settings-mono\s*\{\s*inline-size:\s*0;/,
  );
  expect(settings).not.toMatch(
    /\.settings-reference\s*\{[^}]*flex-wrap:\s*nowrap;/,
  );
});

it("stacks dialog actions full width on phones", () => {
  const phone = "@media not (min-width: 480px)";
  expect(settings.split(phone).slice(1).join()).toMatch(
    /\.settings-dialog-actions > \*,[^{]*\{[^}]*flex:\s*1 1 100%;/,
  );
  expect(privacy.split(phone)[1]).toMatch(
    /\.privacy-dialog fieldset \.ui-button\s*\{[^}]*flex:\s*1 1 100%;/,
  );
});

it("puts a row action's error under its button, in the danger colour", () => {
  const row = ":is(.settings-session, .settings-table, .ui-note)";
  const start = settings.indexOf(row);
  const rules = settings.slice(
    start,
    settings.indexOf("}", settings.lastIndexOf(row)),
  );
  expect(rules).not.toMatch(/nowrap/);
  expect(rules).toMatch(/> \.ui-feedback\s*\{[^}]*flex-basis:\s*100%;/);
  expect(signIn).toMatch(
    /\.admin-app \.identity-page :is\(\[role="alert"\], \.field-error\)\s*\{[^}]*color:\s*var\(--danger\);/,
  );
  expect(privacy).toMatch(
    /\.privacy-card \.ui-feedback\[data-kind="error"\]\s*\{[^}]*color:\s*var\(--danger\);/,
  );
});

it("gives the sign-in footer's links a full hit area", () => {
  expect(signIn).toMatch(
    /\.sign-in-footer > a\s*\{[^}]*min-block-size:\s*24px;/,
  );
  expect(signIn).toMatch(
    /pointer: coarse\)\s*\{\s*\.sign-in-footer > a\s*\{[^}]*min-block-size:\s*44px;/,
  );
});

it("lets the cancel button's label wrap below 1280 px", () => {
  expect(privacy.split("@media not (min-width: 1280px)")[1]).toMatch(
    /\.privacy-table-action > \.ui-button,\s*\.privacy-table-action > \.ui-button > \.ui-button-label\s*\{[^}]*white-space:\s*normal;/,
  );
  // The row's dialog sits in the same cell, so no rule may reach into it.
  expect(privacy).not.toMatch(/\.privacy-table-action (?!>)[^{]*\.ui-button/);
});

it("keeps a dialog's confirm level with Cancel", () => {
  expect(settings).toMatch(
    /\.settings-dialog-actions \.identity-session-action > fieldset\s*\{\s*padding:\s*0;\s*\}\s*\.settings-dialog-actions \.identity-session-action \.ui-button\s*\{\s*margin:\s*0;/,
  );
});

it("gives a phone's session error the whole row", () => {
  expect(settings).toMatch(
    /@media not \(min-width: 480px\)\s*\{\s*\.settings-session > \.identity-session-action\s*\{[^}]*flex-basis:\s*100%;[^}]*\}[^}]*\.ui-button\s*\{\s*flex-grow:\s*0;/,
  );
});

it("drops the busy label's room only while the countdown runs", () => {
  expect(signIn).toMatch(
    /\[data-variant="text"\]:where\(:disabled\)\s*> \.ui-button-busy\s*\{[^}]*inline-size:\s*0;/,
  );
});

it("keeps the recovery timers' digits even, so the row never rewraps", () => {
  expect(signIn).toMatch(
    /\[role="timer"\],\s*\.recovery-code \.identity-resend-row button\s*\{\s*font-variant-numeric:\s*tabular-nums;/,
  );
});

it("brightens every sign-in text link under the pointer", () => {
  const hover =
    signIn.match(/([^{}]*):hover[^{}]*\{\s*color:\s*var\(--action-hover\);/g) ??
    [];
  for (const link of [
    ".sign-in-consent a",
    ".sign-in-footer > a",
    ".email-recovery-trigger",
    ".sign-in-panel .disclosure-trigger",
    ".auth-recovery-help > .disclosure-trigger",
    ".identity-resend-row .account-text-action",
    ".sign-in-switch",
  ])
    expect(hover.join()).toContain(link);
});

it("keeps the quiet resend's styles off other buttons", () => {
  const resend = signIn.match(
    /\.identity-resend-row\s+(\.(ui-)?button|\[)[^{]*/g,
  );
  expect(resend).toHaveLength(5);
  for (const selector of resend ?? [])
    expect(selector).toContain('[data-variant="text"]');
  expect(signIn).toMatch(
    /\.sign-in-footer \.email-recovery-dialog\s*\{[^}]*font-size:\s*var\(--fs-body\);/,
  );
});

it("shows the Google sign-in error in the danger colour", () => {
  expect(signIn).toMatch(
    /\.sign-in-panel > p\[role="alert"\]\s*\{[^}]*color:\s*var\(--danger\);/,
  );
});

it("keeps the large size's padding on settings buttons", () => {
  expect(settings).toMatch(
    /\.settings \.ui-button\[data-size="lg"\]\s*\{[^}]*padding-inline:\s*var\(--space-6\);/,
  );
});
