import "./switch.css";

/**
 * Switch (design system 2.1): a setting that applies at once. A button with
 * role="switch"; its visible label sits beside it and names it.
 */
export function Switch({
  checked,
  onChange,
  label,
  disabled,
  id,
  describedBy,
  invalid,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** The accessible name, usually the visible setting name beside it. */
  label: string;
  disabled?: boolean;
  /** Text beside it that says why it is off or was refused. */
  describedBy?: string | undefined;
  id?: string;
  invalid?: boolean;
}) {
  return (
    <button
      type="button"
      id={id}
      role="switch"
      className="switch"
      aria-checked={checked}
      aria-label={label}
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
      disabled={disabled}
      onClick={() => {
        onChange(!checked);
      }}
    >
      <span className="switch-knob" />
    </button>
  );
}
