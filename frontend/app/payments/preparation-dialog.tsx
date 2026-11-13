import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { Anchor } from "../portal-router";
import { Loading } from "../ui/loading";
import { Dialog } from "../ui/primitives/dialog";

/** A dismissible view of preparation, never a second payment request. */
export function PreparationDialog({
  active,
  returnFocus,
  supportHref,
  wallet = false,
  onDismiss,
}: {
  active: boolean;
  returnFocus: RefObject<HTMLElement | null>;
  supportHref: string;
  wallet?: boolean;
  onDismiss?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [finished, setFinished] = useState(false);
  const label = useId();
  const [delayed, setDelayed] = useState(false);
  const showing = active && !finished;
  useEffect(() => {
    if (!showing) return;
    const timer = window.setTimeout(() => {
      setDelayed(true);
    }, 15000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [showing]);
  function dismiss() {
    setFinished(true);
    onDismiss?.();
  }
  return (
    <Dialog
      ref={dialog}
      open={showing}
      className="payment-preparation-dialog"
      aria-labelledby={label}
      initialFocus={heading}
      onCancel={dismiss}
      onClose={() => {
        if (dialog.current?.open) return;
        setFinished(true);
        if (returnFocus.current?.isConnected) returnFocus.current.focus();
      }}
    >
      <div aria-hidden="true">
        <Loading />
      </div>
      <h2 ref={heading} id={label} tabIndex={-1}>
        {wallet
          ? "Preparing your wallet top-up."
          : "Preparing your secure checkout."}
      </h2>
      {delayed && (
        <div className="payment-preparation-delay" role="status">
          <p>
            This is taking a little longer. We’re still checking your payment
            link.
          </p>
          <Anchor href={supportHref} onClick={dismiss} className="text-link">
            {wallet ? "Contact support" : "Contact order support"}
          </Anchor>
        </div>
      )}
      <button
        type="button"
        className="payment-preparation-dismiss"
        onClick={dismiss}
      >
        {wallet ? "View wallet while we wait" : "View order while we wait"}
      </button>
    </Dialog>
  );
}
