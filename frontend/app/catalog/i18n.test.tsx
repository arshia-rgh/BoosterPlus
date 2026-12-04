import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { createTranslator, loadResources } from "../i18n/runtime";
import { SUPPORTED_LOCALES, type Locale } from "../i18n/locale";
import { HeroFigures } from "./catalog-snapshot";
import { endLabel, relativeEnd } from "./featured-time";
import { couponOutcome } from "./dynamic-form";
import { price, type Estimate } from "./model";
import { formatWinRate } from "./win-rate";
import WinRateInput from "./win-rate-input";

it("uses language-specific deadline plurals without changing the remaining time", async () => {
  const ar = createTranslator(
    "ar",
    await loadResources("ar", ["catalog"]),
    "catalog",
  );
  const ru = createTranslator(
    "ru",
    await loadResources("ru", ["catalog"]),
    "catalog",
  );
  expect(endLabel({ unit: "day", count: 2 }, false, ar)).toBe(
    "ينتهي خلال يومين",
  );
  expect(endLabel({ unit: "day", count: 3 }, false, ar)).toBe(
    `ينتهي خلال ${new Intl.NumberFormat("ar").format(3)} أيام`,
  );
  expect(endLabel({ unit: "minute", count: 21 }, false, ru)).toBe(
    "Закончится через 21 минуту",
  );
  expect(endLabel({ unit: "minute", count: 22 }, false, ru)).toBe(
    "Закончится через 22 минуты",
  );
  expect(endLabel({ unit: "minute", count: 25 }, false, ru)).toBe(
    "Закончится через 25 минут",
  );
  expect(
    relativeEnd("2026-11-15T01:00:00Z", Date.parse("2026-11-13T00:00:00Z")),
  ).toEqual({ unit: "day", count: 2 });
});

it.each(SUPPORTED_LOCALES)(
  "renders complete catalog messages in initial %s HTML",
  async (locale: Locale) => {
    const resources = await loadResources(locale, ["catalog"]);
    const t = createTranslator(locale, resources, "catalog");
    const html = renderToString(
      <I18nProvider locale={locale} resources={resources}>
        <HeroFigures
          figures={{
            offer_floor: 100,
            support_24_7: true,
            services: [],
            activity: undefined,
            as_of: "2026-11-13T00:00:00Z",
            stale_at: "2026-11-14T00:00:00Z",
            region_examples: [],
          }}
        />
      </I18nProvider>,
    );
    expect(html).toContain(t("catalogSnapshot.support24HoursADaySevenDays"));
    expect(html).toContain("<b>");
    expect(html).not.toContain("catalogSnapshot.");
    if (locale !== "en") expect(html).not.toContain("Support 24 hours a day");
  },
);

function WinRateDraft() {
  const [value, setValue] = useState<string | undefined>("range:50.5:80");
  return (
    <>
      <WinRateInput
        id="local-rate"
        label="Request"
        value={value ?? ""}
        change={setValue}
      />
      <output aria-label="canonical request">{value}</output>
    </>
  );
}

it("changes form language without losing focus or rewriting canonical answers", async () => {
  const resources = await loadResources("fr", ["catalog"]);
  const arabic = await loadResources("ar", ["catalog"]);
  const view = render(
    <I18nProvider locale="fr" resources={resources}>
      <WinRateDraft />
    </I18nProvider>,
  );
  const lower = screen.getByLabelText("Taux de victoire inférieur (%)");
  lower.focus();
  fireEvent.change(lower, { target: { value: "60.5" } });
  view.rerender(
    <I18nProvider locale="ar" resources={arabic}>
      <WinRateDraft />
    </I18nProvider>,
  );
  expect(screen.getByLabelText("الحد الأدنى لنسبة الفوز (%)")).toBe(lower);
  expect(lower).toHaveFocus();
  expect(lower).toHaveValue("60.5");
  expect(screen.getByLabelText("canonical request")).toHaveTextContent(
    "range:60.5:80",
  );
  fireEvent.change(lower, { target: { value: "90" } });
  fireEvent.blur(lower);
  expect(
    screen.getByLabelText("الحد الأعلى لنسبة الفوز (%)"),
  ).toHaveAccessibleDescription(/أكبر من الحد الأدنى/);
});

it("localizes public price and coupon presentation while retaining exact authoritative values", async () => {
  const t = createTranslator(
    "fr",
    await loadResources("fr", ["catalog"]),
    "catalog",
  );
  expect(
    price({ amount_minor: "123456789012", currency: "USD" }, t, "fr"),
  ).toContain("1 234 567 890,12");
  expect(price({ amount_minor: "0", currency: "USD" }, t, "fr")).toBe(
    "Prix en attente de vérification",
  );
  const estimate = {
    coupon_outcome: "discount_better",
    sale: { percent_off: 25 },
  } as Estimate;
  expect(couponOutcome(estimate, "CODE-1", 10, t, "fr")).toContain("25");
  expect(couponOutcome(estimate, "CODE-1", 10, t, "fr")).toContain(
    "CODE-1 n’a donc pas été utilisé",
  );
  expect(estimate.sale?.percent_off).toBe(25);
  expect(formatWinRate("above:50.5", t, "fr")).toBe("Au-dessus de 50,5 %");
});
