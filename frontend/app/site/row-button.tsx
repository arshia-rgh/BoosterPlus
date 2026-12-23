import type { ReactNode } from "react";

/** Adds or removes a repeated row in the Site content editor. */
export function RowButton({
  small = false,
  disabled = false,
  onClick,
  children,
}: {
  small?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="btn"
      data-variant="secondary"
      data-size={small ? "sm" : undefined}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
