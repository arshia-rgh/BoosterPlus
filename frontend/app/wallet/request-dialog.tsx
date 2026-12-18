import { useI18n } from "../i18n/provider";
import { useEffect, useId, useRef, useState } from "react";
import { Action } from "../catalog/controls";
import { RegionError } from "../ui/feedback";
import { Dialog, DialogClose } from "../ui/primitives/dialog";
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
  const { t } = useI18n("wallet");
  const wallet = useResource(endpoint, walletSchema);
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
        initialFocus={title}
        onCancel={dismiss}
      >
        <div className="wallet-dialog-header">
          <h2 id={label} tabIndex={-1} ref={title}>
            {kind === "topup"
              ? t("requestDialog.topUpYourWallet", {
                  defaultValue: "Top up your wallet",
                })
              : t("requestDialog.withdrawFromYourWallet", {
                  defaultValue: "Withdraw from your wallet",
                })}
          </h2>
          {withdrawing ? (
            <button type="button" className="wallet-close" onClick={dismiss}>
              {t("requestDialog.viewWalletActivity", {
                defaultValue: "View wallet activity",
              })}
            </button>
          ) : (
            // The one close IconButton in every dialog header (§6.4).
            <DialogClose
              label={t("requestDialog.close", { defaultValue: "Close" })}
              onClick={dismiss}
            />
          )}
        </div>
        {withdrawing && (
          <p role="status">
            {t("requestDialog.submittingYourWithdrawalCheckItsStatusIn", {
              defaultValue:
                "Submitting your withdrawal. Check its status in wallet activity before starting another request.",
            })}
          </p>
        )}
        {!wallet.data ? (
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
          (!wallet.data.funding_available || !wallet.data.funding_policy) ? (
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
            wallet={wallet.data}
            complete={complete}
            reload={wallet.reload}
            preparing={setPreparing}
            withdrawing={setWithdrawing}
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
