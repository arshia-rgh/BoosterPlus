import { withdrawalLabel } from "./labels";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { useContext, useEffect, useRef } from "react";
import { LocalTime } from "../ui/local-time";
import { Action, ErrorNotice } from "../catalog/controls";
import { AuthorizedIdentity } from "../identity/frame";
import { Link, useSearchParams } from "../portal-router";
import { useResource } from "../orders/resource";
import WalletActivity from "./activity";
import WalletActions from "./actions";
import { WithdrawalRow } from "./page";
import { WorkspaceDialog } from "../ui/detail-dialog";
import {
  WalletHistory,
  WalletRecordLink,
  walletReceiptHref,
} from "./presentation";
import { usd, uuid, walletChanged, walletSchema } from "./model";
import "./wallet.css";
import { DataExport } from "../privacy/pages";

export default function BoosterWallet() {
  const { t, locale, i18n } = useI18n("wallet");
  const identity = useContext(AuthorizedIdentity);
  const [params, setParams] = useSearchParams();
  const heading = useRef<HTMLHeadingElement>(null);
  const withdrawalSummary = useRef<HTMLButtonElement>(null);
  const selected = params.get("withdrawal") ?? "";
  const resource = useResource(
    "/booster/wallet" + (uuid.test(selected) ? "?withdrawal=" + selected : ""),
    walletSchema,
  );
  const { reload } = resource;
  useEffect(() => {
    window.addEventListener(walletChanged, reload);
    return () => {
      window.removeEventListener(walletChanged, reload);
    };
  }, [reload]);
  const data = resource.data;
  const receipt = data?.withdrawals.find((row) => row.id === selected);
  return (
    <div className="wallet-page">
      <ErrorNotice error={resource.error} />
      <section className="account-panel wallet-overview">
        <div className="account-panel-heading">
          <h2 ref={heading} tabIndex={-1}>
            {t("booster.yourEarningsWallet", {
              defaultValue: "Your earnings wallet",
            })}
          </h2>
          <Action
            variant="secondary"
            disabled={resource.loading}
            onClick={reload}
          >
            {t("booster.refreshWallet", { defaultValue: "Refresh wallet" })}
          </Action>
        </div>
        <div className="wallet-balance-grid">
          <div>
            <p className="wallet-caption">
              {t("booster.availableEarnings", {
                defaultValue: "Available earnings",
              })}
            </p>
            <strong
              className="wallet-figure"
              data-state={
                data ? undefined : resource.loading ? "loading" : "unavailable"
              }
            >
              {data
                ? usd(data.available_minor, locale)
                : resource.loading
                  ? t("booster.loading", { defaultValue: "Loading…" })
                  : t("booster.unavailable", { defaultValue: "Unavailable" })}
            </strong>
          </div>
          {data && (
            <div>
              <p className="wallet-caption">
                {t("booster.heldForWithdrawals", {
                  defaultValue: "Held for withdrawals",
                })}
              </p>
              <strong className="wallet-secondary-figure">
                {usd(data.held_minor, locale)}
              </strong>
              <p className="wallet-caption">
                {t("booster.alreadyExcludedFromAvailableEarnings", {
                  defaultValue: "Already excluded from available earnings",
                })}
              </p>
            </div>
          )}
        </div>
        {data && (
          <div className="wallet-pending-notice">
            <p>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="booster.notYetWithdrawable"
                defaults="<amount/> <content/> Not yet withdrawable"
                values={{}}
                components={{
                  amount: (
                    <strong>
                      {t("booster.agreedEarningsAwaitingRelease", {
                        defaultValue:
                          "{{amount}} agreed earnings awaiting release",
                        amount: usd(data.pending_earnings_minor, locale),
                      })}
                    </strong>
                  ),
                  content: <br />,
                }}
              />
            </p>
            <p>
              {t("booster.acceptedWorkEarningsEnterYourWalletAfter", {
                defaultValue:
                  "Accepted work earnings enter your wallet after staff approve a separate release.",
              })}
            </p>
            <Link to="/booster/earnings">
              {t("booster.viewEarningsAndAgreements", {
                defaultValue: "View earnings and agreements",
              })}
            </Link>
          </div>
        )}
        {!data && (
          <Link to="/booster/earnings">
            {t("booster.viewEarningsAndAgreements", {
              defaultValue: "View earnings and agreements",
            })}
          </Link>
        )}
        {data?.frozen && (
          <p role="status">
            {t("booster.withdrawalsArePausedWhileFinanceReviewsYour", {
              defaultValue:
                "Withdrawals are paused while Finance reviews your wallet.",
            })}
          </p>
        )}
        <WalletActions
          booster
          user={identity?.session.user?.id}
          frozen={data?.frozen}
        />
      </section>
      {uuid.test(selected) && (
        <WorkspaceDialog
          open={
            !uuid.test(params.get("entry") ?? "") &&
            params.get("action") !== "withdraw"
          }
          title={t("booster.yourWithdrawal", {
            defaultValue: "Your withdrawal",
          })}
          fallbackFocus={withdrawalSummary}
          onClose={() => {
            const next = new URLSearchParams(params);
            next.delete("withdrawal");
            setParams(next);
          }}
        >
          {receipt ? (
            <WithdrawalRow item={receipt} />
          ) : (
            <p role="status">
              {resource.loading
                ? t("booster.checkingThisWithdrawal", {
                    defaultValue: "Checking this withdrawal…",
                  })
                : t("booster.thisWithdrawalCouldNotBeFoundIn", {
                    defaultValue:
                      "This withdrawal could not be found in your wallet.",
                  })}
            </p>
          )}
        </WorkspaceDialog>
      )}
      <WalletActivity endpoint="/booster/wallet/activity" />
      <WalletHistory
        title={t("booster.downloadEarningsAndWalletRecords", {
          defaultValue: "Download earnings and wallet records",
        })}
      >
        <DataExport booster />
      </WalletHistory>
      <WalletHistory
        title={t("booster.withdrawalRequests", {
          defaultValue: "Withdrawal requests",
        })}
        {...(data ? { count: data.withdrawals.length } : {})}
        description={t("booster.heldFundsTransferStatusAndProof", {
          defaultValue: "Held funds, transfer status and proof",
        })}
        triggerRef={withdrawalSummary}
      >
        {!data ? (
          <p role="status">
            {resource.loading
              ? t("booster.loadingWithdrawals", {
                  defaultValue: "Loading withdrawals…",
                })
              : t("booster.refreshYourWalletToCheckWithdrawals", {
                  defaultValue: "Refresh your wallet to check withdrawals.",
                })}
          </p>
        ) : data.withdrawals.length ? (
          data.withdrawals.map((row) => (
            <WalletRecordLink
              key={row.id}
              title={t("booster.withdrawal", {
                defaultValue: "{{amount}} withdrawal",
                amount: usd(row.amount_minor, locale),
              })}
              description={
                <>
                  <LocalTime value={row.created_at} /> {" · "}
                  {"BNB Smart Chain"}
                </>
              }
              status={withdrawalLabel(row.state, t)}
              href={walletReceiptHref(params, "withdrawal", row.id)}
              action={t("booster.viewWithdrawal", {
                defaultValue: "View withdrawal",
              })}
            />
          ))
        ) : (
          <p>
            {t("booster.noWithdrawalRequestsYet", {
              defaultValue: "No withdrawal requests yet.",
            })}
          </p>
        )}
      </WalletHistory>
    </div>
  );
}
