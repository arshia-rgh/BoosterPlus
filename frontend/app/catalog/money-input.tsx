import { useI18n } from "../i18n/provider";
import { useState } from "react";
import { Text } from "./controls";
import type { Locale } from "../i18n/locale";

function decimalParts(
  value: string,
  wholeLimit: number,
  fractionLimit: number,
) {
  if (value.length > wholeLimit + fractionLimit + 1) return null;
  const parts = value.split(".");
  const whole = parts[0] ?? "",
    fraction = parts[1] ?? "";
  if (
    parts.length > 2 ||
    whole.length > wholeLimit ||
    !/^(0|[1-9][0-9]*)$/.test(whole) ||
    fraction.length > fractionLimit ||
    (parts.length === 2 && !/^[0-9]+$/.test(fraction))
  )
    return null;
  return { whole, fraction };
}

/** USD/EUR/GBP use two decimal places. Never round intermediate rule amounts. */
export function majorToMinor(value: string, precision = 8): string | null {
  const parts = decimalParts(value, 10, precision);
  if (!parts) return null;
  const { whole, fraction } = parts;
  const cents = (
    BigInt(whole) * 100n +
    BigInt(fraction.padEnd(2, "0").slice(0, 2))
  ).toString();
  const remainder = fraction.slice(2).replace(/0+$/, "");
  return cents + (remainder ? "." + remainder : "");
}

export function minorToMajor(value: string): string {
  const parts = decimalParts(value, 12, 6);
  if (!parts) return value;
  const { whole, fraction } = parts;
  const padded = whole.padStart(3, "0");
  const decimals = (padded.slice(-2) + fraction)
    .replace(/0+$/, "")
    .padEnd(2, "0");
  return padded.slice(0, -2) + "." + decimals;
}

/** Display fractional rule prices exactly; integer order amounts use the shared formatter. */
export function formatRuleAmount(
  value: string,
  currency: string,
  locale: Locale = "en",
) {
  const major = minorToMajor(value);
  if (locale === "en" || !/^[A-Z]{3}$/.test(currency))
    return `${currency} ${major}`;
  const match = /^(\d+)\.(\d+)$/.exec(major);
  if (!match) return `${currency} ${major}`;
  const digits = new Intl.NumberFormat(locale, { useGrouping: false });
  const fraction = (match[2] ?? "").replace(/\d/g, (digit) =>
    digits.format(BigInt(digit)),
  );
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: "code",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .formatToParts(BigInt(match[1] ?? "0"))
    .map((part) => (part.type === "fraction" ? fraction : part.value))
    .join("");
}

export default function MoneyInput({
  name,
  label,
  currency,
  value,
  change,
  precision = 8,
  help,
  error,
}: {
  name: string;
  label: string;
  currency: string;
  value: string;
  change: (value: string) => void;
  precision?: number;
  help?: string | undefined;
  /** A caller's own check on the amount, shown under the field. */
  error?: string | undefined;
}) {
  const { t } = useI18n("ui");
  const [draft, setDraft] = useState({ value, text: minorToMajor(value) });
  if (value !== draft.value) setDraft({ value, text: minorToMajor(value) });
  const invalid =
    draft.text !== "" && majorToMinor(draft.text, precision) === null;
  return (
    <Text
      name={name}
      label={t("moneyInput.currencyLabel", {
        defaultValue: "{{label}} ({{currency}})",
        label,
        currency:
          currency ||
          t("moneyInput.chooseCurrency", { defaultValue: "choose currency" }),
      })}
      value={draft.text}
      inputMode="decimal"
      help={
        help ??
        (precision === 2
          ? t("moneyInput.enterAnAmountSuchAs1250", {
              defaultValue: "Enter an amount such as 12.50.",
            })
          : t("moneyInput.enterAnAmountSuchAs1250Extra", {
              defaultValue:
                "Enter an amount such as 12.50. Extra decimal places are preserved for exact pricing calculations.",
            }))
      }
      error={
        invalid
          ? t("moneyInput.invalidPrecision", {
              defaultValue:
                "Enter a nonnegative amount with up to {{precision}} decimal places, without a currency symbol or commas.",
              precision,
            })
          : error
      }
      change={(text) => {
        const minor = majorToMinor(text, precision) ?? "";
        setDraft({ value: minor, text });
        change(minor);
      }}
    />
  );
}
