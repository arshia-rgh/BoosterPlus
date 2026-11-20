import type { Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { createFormatters } from "../i18n/format";
/** Exact strings keep a request separate from measured results or a guarantee. */
export type WinRatePreference =
  | { kind: "any" | "invalid" }
  | { kind: "range"; lower: string; upper: string }
  | { kind: "below" | "above" | "exact" | "legacy"; percent: string };

export function isWinRateField(field: {
  type: string;
  key: string;
  unit: string;
  min: string;
  max: string;
}): boolean {
  return (
    field.type === "win_rate" ||
    (field.type === "decimal" &&
      field.key === "requested_win_rate" &&
      field.unit === "%" &&
      field.min === "0" &&
      field.max === "100")
  );
}

function percent(value: string | undefined): value is string {
  return (
    value !== undefined &&
    /^(?:0|[1-9]\d?|100)(?:\.[1-9])?$/.test(value) &&
    Number(value) <= 100
  );
}

export function parseWinRate(value: string | undefined): WinRatePreference {
  if (value === "any") return { kind: "any" };
  if (value === "exact:100") return { kind: "exact", percent: "100" };
  // Old accepted requests remain readable; the new widget does not offer them.
  if (
    value !== undefined &&
    value.length <= 10 &&
    value.split(".").length <= 2 &&
    /^(?:0|[1-9]\d?|100)$/.test(value.split(".")[0] ?? "") &&
    (value.split(".").length === 1 ||
      /^\d{1,6}$/.test(value.split(".")[1] ?? "")) &&
    Number(value) <= 100
  )
    return { kind: "legacy", percent: value };
  const parts = (value ?? "").split(":");
  const [kind, first, second] = parts;
  if (
    kind === "range" &&
    parts.length === 3 &&
    percent(first) &&
    percent(second) &&
    Number(first) < Number(second)
  ) {
    return { kind, lower: first, upper: second };
  }
  if (
    kind === "below" &&
    parts.length === 2 &&
    percent(first) &&
    Number(first) > 0
  ) {
    return { kind, percent: first };
  }
  if (
    kind === "above" &&
    parts.length === 2 &&
    percent(first) &&
    Number(first) < 100
  ) {
    return { kind, percent: first };
  }
  return { kind: "invalid" };
}

export function formatWinRate(
  value: string,
  t?: Translator,
  locale: Locale = "en",
): string {
  const preference = parseWinRate(value);
  const percent = (number: string) =>
    createFormatters(locale).formatNumber(Number(number) / 100, {
      style: "percent",
      maximumFractionDigits: 6,
    });
  switch (preference.kind) {
    case "any":
      return t
        ? t("winRate.any", {
            ns: "catalog",
            defaultValue: "No win-rate preference",
          })
        : "No win-rate preference";
    case "range":
      return t
        ? t("winRate.range", {
            ns: "catalog",
            defaultValue: "Between {{lower}}–{{upper}}",
            lower:
              locale === "en" ? preference.lower : percent(preference.lower),
            upper: percent(preference.upper),
          })
        : `Between ${preference.lower}–${preference.upper}%`;
    case "below":
      return t
        ? t("winRate.below", {
            ns: "catalog",
            defaultValue: "Below {{percent}}",
            percent: percent(preference.percent),
          })
        : `Below ${preference.percent}%`;
    case "above":
      return t
        ? t("winRate.above", {
            ns: "catalog",
            defaultValue: "Above {{percent}}",
            percent: percent(preference.percent),
          })
        : `Above ${preference.percent}%`;
    case "exact":
      return t
        ? t("winRate.exact", {
            ns: "catalog",
            defaultValue: "Exactly {{percent}}",
            percent: percent("100"),
          })
        : "Exactly 100%";
    case "legacy":
      return t
        ? t("winRate.legacy", {
            ns: "catalog",
            defaultValue: "{{percent}} (previous request)",
            percent: percent(preference.percent),
          })
        : `${preference.percent}% (previous request)`;
    case "invalid":
      return t
        ? t("winRate.invalid", {
            ns: "catalog",
            defaultValue: "Choose a win-rate preference",
          })
        : "Choose a win-rate preference";
  }
}
