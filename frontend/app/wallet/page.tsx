import { topupLabel, withdrawalLabel } from "./labels";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { orderSectionPath } from "../orders/presentation";
import { reloadIfReachable, useRefreshOnReturn } from "../ui/refresh-on-return";
import { LocalTime } from "../ui/local-time";
import { Disclosure } from "../ui/primitives/disclosure";
import { useContext, useEffect, useId, useRef, useState } from "react";
import { Action } from "../catalog/controls";
import { RegionError } from "../ui/feedback";
import { useListRetry } from "../ui/list-retry";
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
import {
  LedgerCard,
  LedgerTable,
  WalletHead,
  topupTone,
  withdrawalTone,
} from "./ledger";
import { ListPill, ListSkeleton } from "../ui/list-rows";
import { Note } from "../ui/note";
import WalletActivity from "./activity";
import { SpendingCreditSummary } from "./summary";
import SelectedGrant from "./grant-receipt";
import { TopupNotice, TopupNoticeAmount } from "./topup-notice";
import { PreparationDialog } from "../payments/preparation-dialog";
import { WorkspaceDialog } from "../ui/detail-dialog";
import { moneyText, walletReceiptHref } from "./presentation";
import "../payments/workspace.css";
import "./wallet.css";

export { topupStatus, withdrawalStatus } from "./labels";
function TopupRow({ item }: { item: Topup }) {
  const { t, locale, i18n } = useI18n("wallet");
  const canPay = item.state === "awaiting_payment" && !!item.checkout_url;
  return (
    <article className="wallet-record">
      <h3>
        {moneyText(
          t("page.topUp", {
            defaultValue: "{{amount}} top-up",
            amount: usd(item.amount_minor, locale),
          }),
        )}
      </h3>
      {item.notice ? (
        <div className="wl-notice-receipt">
          <TopupNoticeAmount notice={item.notice} />
          <TopupNotice notice={item.notice} />
        </div>
      ) : (
        <p>{topupLabel(item.state, t)}</p>
      )}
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
      {!item.notice &&
      ["review", "terms_review", "uncertain"].includes(item.state) ? (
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
          variant="primary"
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
        {moneyText(
          t("page.withdrawal", {
            defaultValue: "{{amount}} withdrawal",
            amount: usd(item.amount_minor, locale),
          }),
        )}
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
  // D5: clear the hand-off whenever it names this top-up, not only while
  // armed. A first read already in review disarms during render, and a
  // state left behind kept the receipt dialog closed (autoPreparing).
  const handedOff =
    !!id &&
    (location.state as { prepareWalletTopup?: unknown } | null)
      ?.prepareWalletTopup === id;
  useEffect(() => {
    if (!handedOff || consumed.current) return;
    consumed.current = true;
    void navigate(location.pathname + location.search, {
      replace: true,
      state: null,
    });
  }, [handedOff, location.pathname, location.search, navigate]);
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
  const { t, i18n, locale, formatMinor } = useI18n("wallet");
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
  const returnFocus = useRef<HTMLElement>(null);
  const balanceHeading = useId();
  // A receipt opened from a link returns focus to its table card on close.
  const topupCard = useRef<HTMLElement>(null);
  const withdrawalCard = useRef<HTMLElement>(null);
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
  // Y4: after a keyboard retry, focus the restored balance.
  const { region, retry } = useListRetry<HTMLDivElement>(
    "/wallet?" + selected.toString(),
    wallet,
  );
  // R-013: no Refresh control; the wallet re-reads on return, and pending
  // top-ups keep their own polling below.
  useRefreshOnReturn(reload);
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
    window.addEventListener(walletChanged, reload);
    const returned = () => {
      if (!document.hidden) reloadIfReachable(reload);
    };
    window.addEventListener("focus", returned);
    const timer = pending
      ? window.setInterval(returned, preparing ? 2500 : 15000)
      : undefined;
    return () => {
      window.removeEventListener(walletChanged, reload);
      window.removeEventListener("focus", returned);
      window.clearInterval(timer);
    };
  }, [reload, pending, preparing]);
  const selectedTopup = data?.topups.find((v) => v.id === topupID);
  const selectedWithdrawal = data?.withdrawals.find(
    (v) => v.id === withdrawalID,
  );
  // R-007: one placeholder until the wallet answers, so the balance never
  // pushes the actions and history down after first paint.
  if (!data && !wallet.error)
    return (
      <ListSkeleton
        label={t("page.loadingYourWallet", {
          defaultValue: "Loading your wallet…",
        })}
        variant="cards"
      />
    );
  const columns = {
    topup: t("canvas.columnTopup", { defaultValue: "Top-up" }),
    rate: t("canvas.columnRate", { defaultValue: "Rate" }),
    status: t("canvas.columnStatus", { defaultValue: "Status" }),
    amount: t("canvas.columnAmount", { defaultValue: "Amount" }),
    request: t("canvas.columnRequest", { defaultValue: "Request" }),
    network: t("canvas.columnNetwork", { defaultValue: "Network" }),
    grant: t("canvas.columnGrant", { defaultValue: "Grant" }),
    date: t("canvas.columnDate", { defaultValue: "Date" }),
  };
  // The board's short pill words; other states keep their receipt label.
  const topupPill = (state: string) =>
    state === "awaiting_payment"
      ? t("canvas.pillWaitingForPayment", {
          defaultValue: "Waiting for payment",
        })
      : ["settled", "credited"].includes(state)
        ? t("canvas.pillCredited", { defaultValue: "Credited" })
        : topupLabel(state, t);
  const withdrawalPill = (state: string) =>
    state === "pending"
      ? t("canvas.pillInReview", { defaultValue: "In review" })
      : state === "completed"
        ? t("canvas.pillPaid", { defaultValue: "Paid" })
        : withdrawalLabel(state, t);
  const explained = data?.topups.some((v) => v.notice);
  const shortfall = params.get("amount") ?? "";
  const grantID = params.get("grant") ?? "";
  const fundingOff =
    !!data && (!data.funding_available || !data.funding_policy);
  return (
    <div className="wl-page" ref={region}>
      <WalletHead
        title={t("canvas.title", { defaultValue: "Wallet" })}
        lead={t("canvas.lead", {
          defaultValue: "Pay for every order from one balance.",
        })}
      />
      {order && (
        <Note
          tone="info"
          action={
            <Link
              className="btn"
              data-variant="secondary"
              data-size="sm"
              to={orderSectionPath(order, "payment")}
            >
              {t("page.backToYourOrder", {
                defaultValue: "Back to your order",
              })}
            </Link>
          }
        >
          {/^[1-9][0-9]{0,11}$/.test(shortfall) ? (
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="canvas.orderNeedsMore"
              defaults="Your order needs <money>{{amount}}</money> more. Top up, then return to pay."
              values={{ amount: usd(shortfall, locale) }}
              components={{ money: <span className="money" /> }}
            />
          ) : (
            t("canvas.returnToPay", {
              defaultValue:
                "Top up your wallet, then return to your order to pay.",
            })
          )}
        </Note>
      )}
      {/* R-015: the labelled balance card is the focus target after a
          dialog closes. */}
      <section
        ref={returnFocus}
        tabIndex={-1}
        className="ui-card wl-balance"
        data-raised
        aria-labelledby={balanceHeading}
      >
        <span className="wl-subtle" id={balanceHeading}>
          {t("page.yourWalletBalance", {
            defaultValue: "Your wallet balance",
          })}
        </span>
        {!data && wallet.loading && (
          <p role="status" className="wl-muted">
            {t("page.loadingYourWallet", {
              defaultValue: "Loading your wallet…",
            })}
          </p>
        )}
        {/* One region error for the failed wallet (§6.6). */}
        {!data && !wallet.loading && (
          <RegionError
            error={wallet.error}
            message={t("page.weCouldnTLoadYourWallet", {
              defaultValue: "We couldn’t load your wallet.",
            })}
            retry={retry}
          />
        )}
        {data && (
          <dl className="wl-figures" data-list-result tabIndex={-1}>
            <div>
              <dt>
                {t("page.availableCash", { defaultValue: "Available cash" })}
              </dt>
              <dd className="money">{usd(data.available_minor, locale)}</dd>
            </div>
            <div>
              <dt>
                {t("canvas.spendingCredit", {
                  defaultValue: "Spending credit",
                })}
              </dt>
              <dd className="money">
                {usd(data.promo_available_minor, locale)}
              </dd>
              <dd>
                {t("canvas.cantBeWithdrawn", {
                  defaultValue: "Can’t be withdrawn",
                })}
              </dd>
            </div>
            <div>
              <dt>
                {t("page.heldForWithdrawals", {
                  defaultValue: "Held for withdrawals",
                })}
              </dt>
              <dd className="money">{usd(data.held_minor, locale)}</dd>
            </div>
          </dl>
        )}
        {/* R-017: while the wallet failed to load, "Try again" is the one
            primary and Top up steps back. */}
        {/* The slot keeps the request dialog out of the card's child
            rules, which would reset its centring margin. */}
        <div className="wl-slot">
          <WalletActions
            user={user}
            frozen={data?.frozen}
            unknown={!data}
            size="lg"
            topupVariant={!data && !!wallet.error ? "secondary" : "primary"}
          />
        </div>
        {data?.frozen && (
          <Note
            tone="warning"
            action={
              <Link
                className="btn"
                data-variant="secondary"
                data-size="sm"
                to="/support"
              >
                {t("topupNotice.message", { defaultValue: "Message PLAYORA" })}
              </Link>
            }
          >
            {t("canvas.paused", {
              defaultValue:
                "Spending and withdrawals are paused while our team reviews a payment.",
            })}
          </Note>
        )}
        {fundingOff && (
          <Note tone="info">
            {t("canvas.topupsOff", {
              defaultValue:
                "Wallet top-ups are currently unavailable. Check again for current funding terms.",
            })}
          </Note>
        )}
      </section>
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
          money
          open={
            !checkoutActive &&
            !autoPreparing &&
            !uuid.test(params.get("entry") ?? "") &&
            !uuid.test(grantID) &&
            !["topup", "withdraw"].includes(params.get("action") ?? "")
          }
          title={
            topupID
              ? t("page.yourTopUp", { defaultValue: "Your top-up" })
              : t("page.yourWithdrawal", { defaultValue: "Your withdrawal" })
          }
          fallbackFocus={topupID ? topupCard : withdrawalCard}
          onClose={() => {
            setParams((next) => {
              if (order) next.set("order", order);
              next.delete("topup");
              next.delete("withdrawal");
              return next;
            });
          }}
        >
          {selectedTopup ? (
            <>
              <TopupRow item={selectedTopup} />
              {order && selectedTopup.state === "settled" && (
                <p>
                  <Link
                    className="button"
                    to={orderSectionPath(order, "payment")}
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
                : t("page.weCantFindThisRequestInYourWallet", {
                    defaultValue:
                      "We can’t find this request in your wallet. Contact support and include its reference.",
                  })}
            </p>
          )}
        </WorkspaceDialog>
      )}
      {/* 04 §12.4: top-ups and withdrawals, then credit and history. They
          wait for the wallet; its failure is stated once, above. */}
      {data && (
        <>
          <LedgerCard
            title={t("page.recentTopUps", { defaultValue: "Recent top-ups" })}
            bodyRef={topupCard}
          >
            {data.topups.length ? (
              <LedgerTable
                label={t("page.recentTopUps", {
                  defaultValue: "Recent top-ups",
                })}
              >
                <thead>
                  <tr>
                    <th
                      scope="col"
                      data-w={explained ? "24" : "30"}
                      data-primary
                    >
                      {columns.topup}
                    </th>
                    <th scope="col" data-w={explained ? "17" : "20"}>
                      {columns.rate}
                    </th>
                    <th scope="col" data-w={explained ? "37" : "25"}>
                      {columns.status}
                    </th>
                    <th
                      scope="col"
                      data-w={explained ? "22" : "25"}
                      data-numeric
                    >
                      {columns.amount}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.topups.map((v) => (
                    <tr key={v.id}>
                      <td data-primary>
                        <Link
                          className="data-table-row-link"
                          to={walletReceiptHref(params, "topup", v.id)}
                          aria-haspopup="dialog"
                        >
                          <LocalTime value={v.created_at} />
                          {" · "}
                          <span className="wl-mono">{v.id.slice(0, 8)}</span>
                        </Link>
                      </td>
                      <td data-label={columns.rate}>
                        {v.rate_mode === "fixed"
                          ? t("page.fixed", { defaultValue: "Fixed" })
                          : t("page.floating", { defaultValue: "Floating" })}
                      </td>
                      <td data-label={columns.status}>
                        {v.notice ? (
                          <TopupNotice notice={v.notice} />
                        ) : (
                          <ListPill tone={topupTone(v.state)}>
                            {topupPill(v.state)}
                          </ListPill>
                        )}
                      </td>
                      <td data-label={columns.amount} data-numeric>
                        {v.notice ? (
                          <span className="wl-notice-amount">
                            <span className="money">
                              {usd(v.amount_minor, locale)}
                            </span>
                            <TopupNoticeAmount notice={v.notice} />
                          </span>
                        ) : (
                          <span className="money">
                            {usd(v.amount_minor, locale)}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </LedgerTable>
            ) : (
              <p className="wl-muted">
                {t("page.noTopUpsYet", { defaultValue: "No top-ups yet." })}
              </p>
            )}
          </LedgerCard>
          <LedgerCard
            title={t("page.withdrawalRequests", {
              defaultValue: "Withdrawal requests",
            })}
            bodyRef={withdrawalCard}
          >
            {data.withdrawals.length ? (
              <LedgerTable
                label={t("page.withdrawalRequests", {
                  defaultValue: "Withdrawal requests",
                })}
              >
                <thead>
                  <tr>
                    <th scope="col" data-w="30" data-primary>
                      {columns.request}
                    </th>
                    <th scope="col" data-w="25">
                      {columns.network}
                    </th>
                    <th scope="col" data-w="20">
                      {columns.status}
                    </th>
                    <th scope="col" data-w="25" data-numeric>
                      {columns.amount}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.withdrawals.map((v) => (
                    <tr key={v.id}>
                      <td data-primary>
                        <Link
                          className="data-table-row-link"
                          to={walletReceiptHref(params, "withdrawal", v.id)}
                          aria-haspopup="dialog"
                        >
                          <LocalTime value={v.created_at} />
                          {" · "}
                          <span className="wl-mono">{v.id.slice(0, 8)}</span>
                        </Link>
                      </td>
                      <td data-label={columns.network}>
                        {t("canvas.network", {
                          defaultValue: "USDT · BNB Smart Chain",
                        })}
                      </td>
                      <td data-label={columns.status}>
                        <ListPill tone={withdrawalTone(v.state)}>
                          {withdrawalPill(v.state)}
                        </ListPill>
                      </td>
                      <td data-label={columns.amount} data-numeric>
                        <span className="money">
                          {t("canvas.usdt", {
                            defaultValue: "USDT {{value}}",
                            value: formatMinor(v.amount_minor),
                          })}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </LedgerTable>
            ) : (
              <p className="wl-muted">
                {t("page.noWithdrawalRequestsYet", {
                  defaultValue: "No withdrawal requests yet.",
                })}
              </p>
            )}
          </LedgerCard>
          {uuid.test(grantID) && (
            <SelectedGrant
              key={grantID}
              endpoint="/wallet"
              id={grantID}
              fallbackFocus={returnFocus}
            />
          )}
          {data.grants.length > 0 && (
            <LedgerCard
              title={t("page.yourSpendingCredit", {
                defaultValue: "Your spending credit",
              })}
              description={t("canvas.creditCardLead", {
                defaultValue:
                  "Used before cash for eligible purchases. Spending credit can’t be withdrawn and has no expiry.",
              })}
            >
              <LedgerTable
                label={t("page.yourSpendingCredit", {
                  defaultValue: "Your spending credit",
                })}
              >
                <thead>
                  <tr>
                    <th scope="col" data-w="50" data-primary>
                      {columns.grant}
                    </th>
                    <th scope="col" data-w="25">
                      {columns.date}
                    </th>
                    <th scope="col" data-w="25" data-numeric>
                      {columns.amount}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.grants.map((grant) => (
                    <tr key={grant.id}>
                      <td data-primary>
                        <span className="wl-cell">
                          <Link
                            className="data-table-row-link"
                            to={walletReceiptHref(params, "grant", grant.id)}
                            aria-haspopup="dialog"
                            dir="auto"
                          >
                            {grant.customer_message ||
                              t("canvas.creditFromPlayora", {
                                defaultValue: "Spending credit from PLAYORA",
                              })}
                          </Link>
                          <span className="wl-subtle">
                            {t("canvas.creditFor", {
                              defaultValue: "For {{value}}",
                              value: grant.categories
                                .map((c) => creditCategoryLabel(c, t))
                                .join(", "),
                            })}
                          </span>
                        </span>
                      </td>
                      <td data-label={columns.date}>
                        <LocalTime value={grant.created_at} />
                      </td>
                      <td data-label={columns.amount} data-numeric>
                        <span className="wl-cell">
                          <span className="money">
                            {usd(grant.amount_minor, locale)}
                          </span>
                          <span className="wl-subtle">
                            <Trans
                              i18n={i18n}
                              t={t}
                              i18nKey="canvas.remaining"
                              defaults="<money>{{amount}}</money> remaining"
                              values={{
                                amount: usd(grant.remaining_minor, locale),
                              }}
                              components={{ money: <span className="money" /> }}
                            />
                          </span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </LedgerTable>
              <SpendingCreditSummary balance={data} detailsOnly />
            </LedgerCard>
          )}
          <WalletActivity table="customer" />
        </>
      )}
    </div>
  );
}
