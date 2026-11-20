import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import { useEffect, useId, useSyncExternalStore, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { useResource } from "../orders/resource";
import { Link } from "../portal-router";
import { balanceSchema, usd, walletChanged } from "./model";
import "./wallet.css";
import "./balance.css";
import { Icon } from "../ui/icon";
import WalletActions from "./actions";
import { SpendingCreditSummary } from "./summary";

export function useWalletBalance(booster = false) {
  const resource = useResource(
    (booster ? "/booster" : "") + "/wallet/balance",
    balanceSchema,
  );
  const { reload } = resource;
  useEffect(() => {
    const visible = () => {
      if (!document.hidden) reload();
    };
    window.addEventListener(walletChanged, reload);
    window.addEventListener("focus", visible);
    document.addEventListener("visibilitychange", visible);
    const timer = window.setInterval(visible, 60000);
    return () => {
      window.removeEventListener(walletChanged, reload);
      window.removeEventListener("focus", visible);
      document.removeEventListener("visibilitychange", visible);
      window.clearInterval(timer);
    };
  }, [reload]);
  return resource;
}
const subscribe = () => () => undefined;
const walletSlot = () => document.getElementById("customer-wallet-slot");
const noServerSlot = () => null;
export function WalletHeader({ booster = false }: { booster?: boolean }) {
  const host = useSyncExternalStore(subscribe, walletSlot, noServerSlot);
  return host
    ? createPortal(<WalletNavBalance booster={booster} />, host)
    : null;
}
/** Cash plus credit, for the compact chip below 1024 (DESIGN §6.9). */
function walletTotal(cash: string, credit: string) {
  try {
    return String(BigInt(cash) + BigInt(credit));
  } catch {
    return cash;
  }
}
/**
 * The wallet chip (DESIGN §6.9): one button, wallet icon plus
 * "USD 120.00 cash · USD 5.00 credit" (total only below 1024), opening a
 * popover breakdown with Top up. Customers always see credit, including
 * USD 0.00; boosters only when it is not zero. The accessible name names
 * both balances and is unchanged from the earlier chip.
 */
function WalletNavBalance({ booster }: { booster: boolean }) {
  const { t, locale, i18n } = useI18n("account");
  const { data, error } = useWalletBalance(booster);
  const id = useId().replace(/:/g, "");
  const popover = `wallet-breakdown-${id}`;
  const credit = !!data && (!booster || data.promo_available_minor !== "0");
  const wallet = booster ? "/booster/wallet" : "/account/wallet";
  const close = (event: MouseEvent<HTMLElement>) => {
    try {
      event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
    } catch {
      // Already hidden.
    }
  };
  return (
    <div className="wallet-chip">
      <button
        type="button"
        className="wallet-chip-button"
        popoverTarget={popover}
        aria-label={
          data
            ? t("walletHeader.walletCashSpendingCredit", {
                defaultValue:
                  "Wallet, cash {{amount}}, spending credit {{amount1}}",
                amount: usd(data.available_minor, locale),
                amount1: usd(data.promo_available_minor, locale),
              })
            : error
              ? t("walletHeader.openWalletBalanceUnavailable", {
                  defaultValue: "Open wallet. Balance unavailable",
                })
              : t("walletHeader.openWalletLoadingBalance", {
                  defaultValue: "Open wallet. Loading balance",
                })
        }
      >
        <Icon name="wallet" />
        {data ? (
          <>
            <span className="wallet-chip-full" aria-hidden="true">
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="walletHeader.cashSummary"
                defaults="<detail/> cash <content/>"
                values={{}}
                components={{
                  detail: (
                    <span className="wallet-chip-amount">
                      {usd(data.available_minor, locale)}
                    </span>
                  ),
                  content: (
                    <>
                      {" "}
                      {credit && (
                        <>
                          <span className="wallet-chip-dot"> · </span>
                          <span className="wallet-chip-amount">
                            {usd(data.promo_available_minor, locale)}
                          </span>{" "}
                          {t("walletHeader.creditLabel", {
                            defaultValue: "credit",
                          })}
                        </>
                      )}{" "}
                    </>
                  ),
                }}
              />
            </span>
            <span className="wallet-chip-compact" aria-hidden="true">
              <span className="wallet-chip-amount">
                {usd(
                  credit
                    ? walletTotal(
                        data.available_minor,
                        data.promo_available_minor,
                      )
                    : data.available_minor,
                  locale,
                )}
              </span>
            </span>
          </>
        ) : (
          <span className="wallet-chip-status" aria-hidden="true">
            {error
              ? t("walletHeader.balanceUnavailable", {
                  defaultValue: "Balance unavailable",
                })
              : t("walletHeader.loadingBalance", {
                  defaultValue: "Loading balance…",
                })}
          </span>
        )}
      </button>
      <div
        id={popover}
        className="wallet-chip-popover"
        popover="auto"
        role="dialog"
        aria-label={t("walletHeader.walletBalance", {
          defaultValue: "Wallet balance",
        })}
      >
        {data ? (
          <dl className="wallet-chip-breakdown">
            <div>
              <dt>{t("walletHeader.cash", { defaultValue: "Cash" })}</dt>
              <dd className="wallet-chip-amount">
                {usd(data.available_minor, locale)}
              </dd>
            </div>
            {credit && (
              <div>
                <dt>
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey="walletHeader.credit"
                    defaults="Credit <content/>"
                    values={{}}
                    components={{
                      content: (
                        <small>
                          {t("walletHeader.canTBeWithdrawn", {
                            defaultValue: "Can’t be withdrawn",
                          })}
                        </small>
                      ),
                    }}
                  />
                </dt>
                <dd className="wallet-chip-amount">
                  {usd(data.promo_available_minor, locale)}
                </dd>
              </div>
            )}
            {data.held_minor !== "0" && (
              <div>
                <dt>
                  {t("walletHeader.heldForWithdrawals", {
                    defaultValue: "Held for withdrawals",
                  })}
                </dt>
                <dd className="wallet-chip-amount">
                  {usd(data.held_minor, locale)}
                </dd>
              </div>
            )}
          </dl>
        ) : (
          <p className="wallet-chip-state">
            {error
              ? t("walletHeader.balanceUnavailable2", {
                  defaultValue: "Balance unavailable.",
                })
              : t("walletHeader.loadingBalance", {
                  defaultValue: "Loading balance…",
                })}
          </p>
        )}
        {data?.frozen && (
          <p className="wallet-chip-state">
            {t("walletHeader.spendingAndWithdrawalsArePausedForA", {
              defaultValue:
                "Spending and withdrawals are paused for a payment review.",
            })}
          </p>
        )}
        <div className="wallet-chip-actions">
          {!booster && (
            <Link
              className="btn"
              data-variant="primary"
              to={`${wallet}?action=topup`}
              onClick={close}
            >
              {t("walletHeader.topUp", { defaultValue: "Top up" })}
            </Link>
          )}
          <Link
            className="btn"
            data-variant={booster ? "primary" : "quiet"}
            to={wallet}
            onClick={close}
          >
            {t("walletHeader.openWallet", { defaultValue: "Open wallet" })}
          </Link>
        </div>
      </div>
    </div>
  );
}
export function WalletOverviewCard({
  user,
  booster = false,
  compactProfile = false,
}: {
  user?: string | undefined;
  booster?: boolean;
  compactProfile?: boolean;
}) {
  const { t, locale, i18n } = useI18n("wallet");
  const { data, error, reload } = useWalletBalance(booster);
  return (
    <section
      className={`account-panel wallet-overview${compactProfile ? " wallet-profile-summary" : ""}`}
    >
      <div className="account-panel-heading">
        <h2>{t("balance.yourWallet", { defaultValue: "Your wallet" })}</h2>
        <Link to={booster ? "/booster/wallet" : "/account/wallet"}>
          {compactProfile
            ? t("balance.walletDetails", { defaultValue: "Wallet details" })
            : t("balance.activity", { defaultValue: "Activity" })}
        </Link>
      </div>
      {compactProfile ? (
        data ? (
          <>
            <dl className="wallet-profile-facts">
              <div>
                <dt>
                  {t("balance.availableCash", {
                    defaultValue: "Available cash",
                  })}
                </dt>
                <dd>{usd(data.available_minor, locale)}</dd>
              </div>
              <div>
                <dt>
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey="balance.heldHint"
                    defaults="Held for withdrawals <content/>"
                    values={{}}
                    components={{
                      content: (
                        <small>
                          {t("balance.alreadyExcludedFromAvailableCash", {
                            defaultValue:
                              "Already excluded from available cash",
                          })}
                        </small>
                      ),
                    }}
                  />
                </dt>
                <dd>{usd(data.held_minor, locale)}</dd>
              </div>
              <div>
                <dt>
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey="balance.spendingCredit"
                    defaults="Spending credit <content/>"
                    values={{}}
                    components={{
                      content: (
                        <small>
                          {t("balance.cannotBeWithdrawn", {
                            defaultValue: "Cannot be withdrawn",
                          })}
                        </small>
                      ),
                    }}
                  />
                </dt>
                <dd>{usd(data.promo_available_minor, locale)}</dd>
              </div>
            </dl>
            {data.promo_available_minor !== "0" && (
              <Disclosure
                className="wallet-credit-details"
                summary={t("balance.creditDetails", {
                  defaultValue: "Credit details",
                })}
              >
                <dl className="wallet-credit-categories">
                  {(
                    [
                      [
                        "shop",
                        t("balance.shop", { defaultValue: "Shop" }),
                        data.eligible_promo_by_category.shop,
                      ],
                      [
                        "accounts",
                        t("balance.accounts", { defaultValue: "Accounts" }),
                        data.eligible_promo_by_category.accounts,
                      ],
                      [
                        "boosting",
                        t("balance.boosting", { defaultValue: "Boosting" }),
                        data.eligible_promo_by_category.boosting,
                      ],
                    ] as const
                  )
                    .filter(([, , amount]) => amount !== "0")
                    .map(([key, label, amount]) => (
                      <div key={key}>
                        <dt>
                          {t("balance.categoryLimit", {
                            defaultValue: "{{label}} category limit",
                            label: label,
                          })}
                        </dt>
                        <dd>
                          {t("balance.upTo", {
                            defaultValue: "Up to {{amount}}",
                            amount: usd(amount, locale),
                          })}
                        </dd>
                      </div>
                    ))}
                </dl>
                <p>
                  {t("balance.categoriesMayShareTheSameCreditThese", {
                    defaultValue:
                      "Categories may share the same credit. These limits are not separate balances.",
                  })}
                </p>
                <p>
                  {t("balance.usedBeforeCashForEligiblePurchasesSpending", {
                    defaultValue:
                      "Used before cash for eligible purchases. Spending credit cannot be withdrawn and has no expiry.",
                  })}
                </p>
              </Disclosure>
            )}
          </>
        ) : (
          <p role="status">
            {error
              ? t(
                  "balance.walletInformationIsUnavailableRefreshBeforeReviewing",
                  {
                    defaultValue:
                      "Wallet information is unavailable. Refresh before reviewing available funds.",
                  },
                )
              : t("balance.loadingWalletBalance", {
                  defaultValue: "Loading wallet balance…",
                })}
          </p>
        )
      ) : (
        <>
          <p className="wallet-caption">
            {t("balance.availableCash", { defaultValue: "Available cash" })}
          </p>
          {/* Not money until there is an amount: no champagne (D1). */}
          <strong
            className="wallet-figure"
            data-state={data ? undefined : error ? "unavailable" : "loading"}
          >
            {data
              ? usd(data.available_minor, locale)
              : error
                ? t("balance.unavailable", { defaultValue: "Unavailable" })
                : t("balance.loading", { defaultValue: "Loading…" })}
          </strong>
          {data && (
            <p>
              {t("balance.heldForWithdrawals2", {
                defaultValue: "{{amount}} held for withdrawals",
                amount: usd(data.held_minor, locale),
              })}
            </p>
          )}
          {booster && data && (
            <p>
              {t("balance.agreedEarningsAwaitingReleaseTheseFunds", {
                defaultValue:
                  "{{amount}} agreed earnings awaiting release. These funds are not available to withdraw.",
                amount: usd(data.pending_earnings_minor, locale),
              })}
            </p>
          )}
          {data && <SpendingCreditSummary balance={data} />}
        </>
      )}
      {data?.frozen && (
        <p role="status">
          {t("balance.spendingAndWithdrawalsArePausedForA", {
            defaultValue:
              "Spending and withdrawals are paused for a payment review.",
          })}
        </p>
      )}
      {!!error && (
        <button className="account-text-action" type="button" onClick={reload}>
          {t("balance.refreshBalance", { defaultValue: "Refresh balance" })}
        </button>
      )}
      <WalletActions user={user} frozen={data?.frozen} booster={booster} />
    </section>
  );
}
