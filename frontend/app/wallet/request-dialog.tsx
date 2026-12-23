import { ConnectionNotice } from "../ui/connection-notice";
import { useI18n } from "../i18n/provider";
import { useEffect, useId, useRef, useState } from "react";
import { Action } from "../catalog/controls";
import { RegionError } from "../ui/feedback";
import { Dialog, DialogClose } from "../ui/primitives/dialog";
import { useResource } from "../orders/resource";
import { PreparationDialog } from "../payments/preparation-dialog";
import { WalletRequest } from "./request";
import { APIError } from "../identity/api";
import { walletSchema } from "./model";
import "../payments/workspace.css";
import "./wallet-page.css";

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
  const { t } = useI18n("wallet");
  const wallet = useResource(endpoint, walletSchema);
  // A lost connection fails the reload after a send too. The open form stays
  // then, with what it says about the request (#859); a refused read clears it.
  const [last, setLast] = useState(wallet.data);
  if (wallet.data && wallet.data !== last) setLast(wallet.data);
  const unreachable =
    !!wallet.error &&
    (!(wallet.error instanceof APIError) || wallet.error.status >= 500);
  if (wallet.error && !unreachable && last) setLast(null);
  const data = wallet.data ?? (unreachable ? last : null);
  const title = useRef<HTMLHeadingElement>(null);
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
  // The pressed button is disabled while busy; keep focus inside the dialog.
  const busyLine = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (withdrawing) busyLine.current?.focus();
  }, [withdrawing]);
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
      <Dialog
        money
        open={!preparing}
        className="wallet-request-dialog"
        aria-labelledby={label}
        // Opens on the amount once the terms are here (DESIGN §6.4).
        initialFocus={data ? "first-field" : title}
        onCancel={dismiss}
      >
        <div className="wallet-dialog-header">
          <h2 id={label} tabIndex={-1} ref={title}>
            {kind === "topup"
              ? t("requestDialog.topUpYourWallet", {
                  defaultValue: "Top up your wallet",
                })
              : endpoint === "/wallet"
                ? t("actions.withdraw", { defaultValue: "Withdraw" })
                : t("requestDialog.withdrawFromYourWallet", {
                    defaultValue: "Withdraw from your wallet",
                  })}
          </h2>
          {/* The one close IconButton in every dialog header (§6.4). */}
          <DialogClose
            label={t("requestDialog.close", { defaultValue: "Close" })}
            onClick={dismiss}
          />
        </div>
        <ConnectionNotice />
        {withdrawing && (
          <div className="wl-busy">
            <p role="status" className="wl-muted" tabIndex={-1} ref={busyLine}>
              {endpoint === "/wallet"
                ? t("canvas.sendingRequest", {
                    defaultValue: "Sending your request…",
                  })
                : t("requestDialog.submittingYourWithdrawalCheckItsStatusIn", {
                    defaultValue:
                      "Submitting your withdrawal. Check its status in wallet activity before starting another request.",
                  })}
            </p>
            <Action onClick={dismiss}>
              {t("requestDialog.viewWalletActivity", {
                defaultValue: "View wallet activity",
              })}
            </Action>
          </div>
        )}
        {!data ? (
          wallet.loading ? (
            <p role="status">
              {t("requestDialog.checkingWalletTerms", {
                defaultValue: "Checking wallet terms…",
              })}
            </p>
          ) : (
            // One PanelState error for the failed terms (§6.6).
            <RegionError
              error={wallet.error}
              message={t("requestDialog.weCouldnTLoadTheWalletTerms", {
                defaultValue: "We couldn’t load the wallet terms.",
              })}
              retry={wallet.reload}
            />
          )
        ) : kind === "topup" &&
          (!data.funding_available || !data.funding_policy) ? (
          <>
            <p role="status">
              {t(
                "requestDialog.walletTopUpsAreCurrentlyUnavailableCheckAgain",
                {
                  defaultValue:
                    "Wallet top-ups are currently unavailable. Check again for current funding terms.",
                },
              )}
            </p>
            <Action
              variant="primary"
              disabled={wallet.loading}
              onClick={wallet.reload}
            >
              {t("requestDialog.checkAgain", { defaultValue: "Check again" })}
            </Action>
          </>
        ) : (
          <WalletRequest
            kind={kind}
            user={user}
            wallet={data}
            complete={complete}
            reload={wallet.reload}
            preparing={setPreparing}
            withdrawing={setWithdrawing}
            cancel={dismiss}
            endpoint={endpoint}
          />
        )}
      </Dialog>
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
