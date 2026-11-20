import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import { I18nProvider } from "../i18n/provider";
import { loadResources, createTranslator } from "../i18n/runtime";
import { createFormatters } from "../i18n/format";
import en from "../i18n/locales/en/seller-buyer-terms.json";
import { AccountTerm, sellerConsentText } from "./owned-terms";

it.each(SUPPORTED_LOCALES)(
  "preserves agreed and custom wording while presenting current defaults in %s",
  async (locale) => {
    const resources = await loadResources(locale, ["seller-buyer-terms"]);
    const t = createTranslator(locale, resources);
    const wording = en.clauses.buyerSaleTerms;
    const custom = wording + " Custom condition.";
    render(
      <I18nProvider locale={locale} resources={resources}>
        <AccountTerm value={wording} original />
        <AccountTerm value={custom} />
      </I18nProvider>,
    );
    expect(screen.getByText(wording)).toBeInTheDocument();
    expect(screen.getByText(custom)).toBeInTheDocument();
    if (locale !== "en")
      expect(
        screen.getByText(t("seller-buyer-terms:clauses.buyerSaleTerms")),
      ).toBeVisible();
    const consent =
      "I agree to sell this account for USD 100.00 (buyers pay USD 105.00) and receive USD 90.00 (0.000000000000000123 USDT on BNB Smart Chain (BEP20)) after commission if PLAYORA approves.";
    const figures = {
      consent_text: consent,
      currency: "usdtbsc",
      network: "bsc",
      asset_label: "USDT on BNB Smart Chain (BEP20)",
      if_approved: {
        base_minor: "10000",
        buyer_total_minor: "10500",
        net_minor: "9000",
        net_amount: "0.000000000000000123",
      },
    };
    const result = sellerConsentText(figures, t, locale);
    expect(result).toContain(
      createFormatters(locale).formatDecimal(figures.if_approved.net_amount),
    );
    expect(result).toContain(figures.asset_label);
    if (locale !== "en") expect(result).not.toBe(consent);
    expect(
      sellerConsentText(
        { ...figures, consent_text: consent + " Revised." },
        t,
        locale,
      ),
    ).toBe(consent + " Revised.");
    expect(figures.consent_text).toBe(consent);
  },
);
