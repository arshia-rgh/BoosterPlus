import { expect, it } from "vitest";
import { createFormatters } from "../i18n/format";
import { createTranslator, loadResources } from "../i18n/runtime";
import { priceLineLabels, reviewDiscountLabel } from "./price-line-label";

const locale = "fr";
const t = createTranslator(locale, await loadResources(locale, ["ui"]));
const { formatMoney, formatNumber } = createFormatters(locale);

it("translates only the appended discount even when a quote author used the same key, wording and amount", () => {
  const lines = [
    { key: "scope", label: "Quoted scope", amount_minor: "1500" },
    { key: "discount", label: "Discount (10%)", amount_minor: "-100" },
    { key: "discount", label: "Discount (10%)", amount_minor: "-100" },
  ];
  const label = priceLineLabels(
    {
      lines,
      subtotal_minor: "1400",
      currency: "USD",
      price_adjustment: { percent_off: 10, amount_off_minor: "100" },
    },
    t,
    locale,
  );
  expect(lines.map(label)).toEqual([
    "Quoted scope",
    "Discount (10%)",
    `Réduction (${formatNumber(0.1, { style: "percent" })})`,
  ]);
});

it.each(["Discount", "Discount (0%)"])(
  "shows the below-one-percent threshold for saved positive savings labelled %s",
  (name) => {
    const lines = [{ key: "discount", label: name, amount_minor: "-1" }];
    const label = priceLineLabels(
      {
        lines,
        currency: "EUR",
        sale: { percent_off: 0, amount_off_minor: "1" },
      },
      t,
      locale,
    );
    expect(lines.map(label)).toEqual([
      `Réduction (<${formatNumber(0.01, { style: "percent" })})`,
    ]);
  },
);

it("recognizes the minimum only when the estimate's plan reserved that key", () => {
  const lines = [
    {
      key: "minimum_base",
      label: "Minimum base estimate",
      amount_minor: "110",
    },
  ];
  const estimate = { currency: "EUR", evaluator: "pricing-v1", lines };
  expect(
    lines.map(priceLineLabels(estimate, t, locale, { hasSurcharges: true })),
  ).toEqual(["Estimation de base minimale"]);
  expect(lines.map(priceLineLabels(estimate, t, locale))).toEqual([
    "Minimum base estimate",
  ]);
});

it("uses known quote-editor authorship and offers original wording only for an ambiguous saved scope row", () => {
  const lines = [{ key: "scope", label: "Quoted scope", amount_minor: "100" }];
  const source = { lines, subtotal_minor: "100", currency: "EUR" };
  expect(
    lines.map(priceLineLabels(source, t, locale, { quoteLinesAuthored: true })),
  ).toEqual(["Quoted scope"]);
  expect(
    lines.map(
      priceLineLabels(source, t, locale, { quoteLinesAuthored: false }),
    ),
  ).toEqual(["Prestation prévue au devis"]);
  expect(lines.map(priceLineLabels(source, t, locale))).toEqual([
    {
      text: "Prestation prévue au devis",
      original: "Quoted scope",
      originalLabel: "Libellé d’origine",
    },
  ]);
  expect(lines.map(priceLineLabels(source, createTranslator(), "en"))).toEqual([
    "Quoted scope",
  ]);
});

it("retains the precision of a fractional discount on its price line", () => {
  const lines = [
    { key: "discount", label: "Discount (12.5%)", amount_minor: "-125" },
  ];
  const source = {
    lines,
    currency: "USD",
    sale: { percent_off: 12.5, amount_off_minor: "125" },
  };
  expect(lines.map(priceLineLabels(source, t, locale))).toEqual([
    `Réduction (${formatNumber(0.125, { style: "percent", maximumFractionDigits: 1 })})`,
  ]);
});

it("translates agreement rows from the recorded account commission", () => {
  const lines = [
    { key: "account_base", label: "Account base price", amount_minor: "10000" },
    {
      key: "account_buyer_commission",
      label: "Buyer commission (5%)",
      amount_minor: "500",
    },
  ];
  const source = {
    lines,
    currency: "USD",
    account_price: { version: "account_commission_v1" },
  };
  expect(lines.map(priceLineLabels(source, t, locale))).toEqual([
    "Prix de base du compte",
    `Commission à la charge de l’acheteur (${formatNumber(0.05, { style: "percent" })})`,
  ]);
  expect(
    lines.map(priceLineLabels({ lines, currency: "USD" }, t, locale)),
  ).toEqual(lines.map((line) => line.label));
});

it("formats the fixed shop quantity and exact unit price and preserves an identically named supplier item", () => {
  const lines = [
    {
      key: "item",
      label: "3 × GBP 123456789012345.67",
      amount_minor: "37037036703703701",
    },
  ];
  const source = { lines, currency: "GBP" };
  expect(
    lines.map(priceLineLabels(source, t, locale, { fixedShop: true })),
  ).toEqual([`3 × ${formatMoney("12345678901234567", "GBP")}`]);
  expect(lines.map(priceLineLabels(source, t, locale))).toEqual([
    "3 × GBP 123456789012345.67",
  ]);
});

it("keeps the minus sign and percentage together in an Arabic purchase confirmation", async () => {
  const ar = createTranslator("ar", await loadResources("ar", ["ui"]));
  const percentage = createFormatters("ar").formatNumber(0.125, {
    style: "percent",
    maximumFractionDigits: 1,
  });
  const saving = { percent_off: 12.5, amount_off_minor: "125" };
  expect(reviewDiscountLabel(saving, ar, "ar")).toBe(
    `الخصم (\u2066−${percentage}\u2069)`,
  );
});

it("keeps a coupon code left-to-right inside the Arabic message", async () => {
  const ar = createTranslator("ar", await loadResources("ar", ["ui"]));
  const lines = [
    { key: "coupon", label: "Coupon SAVE-01", amount_minor: "-33" },
  ];
  const source = {
    lines,
    currency: "USD",
    discount: { code: "SAVE-01", amount_minor: "33" },
  };
  expect(lines.map(priceLineLabels(source, ar, "ar"))).toEqual([
    "قسيمة الخصم \u2066SAVE-01\u2069",
  ]);
  expect(
    lines.map(priceLineLabels({ lines, currency: "USD" }, ar, "ar")),
  ).toEqual(["Coupon SAVE-01"]);
});
