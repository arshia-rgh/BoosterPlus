import { useI18n } from "../i18n/provider";
import { FlaggedLabel } from "../ui/form-validation";
import { useState } from "react";
import { parseWinRate } from "./win-rate";
import { Icon } from "../ui/icon";
import "./choice-cards.css";

const kinds = [
  ["any", "No preference"],
  ["range", "Between two percentages"],
  ["below", "Below a percentage"],
  ["above", "Above a percentage"],
  ["exact", "Exactly 100%"],
] as const;

function canonical(value: string) {
  return /^(?:\d{1,3})(?:\.\d)?$/.test(value) ? String(Number(value)) : value;
}
function percent(value: string) {
  // Reuse the canonical contract; together these two modes include both endpoints.
  return (
    parseWinRate(`below:${value}`).kind === "below" ||
    parseWinRate(`above:${value}`).kind === "above"
  );
}

/** A request selector; its terms are agreed for the individual order. */
export default function WinRateInput({
  id,
  label,
  value,
  change,
  error,
  describedBy,
}: {
  id: string;
  label: string;
  value: string;
  change: (value: string | undefined) => void;
  error?: string | undefined;
  describedBy?: string | undefined;
}) {
  const { t, formatNumber } = useI18n("catalog");
  const [touched, setTouched] = useState(false);
  const parsed = parseWinRate(value);
  const parts = value.split(":");
  const mode = kinds.find(([kind]) => kind === parts[0])?.[0] ?? "";
  const first = parts[1] ?? "",
    second = parts[2] ?? "";
  const showErrors = touched || !!error;
  let lowerError = "",
    upperError = "",
    percentError = "",
    preferenceError = "";
  if (showErrors) {
    if (mode === "range") {
      if (!percent(first))
        lowerError = t("winRateInput.lowerError", {
          defaultValue:
            "Enter a lower win rate from 0 to 100, with at most one decimal place.",
        });
      if (!percent(second))
        upperError = t("winRateInput.upperError", {
          defaultValue:
            "Enter an upper win rate from 0 to 100, with at most one decimal place.",
        });
      if (!lowerError && !upperError && Number(first) >= Number(second))
        upperError = t("winRateInput.orderedError", {
          defaultValue:
            "Enter an upper win rate greater than the lower win rate ({{percent}}).",
          percent: formatNumber(Number(first) / 100, {
            style: "percent",
            maximumFractionDigits: 1,
          }),
        });
    } else if (
      mode === "below" &&
      parseWinRate(`below:${first}`).kind !== "below"
    )
      percentError = t("winRateInput.belowError", {
        defaultValue:
          "Enter a win rate greater than 0 and no more than 100, with at most one decimal place.",
      });
    else if (
      mode === "above" &&
      parseWinRate(`above:${first}`).kind !== "above"
    )
      percentError = t("winRateInput.aboveError", {
        defaultValue:
          "Enter a win rate from 0 to less than 100, with at most one decimal place.",
      });
    // A generic group rejection must not replace a concrete percentage correction.
    if (!lowerError && !upperError && !percentError)
      preferenceError =
        error ||
        (parsed.kind === "invalid" || parsed.kind === "legacy"
          ? t("winRateInput.choosePreference", {
              defaultValue: "Choose a win-rate preference.",
            })
          : "");
  }
  const helpID = id + "-terms";
  const numeric = mode === "range" || mode === "below" || mode === "above";
  function described(message: string, errorID: string) {
    return [describedBy, numeric ? helpID : "", message ? errorID : ""]
      .filter(Boolean)
      .join(" ");
  }
  function amount(
    suffix: string,
    text: string,
    current: string,
    message: string,
    update: (next: string) => void,
  ) {
    const errorID = id + suffix + "-error";
    return (
      <div className="catalog-label">
        <label htmlFor={id + suffix}>{text}</label>
        <input
          id={id + suffix}
          type="text"
          inputMode="decimal"
          value={current}
          maxLength={8}
          aria-invalid={message ? true : undefined}
          aria-describedby={described(message, errorID)}
          onBlur={() => {
            setTouched(true);
          }}
          onChange={(event) => {
            update(canonical(event.target.value));
          }}
        />
        {message && (
          <p id={errorID} className="field-error">
            {message}
          </p>
        )}
      </div>
    );
  }
  return (
    <fieldset
      className="win-rate-preference"
      aria-describedby={described("", "")}
    >
      <legend id={id + "-legend"}>
        <FlaggedLabel text={label} />
      </legend>
      {/* Radio cards (04 §5.2, DESIGN §6.3): native radios under the
          group's legend; the first carries the field id for focus. */}
      <div
        className="choice-cards"
        role="radiogroup"
        aria-labelledby={id + "-legend"}
        aria-invalid={preferenceError ? true : undefined}
        aria-describedby={described(preferenceError, id + "-preference-error")}
      >
        {kinds.map(([kind, text], index) => (
          <label
            key={kind}
            className="choice-card"
            data-checked={mode === kind || undefined}
          >
            <input
              type="radio"
              id={index === 0 ? id : undefined}
              name={id}
              value={kind}
              checked={mode === kind}
              aria-describedby={described(
                preferenceError,
                id + "-preference-error",
              )}
              onChange={() => {
                setTouched(false);
                change(
                  kind === "any"
                    ? "any"
                    : kind === "exact"
                      ? "exact:100"
                      : kind === "range"
                        ? "range::"
                        : kind + ":",
                );
              }}
            />
            <span>
              {t(`winRateInput.kind.${kind}`, { defaultValue: text })}
            </span>
            {mode === kind && <Icon name="check" size="sm" />}
          </label>
        ))}
      </div>
      {preferenceError && (
        <p id={id + "-preference-error"} className="field-error">
          {preferenceError}
        </p>
      )}
      {mode === "range" && (
        <div className="catalog-grid">
          {amount(
            "-lower",
            t("winRateInput.lowerLabel", {
              defaultValue: "Lower win rate (%)",
            }),
            first,
            lowerError,
            (next) => {
              change(`range:${next}:${second}`);
            },
          )}
          {amount(
            "-upper",
            t("winRateInput.upperLabel", {
              defaultValue: "Upper win rate (%)",
            }),
            second,
            upperError,
            (next) => {
              change(`range:${first}:${next}`);
            },
          )}
        </div>
      )}
      {(mode === "below" || mode === "above") &&
        amount(
          "-percent",
          mode === "below"
            ? t("winRateInput.belowLabel", {
                defaultValue: "Below win rate (%)",
              })
            : t("winRateInput.aboveLabel", {
                defaultValue: "Above win rate (%)",
              }),
          first,
          percentError,
          (next) => {
            change(`${mode}:${next}`);
          },
        )}
      {parsed.kind === "legacy" && (
        <p className="quiet">
          {t("winRateInput.previousRequest", {
            defaultValue:
              "Previous request: {{percent}}. Choose a preference again to describe your current request.",
            percent: formatNumber(Number(parsed.percent) / 100, {
              style: "percent",
              maximumFractionDigits: 1,
            }),
          })}
        </p>
      )}
      {numeric && (
        <p id={helpID} className="quiet">
          {t("winRateInput.0100UpToOneDecimalPlace", {
            defaultValue: "0–100%, up to one decimal place.",
          })}
        </p>
      )}
    </fieldset>
  );
}
