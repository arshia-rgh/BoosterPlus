import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { localZone } from "../ui/format";
import type { Field } from "./model";

/**
 * R-064: a time zone question is a searchable list of IANA zones, filled in
 * with the device's zone. The answer stays the same plain text field, so
 * stored values and staff views are unchanged. Only a real zone is accepted
 * (uxpro round 4 F-2): a typed value the browser doesn't know as a time zone
 * gets an inline error on leaving the field and stops "Review order".
 */
export function isTimezoneField(field: Field) {
  return (
    field.type === "short_text" &&
    (/^(time_?zone|tz)$/i.test(field.key) || /time ?zone/i.test(field.label))
  );
}

/** The message for a value that isn't a time zone. */
export const zoneMessage = "Choose a time zone from the list.";

/**
 * A real IANA zone: one in the browser's list, or a name the browser
 * accepts as a zone (aliases such as "UTC" or "Asia/Calcutta").
 */
export function isKnownZone(value: string) {
  if (zones().includes(value)) return true;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function zones(): string[] {
  try {
    return Intl.supportedValuesOf("timeZone");
  } catch {
    return [];
  }
}

export default function TimezoneInput({
  id,
  label,
  value,
  change,
  describedBy,
  invalid,
  disabled,
}: {
  id: string;
  label: ReactNode;
  value: string;
  change: (value: string | undefined) => void;
  describedBy?: string | undefined;
  invalid?: boolean | undefined;
  disabled?: boolean | undefined;
}) {
  const listId = useId();
  const options = useMemo(() => zones(), []);
  // Pre-filled once from the device; a restored or typed answer is kept.
  const filled = useRef(false);
  useEffect(() => {
    if (filled.current) return;
    filled.current = true;
    if (!value) {
      const zone = localZone();
      if (zone) change(zone);
    }
  }, [value, change]);
  // Checked when the field is left, and cleared as soon as it is valid again;
  // a problem reported by the form itself (Review order) takes its place.
  const [left, setLeft] = useState(false);
  const wrong = left && !!value && !isKnownZone(value);
  const errorId = useId();
  const shownError = wrong && !invalid;
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        list={listId}
        autoComplete="off"
        spellCheck={false}
        value={value}
        disabled={disabled}
        aria-invalid={invalid || wrong || undefined}
        aria-describedby={
          [describedBy, shownError ? errorId : ""].filter(Boolean).join(" ") ||
          undefined
        }
        onChange={(event) => {
          change(event.target.value || undefined);
        }}
        onBlur={() => {
          setLeft(true);
        }}
      />
      {shownError && (
        <p id={errorId} className="field-error">
          {zoneMessage}
        </p>
      )}
      <datalist id={listId}>
        {options.map((zone) => (
          <option key={zone} value={zone} />
        ))}
      </datalist>
    </>
  );
}
