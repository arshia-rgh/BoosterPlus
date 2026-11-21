import { formatDate as formatDisplayDate } from "./date";
import type { Locale } from "./locale";
import { minorAmount, money } from "../ui/money";

/** Presentation only: never converts currency, recomputes prices, or changes stored values. */
export function createFormatters(locale: Locale) {
  const formatNumber = (
    value: number | bigint,
    options?: Intl.NumberFormatOptions,
  ) => new Intl.NumberFormat(locale, options).format(value);
  const exactMinorParts = (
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
      .map((part) =>
        part.type === "fraction" ? { ...part, value: fraction } : part,
      );
  };
  const joinParts = (parts: Intl.NumberFormatPart[]) =>
    parts.map((part) => part.value).join("");
  /** Display only; inputs continue to use canonical decimal parsing. */
  const formatMinor = (minor: string | bigint) =>
    locale === "en"
      ? minorAmount(minor.toString())
      : joinParts(exactMinorParts(minor));
  const formatMoneyTokens = (minor: string | bigint, currency = "USD") => {
    if (locale === "en") {
      const value = minor.toString();
      const negative = value.startsWith("-");
      return {
        currencyFirst: true,
        code: negative ? "−" + currency : currency,
        separator: " ",
        number: minorAmount(negative ? value.slice(1) : value),
      };
    }
    const parts = exactMinorParts(minor, {
      style: "currency",
      currency,
      currencyDisplay: "code",
    });
    const index = parts.findIndex((part) => part.type === "currency");
    const currencyFirst =
      index < parts.findIndex((part) => part.type === "integer");
    const code = currencyFirst
      ? joinParts(parts.slice(0, index + 1))
      : joinParts(parts.slice(index));
    const adjacent = currencyFirst
      ? joinParts(parts.slice(index + 1))
      : joinParts(parts.slice(0, index));
    const number = currencyFirst ? adjacent.trimStart() : adjacent.trimEnd();
    const separator = currencyFirst
      ? adjacent.slice(0, adjacent.length - number.length)
      : adjacent.slice(number.length);
    return { currencyFirst, code, separator, number };
  };
  const formatMoney = (minor: string | bigint, currency = "USD") =>
    locale === "en"
      ? money(currency, minor.toString())
      : joinParts(
          exactMinorParts(minor, {
            style: "currency",
            currency,
            currencyDisplay: "code",
          }),
        );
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
    if (Object.keys(options).every((key) => key === "timeZone"))
      return formatDisplayDate(date, {
        timeZone: options.timeZone ?? "UTC",
        locale,
      });
    return new Intl.DateTimeFormat(locale, {
      hourCycle: "h23",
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
    formatMoneyTokens,
    formatDate,
    formatRelativeTime,
  };
}
