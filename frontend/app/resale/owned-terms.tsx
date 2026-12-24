import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { createFormatters } from "../i18n/format";
import english from "../i18n/locales/en/seller-buyer-terms.json";
import "./owned-terms.css";

const clauses = new Map<string, string>(
  Object.entries(english.clauses).map(([key, value]) => [value, key]),
);

/** A custom or historical clause is always shown exactly as recorded. */
export function AccountTerm({
  value,
  original = false,
}: {
  value: string;
  original?: boolean;
}) {
  const { t, locale } = useI18n("seller-buyer-terms");
  const key = clauses.get(value);
  if (!key || locale === "en") return <span dir="auto">{value}</span>;
  const translated = t(`clauses.${key}`, { defaultValue: value });
  return (
    <>
      {original && translated !== value && (
        <>
          <span className="quiet">
            {t("translation", { defaultValue: "Translation" })}
          </span>
          <br />
        </>
      )}
      <span dir="auto">{translated}</span>
      {original && translated !== value && (
        <span className="account-agreement-original">
          <span className="quiet">
            {t("original", { defaultValue: "Original wording" })}
          </span>
          <br />
          <span lang="en" dir="ltr">
            {value}
          </span>
        </span>
      )}
    </>
  );
}

type ConsentFigures = {
  consent_text: string;
  currency: string;
  network: string;
  asset_label?: string | undefined;
  if_approved: {
    base_minor: string;
    buyer_total_minor: string;
    net_minor: string;
    net_amount: string;
  };
};
/** Verify the stored sentence against its own pinned figures before translating. */
export function sellerConsentText(
  figures: ConsentFigures,
  t: Translator,
  locale: Locale,
): string {
  const { consent_text: original, if_approved: amounts } = figures;
  if (
    locale === "en" ||
    ![amounts.base_minor, amounts.buyer_total_minor, amounts.net_minor].every(
      (value) => /^[0-9]{1,19}$/.test(value),
    )
  )
    return original;
  const wallet = figures.currency === "usd" && figures.network === "wallet";
  const template = wallet ? english.consent.wallet : english.consent.crypto;
  const values = (language: Locale) => {
    const { formatMoney, formatDecimal } = createFormatters(language);
    return {
      base: formatMoney(amounts.base_minor, "USD"),
      total: formatMoney(amounts.buyer_total_minor, "USD"),
      net: formatMoney(amounts.net_minor, "USD"),
      quantity: formatDecimal(amounts.net_amount),
      asset: figures.asset_label ?? figures.currency.toUpperCase(),
    };
  };
  const sourceValues = new Map(Object.entries(values("en")));
  const expected = template.replace(
    /\{\{(base|total|net|quantity|asset)\}\}/g,
    (token, key: string) => sourceValues.get(key) ?? token,
  );
  if (expected !== original) return original;
  return t(`seller-buyer-terms:consent.${wallet ? "wallet" : "crypto"}`, {
    ...values(locale),
    defaultValue: template,
  });
}
