import type { Locale } from "../i18n/locale";
import { createTranslator, type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import "./consent-checkbox.css";
import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useState,
  type ReactNode,
} from "react";
import { Link } from "../portal-router";
import { FieldValidation, fieldError } from "./form-validation";
import { formatDate } from "./format";
import { Icon } from "./icon";
import { announce } from "./primitives/toast";

export const priceChangedMessage =
  "Price changed. Please review and accept again.";

/** "(version 2026-11-03, Nov 3, 2026)", from whichever parts the data has. */
export function termsStamp(
  version?: string,
  date?: string,
  locale: Locale = "en",
  t: Translator = createTranslator(locale),
) {
  const parts = [
    version
      ? t("ui:consentCheckbox.version", {
          defaultValue: "version {{version}}",
          version,
        })
      : "",
    date ? formatDate(date, { locale }) : "",
  ].filter(Boolean);
  return parts.length ? `(${parts.join(", ")})` : "";
}

/**
 * The one consent control (DESIGN §6.9). The terms being accepted sit in a
 * scrollable box directly above the checkbox, never in a disclosure (§6.5).
 *
 * The flow owns the tick and its own reset rules; `binding` names what the tick
 * is bound to ({price, coupon, discountToken, termsVersion} or the flow's
 * equivalent). When it changes while ticked, the tick is cleared here too and
 * the change is announced. The confirm button stays enabled: the flow reports a
 * missing tick as an issue named `name`, which shows on this checkbox and
 * receives focus through the surrounding field validation.
 */
export function ConsentCheckbox({
  name,
  label,
  display,
  checked,
  onChange,
  disabled = false,
  terms,
  termsTitle: suppliedTermsTitle,
  version,
  date,
  termsUrl,
  linked = false,
  binding,
  changedMessage: suppliedChangedMessage,
}: {
  name: string;
  label: string;
  /** The label as drawn, when it needs markup (an amount in champagne); `label` stays its plain text. */
  display?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  /** The complete text being accepted, shown in the scrollable box. */
  terms?: ReactNode;
  /** The box's accessible name. */
  termsTitle?: string;
  version?: string | undefined;
  /** ISO date the terms were published, when the data has it. */
  date?: string | undefined;
  termsUrl?: string | undefined;
  /** `display` holds the link to `termsUrl`, so none stands under the box. */
  linked?: boolean;
  binding?: string | undefined;
  changedMessage?: string;
}) {
  const { t, locale } = useI18n("ui");
  const termsTitle =
    suppliedTermsTitle ??
    t("ui:consentCheckbox.terms", { defaultValue: "Terms" });
  const changedMessage =
    suppliedChangedMessage ??
    t("ui:consentCheckbox.priceChanged", {
      defaultValue: "Price changed. Please review and accept again.",
    });
  const id = useId();
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  const fieldRef = useCallback(
    (input: HTMLInputElement | null) => {
      if (input && register) return register({ name, id, label });
    },
    [name, id, label, register],
  );
  const error = fieldError(validation, name, t, locale);
  const [seen, setSeen] = useState({ binding, checked });
  const [changed, setChanged] = useState(false);
  if (seen.binding !== binding) {
    setSeen({ binding, checked });
    if (seen.checked) setChanged(true);
  } else if (seen.checked !== checked) {
    setSeen({ binding, checked });
  }
  useEffect(() => {
    // A tick given to earlier figures never carries over to new ones.
    if (changed && checked) onChange(false);
  }, [changed, checked, onChange]);
  useEffect(() => {
    // Through the polite live region, which exists before the message.
    if (changed) announce(changedMessage);
  }, [changed, changedMessage]);
  const stamp = termsStamp(version, date, locale, t);
  return (
    <div className="consent" data-invalid={error ? "true" : undefined}>
      {terms && (
        <div
          className="consent-terms"
          role="region"
          aria-label={termsTitle}
          // A scrollable region must take focus so keyboard users can scroll
          // it (WCAG 2.1.1; axe scrollable-region-focusable).
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scroll container, see above
          tabIndex={0}
        >
          {terms}
        </div>
      )}
      {terms && !termsUrl && (
        // No separate document: say that the box is the whole agreement.
        <p className="consent-complete">
          {t("consentCheckbox.thisBoxIsTheCompleteAgreement", {
            defaultValue: "This box is the complete agreement.",
          })}
        </p>
      )}
      <label className="catalog-check consent-check" htmlFor={id}>
        <input
          ref={fieldRef}
          id={id}
          name={name}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => {
            setChanged(false);
            onChange(event.target.checked);
            validation?.correct(name);
          }}
        />
        <span>
          {display ?? label}
          {stamp && (
            <>
              {" "}
              <span className="consent-stamp">{stamp}</span>
            </>
          )}
        </span>
      </label>
      {error && (
        // DESIGN §6.9: announced when it appears, and named by the box.
        <p className="field-error" id={`${id}-error`} role="alert">
          <Icon name="warning-circle" />
          <span>{error}</span>
        </p>
      )}
      {changed && (
        <p className="consent-changed">
          <Icon name="warning-circle" size="sm" />
          <span>{changedMessage}</span>
        </p>
      )}
      {termsUrl && !linked && (
        <p className="consent-link">
          <Link to={termsUrl} target="_blank" rel="noopener noreferrer">
            {t("consentCheckbox.openFullTermsInANewTab", {
              defaultValue: "Open full terms in a new tab",
            })}
            <Icon name="arrow-square-out" size="sm" />
          </Link>
        </p>
      )}
    </div>
  );
}
