import { useEffect, useId, useRef, useState } from "react";
import { Action, ErrorNotice } from "../catalog/controls";
import { useResource } from "../orders/resource";
import { PreparationDialog } from "../payments/preparation-dialog";
import { WalletRequest } from "./request";
import { walletSchema } from "./model";
import "../payments/workspace.css";

export default function RequestDialog({
  kind,
  user,
  close,
  receipt,
  endpoint = "/wallet",
}: {
  kind: "topup" | "withdraw";
  user: string;
  close: () => void;
  receipt: (id: string, auto: boolean) => void;
  endpoint?: string;
}) {
  const wallet = useResource(endpoint, walletSchema);
  const dialog = useRef<HTMLDialogElement>(null),
    title = useRef<HTMLHeadingElement>(null);
  const alive = useRef(false),
    optedOut = useRef(false);
  const [preparing, setPreparing] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const label = useId();
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    const element = dialog.current;
    if (!element || preparing) return;
    element.showModal();
    title.current?.focus();
    return () => {
      if (element.open) element.close();
    };
  }, [preparing]);
  function dismiss() {
    optedOut.current = true;
    if (withdrawing) receipt("", false);
    else close();
  }
  function complete(id: string, fresh: boolean) {
    if (!alive.current || optedOut.current) return;
    receipt(id, fresh && kind === "topup");
  }
  return (
    <>
      <dialog
        ref={dialog}
        className="wallet-request-dialog"
        aria-labelledby={label}
        onCancel={(e) => {
          e.preventDefault();
          dismiss();
        }}
      >
        <div className="wallet-dialog-header">
          <h2 id={label} tabIndex={-1} ref={title}>
            {kind === "topup"
              ? "Top up your wallet"
              : "Withdraw from your wallet"}
          </h2>
          <button type="button" className="wallet-close" onClick={dismiss}>
            {withdrawing ? "View wallet activity" : "Close"}
          </button>
        </div>
        {withdrawing && (
          <p role="status">
            Submitting your withdrawal. Check its status in wallet activity
            before starting another request.
          </p>
        )}
        <ErrorNotice error={wallet.error} />
        {!wallet.data ? (
          <>
            <p role="status">
              {wallet.loading
                ? "Checking wallet terms…"
                : "Wallet terms are unavailable."}
            </p>
            <Action onClick={wallet.reload} disabled={wallet.loading}>
              Retry wallet terms
            </Action>
          </>
        ) : kind === "topup" &&
          (!wallet.data.funding_available || !wallet.data.funding_policy) ? (
          <>
            <p role="status">
              Wallet top-ups are currently unavailable. Check again for current
              funding terms.
            </p>
            <Action disabled={wallet.loading} onClick={wallet.reload}>
              Check again
            </Action>
          </>
        ) : (
          <WalletRequest
            kind={kind}
            user={user}
            wallet={wallet.data}
            complete={complete}
            reload={wallet.reload}
            preparing={setPreparing}
            withdrawing={setWithdrawing}
            endpoint={endpoint}
          />
        )}
      </dialog>
      {preparing && (
        <PreparationDialog
          active
          returnFocus={title}
          supportHref="/support"
          wallet
          onDismiss={() => {
            optedOut.current = true;
            receipt("", false);
          }}
        />
      )}
    </>
  );
}
