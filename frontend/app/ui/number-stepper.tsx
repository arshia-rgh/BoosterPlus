import { Icon } from "./icon";
import { useI18n } from "../i18n/provider";
import "./number-stepper.css";

/**
 * Number stepper (DESIGN §6.3): [−] value [+] with direct entry. Bounds come
 * from the catalog; the field's own error says when a value is outside them.
 */
export function NumberStepper({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  change,
  disabled,
  invalid,
  describedBy,
  onFocus,
  onBlur,
}: {
  id: string;
  label: string;
  value: string;
  min: number;
  max: number;
  step?: number;
  change: (value: string) => void;
  disabled?: boolean | undefined;
  invalid?: boolean | undefined;
  describedBy?: string | undefined;
  onFocus?: () => void;
  onBlur?: () => void;
}) {
  const { t } = useI18n("ui");
  const parsed = /^\d+$/.test(value) ? Number(value) : undefined;
  const inside = parsed !== undefined && parsed >= min && parsed <= max;
  const move = (direction: 1 | -1) => {
    // An off-step value snaps to the neighbouring allowed value first.
    const off =
      parsed === undefined ? 0 : (((parsed - min) % step) + step) % step;
    const next =
      parsed === undefined
        ? min
        : Math.min(
            max,
            Math.max(
              min,
              off
                ? parsed - off + (direction > 0 ? step : 0)
                : parsed + direction * step,
            ),
          );
    change(String(next));
  };
  return (
    <div className="number-stepper">
      <button
        type="button"
        className="number-stepper-button"
        aria-label={t("ui:numberStepper.decrease", {
          defaultValue: "Decrease {{label}}",
          label,
        })}
        aria-controls={id}
        disabled={disabled || (inside && parsed <= min)}
        onClick={() => {
          move(-1);
        }}
      >
        <Icon name="minus" />
      </button>
      <input
        id={id}
        type="text"
        role="spinbutton"
        inputMode="numeric"
        autoComplete="off"
        maxLength={24}
        value={value}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={parsed}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        disabled={disabled}
        onFocus={onFocus}
        onBlur={onBlur}
        onKeyDown={(event) => {
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          event.preventDefault();
          move(event.key === "ArrowUp" ? 1 : -1);
        }}
        onChange={(event) => {
          change(event.target.value);
        }}
      />
      <button
        type="button"
        className="number-stepper-button"
        aria-label={t("ui:numberStepper.increase", {
          defaultValue: "Increase {{label}}",
          label,
        })}
        aria-controls={id}
        disabled={disabled || (inside && parsed >= max)}
        onClick={() => {
          move(1);
        }}
      >
        <Icon name="plus" />
      </button>
    </div>
  );
}
