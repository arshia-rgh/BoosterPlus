import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import { useEffect, useRef } from "react";
import { Link } from "../portal-router";
import WalletActions from "./actions";
import type { useWalletBalance } from "./balance";
import { usd, walletSchema } from "./model";
import { useResource } from "../orders/resource";
import "./wallet.css";

export default function OverviewWallet({
  user,
  wallet,
  retry,
}: {
  user?: string | undefined;
  wallet: ReturnType<typeof useWalletBalance>;
  retry: boolean;
}) {
  const { t, i18n, locale } = useI18n("wallet");
  const { data, error, loading, reload } = wallet;
  const failed = !data && !!error;
  const refreshing = failed && loading;
  const card = useRef<HTMLElement>(null);
  const retried = useRef(false);
  useEffect(() => {
    if (failed || !retried.current) return;
    retried.current = false;
    // The retry button has gone with the failure; keep keyboard users here.
    if (document.activeElement === document.body)
      card.current?.focus({ preventScroll: true });
  }, [failed]);
  // Customers always see their credit, including USD 0.00 (DESIGN §6.8);
  // the category terms appear only when there is credit to spend.
  const credit = data && data.promo_available_minor !== "0";
  // 04 §12.1: Withdraw only while cash is above the published minimum, which
  // comes with the wallet's settings. Unknown, it says so instead.
  const settings = useResource("/wallet", walletSchema);
  const minimum = settings.data?.settings.min_withdraw_minor;
  const withdrawable =
    !!data &&
    minimum !== undefined &&
    BigInt(data.available_minor) > BigInt(minimum);
  return (
    <section className="account-panel overview-wallet" ref={card} tabIndex={-1}>
      <div className="account-panel-heading overview-panel-heading">
        <h2>
          {t("overviewWallet.yourWallet", { defaultValue: "Your wallet" })}
        </h2>
        <Link to="/account/wallet">
          {t("overviewWallet.viewWallet", { defaultValue: "View wallet" })}
        </Link>
      </div>
      {data ? (
        <>
          <p className="overview-wallet-caption">
            {t("overviewWallet.availableCash", {
              defaultValue: "Available cash",
            })}
          </p>
          <strong
            className={`overview-wallet-figure${data.available_minor === "0" ? " is-zero" : ""}`}
          >
            {usd(data.available_minor, locale)}
          </strong>
          {data.held_minor !== "0" && (
            <p className="overview-wallet-caption">
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="overviewWallet.heldForWithdrawals"
                defaults="<money>{{amount}}</money> held for withdrawals"
                values={{ amount: usd(data.held_minor, locale) }}
                components={{ money: <span className="money" /> }}
              />
            </p>
          )}
        </>
      ) : failed ? (
        <p className="overview-wallet-state">
          {t("overviewWallet.balanceUnavailable", {
            defaultValue: "Balance unavailable",
          })}
        </p>
      ) : (
        <p className="overview-wallet-state is-loading" role="status">
          {t("overviewWallet.loadingBalance", {
            defaultValue: "Loading balance…",
          })}
        </p>
      )}
      {data && (
        <div className="overview-wallet-credit">
          <dl>
            <div>
              <dt>
                {t("overviewWallet.spendingCredit", {
                  defaultValue: "Spending credit",
                })}
              </dt>
              <dd
                className={
                  data.promo_available_minor === "0" ? "is-zero" : undefined
                }
              >
                {usd(data.promo_available_minor, locale)}
              </dd>
            </div>
          </dl>
          <p className="overview-wallet-caption">
            {t("overviewWallet.cannotBeWithdrawn", {
              defaultValue: "Cannot be withdrawn",
            })}
          </p>
        </div>
      )}
      {credit && (
        <div className="overview-wallet-credit-terms">
          <Disclosure
            className="wallet-credit-details"
            summary={t("overviewWallet.creditDetails", {
              defaultValue: "Credit details",
            })}
          >
            <dl className="wallet-credit-categories">
              {(
                [
                  [
                    "shop",
                    t("overviewWallet.shop", { defaultValue: "Shop" }),
                    data.eligible_promo_by_category.shop,
                  ],
                  [
                    "accounts",
                    t("overviewWallet.accounts", { defaultValue: "Accounts" }),
                    data.eligible_promo_by_category.accounts,
                  ],
                  [
                    "boosting",
                    t("overviewWallet.boosting", { defaultValue: "Boosting" }),
                    data.eligible_promo_by_category.boosting,
                  ],
                ] as const
              )
                .filter(([, , amount]) => amount !== "0")
                .map(([key, label, amount]) => (
                  <div key={key}>
                    <dt>{label}</dt>
                    <dd>
                      <Trans
                        i18n={i18n}
                        t={t}
                        i18nKey="overviewWallet.upTo"
                        defaults="Up to <money>{{amount}}</money>"
                        values={{ amount: usd(amount, locale) }}
                        components={{ money: <span className="money" /> }}
                      />
                    </dd>
                  </div>
                ))}
            </dl>
            <p>
              {t("overviewWallet.categoriesMayShareTheSameCreditThese", {
                defaultValue:
                  "Categories may share the same credit. These limits are not separate balances.",
              })}
            </p>
            <p>
              {t("overviewWallet.usedBeforeCashForEligiblePurchasesSpending", {
                defaultValue:
                  "Used before cash for eligible purchases. Spending credit cannot be withdrawn and has no expiry.",
              })}
            </p>
          </Disclosure>
        </div>
      )}
      {failed && retry && (
        <button
          className="button compact secondary overview-wallet-retry"
          type="button"
          aria-disabled={refreshing || undefined}
          onClick={() => {
            if (refreshing) return;
            retried.current = true;
            reload();
          }}
        >
          {refreshing
            ? t("overviewWallet.refreshingBalance", {
                defaultValue: "Refreshing balance…",
              })
            : t("overviewWallet.refreshBalance", {
                defaultValue: "Refresh balance",
              })}
        </button>
      )}
      {failed && retry && (
        <span className="ui-visually-hidden" aria-live="polite">
          {refreshing
            ? t("overviewWallet.refreshingBalance", {
                defaultValue: "Refreshing balance…",
              })
            : ""}
        </span>
      )}
      {/* The overview leads with what needs the customer, so Top up is
          secondary here (one primary per view, §6.1). */}
      <WalletActions
        user={user}
        frozen={data?.frozen ?? true}
        withdraw={withdrawable}
        topupVariant="secondary"
      />
      {data &&
        !withdrawable &&
        (minimum !== undefined ? (
          <p className="overview-wallet-caption">
            {t("overviewWallet.youCanWithdrawOnceYourCashIs", {
              defaultValue:
                "You can withdraw once your cash is above {{amount}}.",
              amount: usd(minimum, locale),
            })}
          </p>
        ) : (
          !!settings.error && (
            <p className="overview-wallet-caption">
              {t("overviewWallet.weCouldnTCheckTheMinimumWithdrawalYou", {
                defaultValue:
                  "We couldn’t check the minimum withdrawal. You can withdraw from your wallet page.",
              })}
            </p>
          )
        ))}
      {data?.frozen && withdrawable && (
        <p className="overview-wallet-caption overview-wallet-paused">
          {t("overviewWallet.withdrawalsArePausedForAPaymentReview", {
            defaultValue: "Withdrawals are paused for a payment review.",
          })}
        </p>
      )}
    </section>
  );
}
