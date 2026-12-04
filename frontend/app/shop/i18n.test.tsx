import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { createTranslator, loadResources } from "../i18n/runtime";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import { supplierProduct } from "../../tests/fixtures/supplier-shop/data";
import { PublishedPrice } from "./published-price";
import { SupplierFeedback } from "./supplier-delivery";
import { makeMessage } from "./messages";
import {
  belowCost,
  formatQuantity,
  quantityHint,
  usdDecimal,
  intervalLabel,
} from "./price-format";

const resources = {
  en: {
    shop: {
      publishedPrice: { forQuantity: "For quantity {{quantity}}" },
      supplierDelivery: { codeCopied: "Code {{number}} copied." },
      priceFormat: {
        quantityOpenSteps: "{{minimum}} or more, in steps of {{step}}",
      },
    },
  },
  fr: {
    shop: {
      publishedPrice: { forQuantity: "Pour une quantité de {{quantity}}" },
      supplierDelivery: { codeCopied: "Code {{number}} copié." },
      priceFormat: {
        quantityOpenSteps: "{{minimum}} ou plus, par pas de {{step}}",
      },
    },
  },
};
it.each(SUPPORTED_LOCALES)(
  "renders the actual %s shop catalog in initial HTML with exact supplier quantities",
  async (locale) => {
    const catalogs = await loadResources(locale, ["shop", "ui"]);
    const t = createTranslator(locale, catalogs, "shop");
    const product = supplierProduct("id");
    const before = structuredClone(product);
    const html = renderToString(
      <I18nProvider locale={locale} resources={catalogs}>
        <PublishedPrice product={product} detail />
      </I18nProvider>,
    );
    const document = new DOMParser().parseFromString(html, "text/html");
    expect(document.body.textContent).toContain(
      t("publishedPrice.forQuantity", {
        quantity: formatQuantity("0.5", locale),
      }),
    );
    expect(html).not.toContain("publishedPrice.");
    if (locale !== "en") expect(html).not.toContain("For quantity");
    expect(product).toEqual(before);
  },
);
it("selects Russian and Arabic duration forms without changing the interval", async () => {
  const ru = createTranslator(
    "ru",
    await loadResources("ru", ["shop"]),
    "shop",
  );
  const ar = createTranslator(
    "ar",
    await loadResources("ar", ["shop"]),
    "shop",
  );
  expect(intervalLabel(21, ru, "ru")).toBe("21 минута");
  expect(intervalLabel(22, ru, "ru")).toBe("22 минуты");
  expect(intervalLabel(25, ru, "ru")).toBe("25 минут");
  expect(intervalLabel(180, ar, "ar")).toBe(
    `${new Intl.NumberFormat("ar").format(3)} ساعات`,
  );
});
it("keeps all 18 supplier decimal places without changing exact cost comparisons", () => {
  const t = createTranslator("fr", resources, "shop");
  const source = "999999999999.123456789012345678";
  expect(usdDecimal(source, t, "fr").replace(/\s/g, "")).toBe(
    "999999999999,123456789012345678USD",
  );
  expect(formatQuantity(source, "fr").replace(/\s/g, "")).toBe(
    "999999999999,123456789012345678",
  );
  expect(usdDecimal("0.000000000000000001", t, "fr").replace(/\s/g, "")).toBe(
    "0,000000000000000001USD",
  );
  expect(formatQuantity("0.000000000000000001", "fr")).toBe(
    "0,000000000000000001",
  );
  expect(formatQuantity("001.0", "fr")).toBe("001.0");
  expect(belowCost("100", "1.000000000000000001")).toBe(true);
  expect(belowCost("100", "1.000000000000000000")).toBe(false);
  expect(source).toBe("999999999999.123456789012345678");
});
it("localizes a complete quantity rule while preserving canonical decimal limits", () => {
  const limits = {
    min: "0.000000000000000001",
    max: "0",
    step: "0.000000000000000001",
  };
  const before = structuredClone(limits);
  expect(
    quantityHint(
      limits.min,
      limits.max,
      limits.step,
      createTranslator("fr", resources, "shop"),
      "fr",
    ),
  ).toBe("0,000000000000000001 ou plus, par pas de 0,000000000000000001");
  expect(limits).toEqual(before);
});
it("renders the published supplier total and quantity in initial localized HTML", () => {
  const product = supplierProduct("id");
  const before = structuredClone(product);
  const html = renderToString(
    <I18nProvider locale="fr" resources={resources}>
      <PublishedPrice product={product} detail />
    </I18nProvider>,
  );
  expect(html).toContain("Pour une quantité de 0,5");
  expect(html.replace(/\s/g, "")).toContain("5,75");
  expect(product).toEqual(before);
});
it("changes a retained delivery notice language and digits without creating a new notice", () => {
  const notice = {
    text: makeMessage("shop:supplierDelivery.codeCopied", {
      defaultValue: "Code {{number}} copied.",
      number: 1234,
    }),
  };
  const view = render(
    <I18nProvider locale="en" resources={resources}>
      <SupplierFeedback notice={notice} ready />
    </I18nProvider>,
  );
  expect(screen.getByRole("status")).toHaveTextContent("Code 1,234 copied.");
  const status = screen.getByRole("status");
  status.focus();
  view.rerender(
    <I18nProvider locale="fr" resources={resources}>
      <SupplierFeedback notice={notice} ready />
    </I18nProvider>,
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    `Code ${new Intl.NumberFormat("fr").format(1234)} copié.`.replace(
      /\s/g,
      " ",
    ),
  );
  expect(document.activeElement).toBe(status);
  expect(notice.text.values?.number).toBe(1234);
});
