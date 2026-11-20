import { topupLabel, withdrawalLabel } from "./labels";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { LocalTime } from "../ui/local-time";
import { Disclosure } from "../ui/primitives/disclosure";
import { useContext, useEffect, useRef, useState } from "react";
import { Action } from "../catalog/controls";
import { RegionError } from "../ui/feedback";
import { AuthorizedIdentity } from "../identity/frame";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "../portal-router";
import { useResource } from "../orders/resource";
import { continueToProvider } from "../payments/provider-navigation";
import {
  usd,
  creditCategoryLabel,
  uuid,
  walletSchema,
  walletChanged,
  type Topup,
  type Withdrawal,
} from "./model";
import WalletActions, { walletOrderContext } from "./actions";
import WalletActivity from "./activity";
import { SpendingCreditSummary } from "./summary";
import SelectedGrant from "./grant-receipt";
import { PreparationDialog } from "../payments/preparation-dialog";
import { WorkspaceDialog } from "../ui/detail-dialog";
import {
  WalletHistory,
  WalletRecordLink,
  walletReceiptHref,
} from "./presentation";
import "../payments/workspace.css";
import "./wallet.css";

export const topupStatus: Record<string, string> = {
  new: "Preparing your invoice",
  creating: "Preparing your invoice",
  awaiting_payment: "Awaiting payment",
  confirming: "Verifying payment",
  settled: "Credited to wallet",
  review: "Finance review",
  terms_review: "Finance review of invoice terms",
  uncertain: "Checking invoice with NOWPayments",
  failed: "Failed",
  expired: "Expired",
};
export const withdrawalStatus: Record<string, string> = {
  pending: "Held for review",
  processing: "Staff handling withdrawal",
  completed: "Withdrawal completed",
  failed: "Failed · hold released",
};
function TopupRow({ item }: { item: Topup }) {
  const { t, locale, i18n } = useI18n("wallet");
  const canPay = item.state === "awaiting_payment" && !!item.checkout_url;
  return (
    <article className="wallet-record">
      <h3>
        {t("page.topUp", {
          defaultValue: "{{amount}} top-up",
          amount: usd(item.amount_minor, locale),
        })}
      </h3>
      <p>{topupLabel(item.state, t)}</p>
      <p>
        {t("page.exchangeRateProcessingFeePaid", {
          defaultValue:
            "{{value}} exchange rate · Processing fee paid by {{value1}}",
          value:
            item.rate_mode === "fixed"
              ? t("page.fixed", { defaultValue: "Fixed" })
              : t("page.floating", { defaultValue: "Floating" }),
          value1:
            item.fee_mode === "customer"
              ? t("page.you", { defaultValue: "you" })
              : "PLAYORA",
        })}
      </p>
      {["review", "terms_review", "uncertain"].includes(item.state) ? (
        <p>
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="page.keepThisRequestForReferenceIfYou"
            defaults="Keep this request for reference. <link/> if you need help."
            values={{}}
            components={{
              link: (
                <Link to="/support">
                  {t("page.contactSupport", {
                    defaultValue: "Contact support",
                  })}
                </Link>
              ),
            }}
          />
        </p>
      ) : null}
      {canPay && (
        <Action
          onClick={() => {
            continueToProvider(item.checkout_url ?? "");
          }}
        >
          {t("page.continueToNOWPayments", {
            defaultValue: "Continue to NOWPayments",
          })}
        </Action>
      )}
      <small>
        <LocalTime value={item.created_at} /> · {item.id}
      </small>
    </article>
  );
}
export function WithdrawalRow({ item }: { item: Withdrawal }) {
  const { t, locale, i18n, formatMinor } = useI18n("wallet");
  return (
    <article className="wallet-record">
      <h3>
        {t("page.withdrawal", {
          defaultValue: "{{amount}} withdrawal",
          amount: usd(item.amount_minor, locale),
        })}
      </h3>
      <p>{withdrawalLabel(item.state, t)}</p>
      <p>
        {t("page.uSDTBNBSmartChain", {
          defaultValue: "{{value}} USDT · BNB Smart Chain",
          value: formatMinor(item.amount_minor),
        })}
      </p>
      <Disclosure
        summary={t("page.destinationAndTransferDetails", {
          defaultValue: "Destination and transfer details",
        })}
      >
        <p>
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="page.receivingAddress"
            defaults="Receiving address <code/>"
            values={{}}
            components={{ code: <code dir="ltr">{item.address}</code> }}
          />
        </p>
        {item.sent_at && (
          <p>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="page.transferSent"
              defaults="Transfer sent <time/>"
              values={{}}
              components={{ time: <LocalTime value={item.sent_at} /> }}
            />
          </p>
        )}
        {!!item.transaction_hash && (
          <p>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="page.transactionHashRecordedByStaff"
              defaults="Transaction hash recorded by staff <code/>"
              values={{}}
              components={{
                code: <code dir="ltr">{item.transaction_hash}</code>,
              }}
            />
          </p>
        )}
      </Disclosure>
      {item.reason && (
        <p>
          {t("page.reasonFromStaff", {
            defaultValue: "Reason from staff · {{reason}}",
            reason: item.reason,
          })}
        </p>
      )}
      <small>
        <LocalTime value={item.created_at} /> · {item.id}
      </small>
    </article>
  );
}
function AutoCheckout({
  id,
  user,
  topup,
  error,
  returnFocus,
  missing,
  onActiveChange,
}: {
  id: string;
  user: string;
  topup?: Topup | undefined;
  error: unknown;
  returnFocus: React.RefObject<HTMLElement | null>;
  missing: boolean;
  onActiveChange: (active: boolean) => void;
}) {
  const location = useLocation(),
    navigate = useNavigate();
  const [armed, setArmed] = useState(() => {
    const state = location.state as {
      prepareWalletTopup?: unknown;
      walletUser?: unknown;
    } | null;
    return (
      !!user &&
      !!id &&
      state?.prepareWalletTopup === id &&
      state.walletUser === user
    );
  });
  const used = useRef(false),
    consumed = useRef(false);
  useEffect(() => {
    if (!armed || consumed.current) return;
    consumed.current = true;
    void navigate(location.pathname + location.search, {
      replace: true,
      state: null,
    });
  }, [armed, location.pathname, location.search, navigate]);
  const ready = topup?.state === "awaiting_payment" && topup.checkout_url;
  const reviewing =
    topup && !["new", "creating", "awaiting_payment"].includes(topup.state);
  if (armed && (error || missing || reviewing)) setArmed(false);
  useEffect(() => {
    if (!armed || !ready || error || missing || reviewing || used.current)
      return;
    const timer = window.setTimeout(() => {
      if (used.current) return;
      used.current = true;
      try {
        continueToProvider(ready);
      } catch {
        setArmed(false);
      }
    }, 0);
    return () => {
      window.clearTimeout(timer);
    };
  }, [armed, ready, error, missing, reviewing]);
  useEffect(() => {
    const returned = (event: PageTransitionEvent) => {
      if (event.persisted) {
        used.current = true;
        setArmed(false);
      }
    };
    window.addEventListener("pageshow", returned);
    return () => {
      window.removeEventListener("pageshow", returned);
    };
  }, []);
  const active = armed && !error && !missing && !reviewing;
  useEffect(() => {
    onActiveChange(active);
    return () => {
      onActiveChange(false);
    };
  }, [active, onActiveChange]);
  if (!armed || error || missing || reviewing) return null;
  return (
    <PreparationDialog
      active
      wallet
      returnFocus={returnFocus}
      supportHref="/support"
      onDismiss={() => {
        used.current = true;
        setArmed(false);
      }}
    />
  );
}
export default function WalletPage() {
  const { t, locale, i18n } = useI18n("wallet");
  const user = useContext(AuthorizedIdentity)?.session.user?.id ?? "";
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const [checkoutActive, setCheckoutActive] = useState(() => {
    const state = location.state as {
      prepareWalletTopup?: unknown;
      walletUser?: unknown;
    } | null;
    return (
      !!user &&
      !!params.get("topup") &&
      state?.prepareWalletTopup === params.get("topup") &&
      state.walletUser === user
    );
  });
  const returnFocus = useRef<HTMLHeadingElement>(null);
  const topupSummary = useRef<HTMLButtonElement>(null);
  const withdrawalSummary = useRef<HTMLButtonElement>(null);
  const topupID = params.get("topup") ?? "";
  const navigationState = location.state as {
    prepareWalletTopup?: unknown;
    walletUser?: unknown;
  } | null;
  const autoPreparing =
    !!user &&
    navigationState?.prepareWalletTopup === topupID &&
    navigationState.walletUser === user;
  const withdrawalID = params.get("withdrawal") ?? "";
  const orderParam = params.get("order") ?? "";
  const order = uuid.test(orderParam)
    ? orderParam
    : uuid.test(topupID) && user
      ? walletOrderContext(user, topupID)
      : "";
  const selected = new URLSearchParams();
  if (uuid.test(topupID)) selected.set("topup", topupID);
  if (uuid.test(withdrawalID)) selected.set("withdrawal", withdrawalID);
  const wallet = useResource(
    "/wallet" + (selected.size ? "?" + selected.toString() : ""),
    walletSchema,
  );
  const data = wallet.data;
  const { reload } = wallet;
  const preparing = data?.topups.some(
    (v) => v.id === topupID && ["new", "creating"].includes(v.state),
  );
  const pending =
    data?.topups.some((v) =>
      [
        "new",
        "creating",
        "awaiting_payment",
        "confirming",
        "uncertain",
      ].includes(v.state),
    ) ||
    data?.withdrawals.some((v) => ["pending", "processing"].includes(v.state));
  useEffect(() => {
    const check = () => {
      if (!document.hidden) reload();
    };
    window.addEventListener(walletChanged, reload);
    window.addEventListener("focus", check);
    const timer = pending
      ? window.setInterval(check, preparing ? 2500 : 15000)
      : undefined;
    return () => {
      window.removeEventListener(walletChanged, reload);
      window.removeEventListener("focus", check);
      window.clearInterval(timer);
    };
  }, [reload, pending, preparing]);
  const selectedTopup = data?.topups.find((v) => v.id === topupID);
  const selectedWithdrawal = data?.withdrawals.find(
    (v) => v.id === withdrawalID,
  );
  return (
    <div className="wallet-page">
      {!data && wallet.loading && (
        <p role="status" className="ui-visually-hidden">
          {t("page.loadingYourWallet", {
            defaultValue: "Loading your wallet…",
          })}
        </p>
      )}
      <section
        className="account-panel wallet-overview"
        aria-label={t("page.yourWalletBalance", {
          defaultValue: "Your wallet balance",
        })}
      >
        <div className="account-panel-heading">
          <h2 ref={returnFocus} tabIndex={-1}>
            {t("page.yourWallet", { defaultValue: "Your wallet" })}
          </h2>
          {data && (
            <button
              className="account-text-action"
              type="button"
              disabled={wallet.loading}
              onClick={reload}
            >
              {t("page.refreshWallet", { defaultValue: "Refresh wallet" })}
            </button>
          )}
        </div>
        {/* One PanelState for the failed region (§6.6): no page banner and
            no second refresh. */}
        {!data && !wallet.loading && (
          <RegionError
            error={wallet.error}
            message={t("page.weCouldnTLoadYourWallet", {
              defaultValue: "We couldn’t load your wallet.",
            })}
            retry={reload}
          />
        )}
        {(data || wallet.loading) && (
          <div className="wallet-balance-grid">
            <div>
              <p className="wallet-caption">
                {t("page.availableCash", { defaultValue: "Available cash" })}
              </p>
              <strong
                className="wallet-figure"
                data-state={data ? undefined : "unavailable"}
              >
                {data ? usd(data.available_minor, locale) : "—"}
              </strong>
            </div>
            {data && (
              <div>
                <p className="wallet-caption">
                  {t("page.heldForWithdrawals", {
                    defaultValue: "Held for withdrawals",
                  })}
                </p>
                <strong className="wallet-secondary-figure">
                  {usd(data.held_minor, locale)}
                </strong>
                <p className="wallet-caption">
                  {t("page.alreadyExcludedFromAvailableCash", {
                    defaultValue: "Already excluded from available cash",
                  })}
                </p>
              </div>
            )}
          </div>
        )}
        {data && <SpendingCreditSummary balance={data} />}
        {data?.frozen && (
          <p role="alert">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="page.spendingAndWithdrawalsArePausedWhileFinance"
              defaults="Spending and withdrawals are paused while Finance reviews a payment. <link/>"
              values={{}}
              components={{
                link: (
                  <Link to="/support">
                    {t("page.contactSupport", {
                      defaultValue: "Contact support",
                    })}
                  </Link>
                ),
              }}
            />
          </p>
        )}
        <WalletActions user={user} frozen={data?.frozen} unknown={!data} />
      </section>
      {order && (
        <p>
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="page.payForItFromYour"
            defaults="<link/> · Pay for it from your wallet there."
            values={{}}
            components={{
              link: (
                <Link to={`/orders/${order}?section=payment`}>
                  {t("page.backToYourOrder", {
                    defaultValue: "Back to your order",
                  })}
                </Link>
              ),
            }}
          />
        </p>
      )}
      {topupID && (
        <AutoCheckout
          key={topupID}
          id={topupID}
          user={user}
          topup={selectedTopup}
          error={wallet.error}
          missing={!!wallet.data && !wallet.loading && !selectedTopup}
          returnFocus={returnFocus}
          onActiveChange={setCheckoutActive}
        />
      )}
      {(topupID || withdrawalID) && (
        <WorkspaceDialog
          open={
            !checkoutActive &&
            !autoPreparing &&
            !uuid.test(params.get("entry") ?? "") &&
            !uuid.test(params.get("grant") ?? "") &&
            !["topup", "withdraw"].includes(params.get("action") ?? "")
          }
          title={
            topupID
              ? t("page.yourTopUp", { defaultValue: "Your top-up" })
              : t("page.yourWithdrawal", { defaultValue: "Your withdrawal" })
          }
          fallbackFocus={topupID ? topupSummary : withdrawalSummary}
          onClose={() => {
            const next = new URLSearchParams(params);
            if (order) next.set("order", order);
            next.delete("topup");
            next.delete("withdrawal");
            setParams(next);
          }}
        >
          {selectedTopup ? (
            <>
              <TopupRow item={selectedTopup} />
              {order && selectedTopup.state === "settled" && (
                <p>
                  <Link
                    className="button"
                    to={`/orders/${order}?section=payment`}
                  >
                    {t("page.backToYourOrder", {
                      defaultValue: "Back to your order",
                    })}
                  </Link>
                </p>
              )}
            </>
          ) : selectedWithdrawal ? (
            <WithdrawalRow item={selectedWithdrawal} />
          ) : (
            <p role="status">
              {wallet.loading
                ? t("page.checkingTheRequest", {
                    defaultValue: "Checking the request…",
                  })
                : t("page.thisRequestCouldNotBeFoundIn", {
                    defaultValue:
                      "This request could not be found in your wallet. Contact support with its reference.",
                  })}
            </p>
          )}
        </WorkspaceDialog>
      )}
      {/* 04 §12.4: pending top-ups and withdrawals, then history. They
          wait for the wallet; its failure is stated once, above. */}
      {(data || wallet.loading) && (
        <>
          <WalletHistory
            title={t("page.recentTopUps", { defaultValue: "Recent top-ups" })}
            {...(data ? { count: data.topups.length } : {})}
            description={t("page.paymentStatusAndReceipts", {
              defaultValue: "Payment status and receipts",
            })}
            triggerRef={topupSummary}
          >
            {!data ? (
              <p role="status">
                {t("page.loadingTopUps", { defaultValue: "Loading top-ups…" })}
              </p>
            ) : data.topups.length ? (
              data.topups.map((v) => (
                <WalletRecordLink
                  key={v.id}
                  title={t("page.topUp", {
                    defaultValue: "{{amount}} top-up",
                    amount: usd(v.amount_minor, locale),
                  })}
                  description={<LocalTime value={v.created_at} />}
                  status={topupLabel(v.state, t)}
                  href={walletReceiptHref(params, "topup", v.id)}
                  action={
                    v.state === "awaiting_payment"
                      ? t("page.continueTopUp", {
                          defaultValue: "Continue top-up",
                        })
                      : t("page.viewTopUp", { defaultValue: "View top-up" })
                  }
                />
              ))
            ) : (
              <p>
                {t("page.noTopUpsYet", { defaultValue: "No top-ups yet." })}
              </p>
            )}
          </WalletHistory>
          <WalletHistory
            title={t("page.withdrawalRequests", {
              defaultValue: "Withdrawal requests",
            })}
            {...(data ? { count: data.withdrawals.length } : {})}
            description={t("page.heldFundsTransferStatusAndProof", {
              defaultValue: "Held funds, transfer status and proof",
            })}
            triggerRef={withdrawalSummary}
          >
            {!data ? (
              <p role="status">
                {t("page.loadingWithdrawals", {
                  defaultValue: "Loading withdrawals…",
                })}
              </p>
            ) : data.withdrawals.length ? (
              data.withdrawals.map((v) => (
                <WalletRecordLink
                  key={v.id}
                  title={t("page.withdrawal", {
                    defaultValue: "{{amount}} withdrawal",
                    amount: usd(v.amount_minor, locale),
                  })}
                  description={
                    <>
                      <LocalTime value={v.created_at} /> {" · "}
                      {"BNB Smart Chain"}
                    </>
                  }
                  status={withdrawalLabel(v.state, t)}
                  href={walletReceiptHref(params, "withdrawal", v.id)}
                  action={t("page.viewWithdrawal", {
                    defaultValue: "View withdrawal",
                  })}
                />
              ))
            ) : (
              <p>
                {t("page.noWithdrawalRequestsYet", {
                  defaultValue: "No withdrawal requests yet.",
                })}
              </p>
            )}
          </WalletHistory>
        </>
      )}
      {data && (
        <>
          {uuid.test(params.get("grant") ?? "") && (
            <SelectedGrant
              key={params.get("grant")}
              endpoint="/wallet"
              id={params.get("grant") ?? ""}
              fallbackFocus={returnFocus}
            />
          )}
          <WalletActivity />
          {data.grants.length > 0 && (
            <WalletHistory
              title={t("page.yourSpendingCredit", {
                defaultValue: "Your spending credit",
              })}
              count={data.grants.length}
              description={t("page.grantAmountsAndEligiblePurchases", {
                defaultValue: "Grant amounts and eligible purchases",
              })}
            >
              {data.grants.map((grant) => (
                <WalletRecordLink
                  key={grant.id}
                  title={t("page.remainingOf", {
                    defaultValue: "{{amount}} remaining of {{amount1}}",
                    amount: usd(grant.remaining_minor, locale),
                    amount1: usd(grant.amount_minor, locale),
                  })}
                  description={t("page.forNoExpiryCannotBe", {
                    defaultValue:
                      "For {{value}} · No expiry · Cannot be withdrawn",
                    value: grant.categories
                      .map((category) => creditCategoryLabel(category, t))
                      .join(", "),
                  })}
                  href={walletReceiptHref(params, "grant", grant.id)}
                  action={t("page.viewCreditGrant", {
                    defaultValue: "View credit grant",
                  })}
                />
              ))}
            </WalletHistory>
          )}
        </>
      )}
    </div>
  );
}
