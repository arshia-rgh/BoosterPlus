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
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** The accessible name, usually the visible setting name beside it. */
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      className="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => {
        onChange(!checked);
      }}
    >
      <span className="switch-knob" />
    </button>
  );
}
