import { useId, useRef, type ReactNode } from "react";
import { Dialog } from "../ui/primitives/dialog";
import "./confirmation.css";

/** Native modal semantics, focus containment, Escape and focus restoration. */
export function DiscountConfirmation({
  title,
  busy,
  close,
  children,
}: {
  title: string;
  busy: boolean;
  close: () => void;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const label = useId();
  return (
    <Dialog
      className="discount-confirm-dialog"
      aria-labelledby={label}
      initialFocus={heading}
      returnFocus
      onCancel={() => {
        if (!busy) close();
      }}
    >
      <h2 ref={heading} id={label} tabIndex={-1}>
        {title}
      </h2>
      {children}
    </Dialog>
  );
}
