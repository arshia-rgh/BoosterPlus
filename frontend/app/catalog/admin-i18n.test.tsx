import { useState } from "react";
import { renderToString } from "react-dom/server";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { loadRequestI18n } from "../i18n/request.server";
import { createTranslator, loadResources } from "../i18n/runtime";
import { SUPPORTED_LOCALES, type Locale } from "../i18n/locale";
import { emptyConfiguration, serviceSchema } from "./model";
import MoneyInput, { formatRuleAmount } from "./money-input";
import DeliveryEditor from "./delivery-editor";
import { PricingEditor } from "./pricing-editor";
import { couponIssues } from "./coupon-validation";
import {
  agreedDeliveryClock,
  agreedDeliveryClockText,
  withDeliveryHours,
} from "./delivery-hours";
import { Text } from "./controls";
import { History } from "./admin";

const service = serviceSchema.parse({
  key: "boost",
  name: "Authored service",
  description: "",
  evaluator: "manual-review-v1",
  fields: [],
  rules: [],
});

it.each(SUPPORTED_LOCALES)(
  "renders catalog authoring instructions in initial %s HTML",
  async (locale: Locale) => {
    const resources = await loadResources(locale, ["catalog", "catalogAdmin"]);
    const t = createTranslator(locale, resources, "catalogAdmin");
    const html = renderToString(
      <I18nProvider locale={locale} resources={resources}>
        <DeliveryEditor service={service} change={() => undefined} />
        <PricingEditor
          service={service}
          config={emptyConfiguration("Authored game")}
          change={() => undefined}
        />
      </I18nProvider>,
    );
    expect(html).toContain(t("deliveryEditor.operationalDeliveryRules"));
    expect(html).toContain(t("pricingEditor.priceEstimates"));
    expect(html).not.toContain("deliveryEditor.");
    if (locale !== "en")
      expect(html).not.toContain("Operational delivery rules");
  },
);

function DraftMoney() {
  const [value, setValue] = useState("12345.123456");
  return (
    <>
      <MoneyInput
        name="amount"
        label="Authored label"
        currency="USD"
        value={value}
        change={setValue}
      />
      <output aria-label="saved minor value">{value}</output>
    </>
  );
}

it("preserves canonical fractional amounts, focus and invalid drafts while switching to Arabic", async () => {
  const { resources: fr } = await loadRequestI18n(
    new Request("https://playora.test/fr/account/wallet"),
  );
  const { resources: ar } = await loadRequestI18n(
    new Request("https://playora.test/ar/account/wallet"),
  );
  expect(ar.ar).not.toHaveProperty("catalogAdmin");
  const view = render(
    <I18nProvider locale="fr" resources={fr}>
      <DraftMoney />
    </I18nProvider>,
  );
  const input = screen.getByRole("textbox", { name: "Authored label (USD)" });
  expect(input).toHaveValue("123.45123456");
  input.focus();
  fireEvent.change(input, { target: { value: "0.00000001" } });
  expect(screen.getByLabelText("saved minor value")).toHaveTextContent(
    "0.000001",
  );
  view.rerender(
    <I18nProvider locale="ar" resources={ar}>
      <DraftMoney />
    </I18nProvider>,
  );
  expect(screen.getByRole("textbox", { name: "Authored label (USD)" })).toBe(
    input,
  );
  expect(input).toHaveFocus();
  expect(input).toHaveValue("0.00000001");
  fireEvent.change(input, { target: { value: "1," } });
  expect(input).toHaveValue("1,");
  expect(input).toHaveAccessibleDescription(/أدخل مبلغًا غير سالب/);
  expect(screen.getByLabelText("saved minor value")).toBeEmptyDOMElement();
});

it("formats fractional minor rule amounts without rounding or parsing through binary floating point", () => {
  expect(formatRuleAmount("999999999999.999999", "USD", "fr")).toBe(
    "9 999 999 999,99999999 USD",
  );
  expect(formatRuleAmount("0.000001", "USD", "fr")).toBe("0,00000001 USD");
  expect(formatRuleAmount("0", "USD", "fr")).toBe("0,00 USD");
  expect(formatRuleAmount("12345.123456", "USD", "en")).toBe(
    "USD 123.45123456",
  );
  expect(formatRuleAmount("12345.123456", "", "ar")).toBe(" 123.45123456");
});

