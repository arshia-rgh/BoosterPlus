import { ConnectionNotice } from "../ui/connection-notice";
import { useId, useRef, type ReactNode } from "react";
import { Dialog } from "../ui/primitives/dialog";
import "./confirmation.css";

/** Native modal semantics, focus containment, Escape and focus restoration. */
export function DiscountConfirmation({
  title,
  busy,
  close,
  children,
  money,
}: {
  title: string;
  busy: boolean;
  close: () => void;
  children: ReactNode;
  money?: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const label = useId();
  return (
    <Dialog
      money={money}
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
      <ConnectionNotice />
      {children}
    </Dialog>
  );
}
