import test from "node:test";
import assert from "node:assert/strict";
import { auditSource } from "../scripts/audit-i18n.mjs";

test("checks visible and accessible stylesheet content without flagging URL and punctuation tokens", () => {
  const css = `/* content: "Example"; */
    .divider::before { content: "or" / ""; }
    .flag::after { content: " (optional)"; }
    .icon::after { content: url("icon.svg") / "Contents"; }
    .link::after { content: " (" attr(href) ")"; }
    .counter::before { content: counter(section, upper-roman); }
    .localized::before { content: attr(data-method-divider) / ""; }`;
  assert.deepEqual(auditSource("sample.css", css), [
    { line: 2, kind: "css-content", value: "or" },
    { line: 3, kind: "css-content", value: " (optional)" },
    { line: 4, kind: "css-content", value: "Contents" },
  ]);
});

test("reports visible literal text, conditional statuses and template labels", () => {
  const source =
    '<div aria-label="Delivery"><td data-label="Price">{ok ? "Approved" : `Failed: ${reason}`}</td>{pending && "Checking…"}</div>';
  assert.deepEqual(
    auditSource("sample.tsx", source).map(({ value }) => value),
    ["Delivery", "Price", "Approved", "Failed: {{value}}", "Checking…"],
  );
});

test("permits named translations, brand names, authored data and wire identifiers", () => {
  const source =
    '<form action="/orders" method="post"><input name="buyer_id"/><p>{t("heading", {defaultValue: "Order"})}</p><Trans>Contact support</Trans><span>{user.note}</span><b>PLAYORA</b></form>';
  assert.deepEqual(auditSource("sample.tsx", source), []);
});

test("checks route descriptions and inline filter text while preserving authored metadata", () => {
  const source = `const meta = [
    {name: "description", content: "Browse the catalog"},
    {property: "og:description", content: article.summary},
    {name: "robots", content: "noindex,follow"}
  ];
  const fields = <Filters fields={[{key:"currency", label:t("currency"), help:"Enter the currency"}]}/>;`;
  assert.deepEqual(
    auditSource("routes.tsx", source).map(({ value }) => value),
    ["Browse the catalog", "Enter the currency"],
  );
});