it("translates delivery templates explicitly without changing timing identifiers or limits", async () => {
  const t = createTranslator(
    "ja",
    await loadResources("ja", ["catalog", "catalogAdmin"]),
    "catalogAdmin",
  );
  const english = withDeliveryHours(service);
  const translated = withDeliveryHours(service, t);
  expect(translated.delivery_request).toEqual(english.delivery_request);
  expect(
    translated.fields?.map(
      ({ key, min, max, step, type, stage, required }) => ({
        key,
        min,
        max,
        step,
        type,
        stage,
        required,
      }),
    ),
  ).toEqual(
    english.fields?.map(({ key, min, max, step, type, stage, required }) => ({
      key,
      min,
      max,
      step,
      type,
      stage,
      required,
    })),
  );
  expect(translated.fields?.[0]?.label).toBe("最小納品時間");
  expect(translated.fields?.[0]?.help).not.toContain("Requested elapsed hours");
  expect(translated.rules?.[0]?.message).toContain("最大納品時間");
  expect(agreedDeliveryClockText(t)).not.toBe(agreedDeliveryClock);
  expect(service.fields).toEqual([]);
});

it("keeps coupon validation decisions and source values identical across languages", async () => {
  const coupon = {
    code: "bad code",
    name: "",
    enabled: false,
    kind: "percentage",
    value: "100.1",
    currency: "USD",
    starts_at: "2026-10-08T00:00:00Z",
    ends_at: "2026-10-07T00:00:00Z",
    minimum_subtotal: "0",
    maximum_discount: "",
    global_limit: 0,
    customer_limit: 1,
    games: [],
    services: ["rank_boost"],
    packages: [],
    categories: ["boosting"],
  };
  const before = JSON.stringify(coupon);
  const english = couponIssues(coupon);
  const ru = createTranslator(
    "ru",
    await loadResources("ru", ["catalogAdmin"]),
    "catalogAdmin",
  );
  const translated = couponIssues(coupon, ru);
  expect(translated.map(({ path }) => path)).toEqual(
    english.map(({ path }) => path),
  );
  expect(translated[0]?.message).toContain("Используйте");
  expect(translated.map(({ message }) => message)).not.toEqual(
    english.map(({ message }) => message),
  );
  expect(JSON.stringify(coupon)).toBe(before);
});

it("keeps explicit protocol input direction through both shared text controls", () => {
  render(
    <div dir="rtl">
      <Text
        dir="ltr"
        label="Address"
        value="0xabc123"
        change={() => undefined}
      />
      <Text
        dir="ltr"
        multiline
        label="Memo"
        value="ABC-12"
        change={() => undefined}
      />
    </div>,
  );
  expect(screen.getByLabelText("Address")).toHaveAttribute("dir", "ltr");
  expect(screen.getByLabelText("Memo")).toHaveAttribute("dir", "ltr");
});

it.each(SUPPORTED_LOCALES)(
  "names the release time zone through the formatter in %s (#652)",
  async (locale: Locale) => {
    const resources = await loadResources(locale, ["catalogAdmin"]);
    const t = createTranslator(locale, resources, "catalogAdmin");
    render(
      <I18nProvider locale={locale} resources={resources}>
        <History
          entries={[
            {
              id: "release-3",
              game_id: "game",
              slug: "synthetic-game",
              version: 3,
              paused: false,
              created_at: "2026-12-10T14:05:00Z",
              configuration: emptyConfiguration("Synthetic game"),
            },
          ]}
          more={() => undefined}
          busy={false}
          hasMore={false}
        />
      </I18nProvider>,
    );
    const parts = new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: "UTC",
      timeZoneName: "short",
    }).formatToParts(new Date("2026-12-10T14:05:00Z"));
    expect(parts.some((part) => part.type === "timeZoneName")).toBe(true);
    // ICU versions differ in the literals between fields (spaces, marks), so
    // check the message around the date and each field, not one exact string.
    const [before = "", after = ""] = t("admin.releaseSummary", {
      version: new Intl.NumberFormat(locale).format(3),
      date: "\u0001",
    }).split("\u0001");
    const summary =
      document.querySelector(".coupon-history-head > span")?.textContent ?? "";
    expect(summary.startsWith(before)).toBe(true);
    expect(summary.endsWith(after)).toBe(true);
    for (const part of parts)
      if (part.type !== "literal") expect(summary).toContain(part.value);
    // The old date: a locale's dateStyle with " UTC" glued on in English.
    const glued =
      new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
        hourCycle: "h23",
        timeZone: "UTC",
      }).format(new Date("2026-12-10T14:05:00Z")) + " UTC";
    if (glued !== parts.map((part) => part.value).join(""))
      expect(summary).not.toContain(glued);
    if (locale === "en")
      expect(
        screen.getByText("Release 3 · Dec 10, 2026, 14:05 UTC"),
      ).toBeInTheDocument();
    // Chinese names the zone before the time: no "UTC" glued on the end.
    if (locale === "zh-Hans")
      expect(screen.getByText(/UTC\s*14:05/u)).toBeInTheDocument();
  },
);
