import "./segmented-control.css";
import type { ReactNode } from "react";

export type SegmentedOption<T extends string> = {
  value: T;
  label: ReactNode;
  /** The region this option shows, when the segments switch views in place. */
  controls?: string | undefined;
  /** An option a rule rules out for now; a hint beside says why. */
  disabled?: boolean | undefined;
};

/**
 * SegmentedControl (DESIGN §6.3): a named group of toggle buttons for two to
 * four views of the same content, applied at once. Not navigation: links
 * that change the URL use a nav instead. Styles: `.segmented-control`.
 */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string | undefined;
}) {
  return (
    <div
      className={["segmented-control", className].filter(Boolean).join(" ")}
      role="group"
      aria-label={label}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          aria-controls={option.controls}
          disabled={option.disabled}
          onClick={() => {
            onChange(option.value);
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
