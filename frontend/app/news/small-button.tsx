import type { ReactNode } from "react";

export function SmallButton({
  children,
  onClick,
  disabled = false,
  variant = "secondary",
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  variant?: "secondary" | "quiet";
}) {
  return (
    <button
      type="button"
      className="btn"
      data-variant={variant}
      data-size="sm"
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
