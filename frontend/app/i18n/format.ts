import type { Locale } from "./locale";
import { minorAmount, money } from "../ui/money";

/** Presentation only: never converts currency, recomputes prices, or changes stored values. */
export function createFormatters(locale: Locale) {
  const formatNumber = (
    value: number | bigint,
    options?: Intl.NumberFormatOptions,
  ) => new Intl.NumberFormat(locale, options).format(value);
  const exactMinor = (
    minor: string | bigint,
    options: Intl.NumberFormatOptions = {},
  ) => {
    const amount = typeof minor === "bigint" ? minor : BigInt(minor);
    const absolute = amount < 0n ? -amount : amount;
    const whole = absolute / 100n;
    const signedWhole = amount < 0n ? (whole === 0n ? -0 : -whole) : whole;
    const fraction = new Intl.NumberFormat(locale, {
      useGrouping: false,
      minimumIntegerDigits: 2,
      maximumFractionDigits: 0,
    }).format(absolute % 100n);
    return new Intl.NumberFormat(locale, {
      ...options,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
      .formatToParts(signedWhole)
      .map((part) => (part.type === "fraction" ? fraction : part.value))
      .join("");
  };
  /** Display only; inputs continue to use canonical decimal parsing. */
  const formatMinor = (minor: string | bigint) =>
    locale === "en" ? minorAmount(minor.toString()) : exactMinor(minor);
  const formatMoney = (minor: string | bigint, currency = "USD") =>
    locale === "en"
      ? money(currency, minor.toString())
      : exactMinor(minor, {
          style: "currency",
          currency,
          currencyDisplay: "code",
        });
  /** Exact decimal presentation, including historical crypto precision; never for payloads or clipboard. */
  const formatDecimal = (
    value: string,
    options: { useGrouping?: boolean } = {},
  ) => {
    if (locale === "en" && !options.useGrouping) return value;
    const sign = value.startsWith("-") || value.startsWith("+") ? value[0] : "";
    const unsigned = sign ? value.slice(1) : value;
    const [integer = "", fraction, extra] = unsigned.split(".");
    if (
      extra !== undefined ||
      !/^[0-9]+$/.test(integer) ||
      (fraction !== undefined && !/^[0-9]+$/.test(fraction))
    )
      return value;
    const absolute = BigInt(integer);
    const signed = sign === "-" ? (absolute === 0n ? -0 : -absolute) : absolute;
    const formatter = new Intl.NumberFormat(locale, {
      useGrouping: options.useGrouping ?? false,
      ...(sign === "+" ? { signDisplay: "always" as const } : {}),
      minimumFractionDigits: fraction === undefined ? 0 : 1,
      maximumFractionDigits: fraction === undefined ? 0 : 1,
    });
    const digitFormatter = new Intl.NumberFormat(locale, {
      useGrouping: false,
    });
    const digits = new Map(
      Array.from({ length: 10 }, (_, digit) => [
        String(digit),
        digitFormatter.format(digit),
      ]),
    );
    const localizedFraction = fraction
      ?.split("")
      .map((digit) => digits.get(digit) ?? digit)
      .join("");
    return formatter
      .formatToParts(signed)
      .map((part) =>
        part.type === "fraction" ? localizedFraction : part.value,
      )
      .join("");
  };
  const formatDate = (
    value: string | number | Date,
    options: Intl.DateTimeFormatOptions = {},
  ) => {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const defaults: Intl.DateTimeFormatOptions = Object.keys(options).some(
      (key) => key !== "timeZone",
    )
      ? {}
      : { year: "numeric", month: "short", day: "numeric" };
    return new Intl.DateTimeFormat(locale, {
      ...defaults,
      ...options,
      timeZone: options.timeZone ?? "UTC",
    }).format(date);
  };
  const formatRelativeTime = (
    value: number,
    unit: Intl.RelativeTimeFormatUnit,
    options?: Intl.RelativeTimeFormatOptions,
  ) =>
    new Intl.RelativeTimeFormat(locale, { numeric: "auto", ...options }).format(
      value,
      unit,
    );
  return {
    formatNumber,
    formatDecimal,
    formatMinor,
    formatMoney,
    formatDate,
    formatRelativeTime,
  };
}
