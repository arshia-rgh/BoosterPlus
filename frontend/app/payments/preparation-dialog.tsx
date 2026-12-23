import { ConnectionNotice } from "../ui/connection-notice";
import { useI18n } from "../i18n/provider";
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
  const { t } = useI18n("payments");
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
        <Loading showLabel={false} />
      </div>
      <h2 ref={heading} id={label} tabIndex={-1}>
        {wallet
          ? t("preparationDialog.preparingYourWalletTopUp", {
              defaultValue: "Preparing your wallet top-up.",
            })
          : t("preparationDialog.preparingYourSecureCheckout", {
              defaultValue: "Preparing your secure checkout.",
            })}
      </h2>
      <ConnectionNotice />
      {delayed && (
        <div className="payment-preparation-delay" role="status">
          <p>
            {t("preparationDialog.thisIsTakingALittleLongerWeRe", {
              defaultValue:
                "This is taking a little longer. We’re still checking your payment link.",
            })}
          </p>
          <Anchor href={supportHref} onClick={dismiss} className="text-link">
            {wallet
              ? t("preparationDialog.contactSupport", {
                  defaultValue: "Contact support",
                })
              : t("preparationDialog.contactOrderSupport", {
                  defaultValue: "Contact order support",
                })}
          </Anchor>
        </div>
      )}
      <button
        type="button"
        className="payment-preparation-dismiss"
        onClick={dismiss}
      >
        {wallet
          ? t("preparationDialog.viewWalletWhileWeWait", {
              defaultValue: "View wallet while we wait",
            })
          : t("preparationDialog.viewOrderWhileWeWait", {
              defaultValue: "View order while we wait",
            })}
      </button>
    </Dialog>
  );
}
