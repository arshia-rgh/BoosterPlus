import { localeDirection, type Locale } from "../i18n/locale";
import { usd } from "./model";

// A gain takes the formatter's own minus position, so both signs sit the same way in every script.
// Right to left, the signed figure is isolated left-to-right inside the plain amount, so it keeps
// the code-first order every other amount on the page has (DESIGN §2.4).
export const signedUSD = (value: string, locale: Locale = "en") => {
  const negative = BigInt(value) < 0n;
  if (localeDirection(locale) === "rtl" && value !== "0")
    return usd(negative ? value.slice(1) : value, locale).replace(
      // Latin, Arabic-Indic or Persian digits: the engine picks the locale's numbering.
      /[\d\u0660-\u0669\u06f0-\u06f9][\d\u0660-\u0669\u06f0-\u06f9.,\u00a0\u202f\u066b\u066c]*/,
      (run) => {
        const figure = run.trimEnd();
        return (
          "\u2066" +
          (negative ? "-" : "+") +
          figure +
          "\u2069" +
          run.slice(figure.length)
        );
      },
    );
  return BigInt(value) > 0n
    ? usd("-" + value, locale).replace(/[-\u2212]/, "+")
    : usd(value, locale);
};
