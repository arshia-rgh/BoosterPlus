import { Trans } from "react-i18next";
import { createFormatters } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { joinSeparators } from "../ui/separators";
import { moneyText } from "../ui/money-text";
import { useContext, useEffect, useRef, type ReactNode } from "react";
import { useProductNames } from "../orders/product-names";
import { APIError } from "../identity/api";
import {
  orderDestination,
  orderKind,
  nextAction,
  type OrderSummary,
  orderSectionPath,
} from "../orders/presentation";
import { Link, UNSAFE_DataRouterDataContext } from "../portal-router";
import { useResource } from "../orders/resource";
import { overviewSchema } from "./overview-model";
export { overviewSchema } from "./overview-model";
import { ErrorNotice } from "../catalog/controls";
import { timeLabel } from "../fulfillment/calendar-model";
import { useWalletBalance } from "../wallet/balance";
import OverviewWallet from "../wallet/overview-wallet";
import { orderStatusName } from "../orders/model";
import { ListPill, ListTime, type ListTone } from "../ui/list-rows";
import {
  listingSchema as salesSchema,
  stateLabel as saleState,
} from "../submissions/model";
import { serviceHref, type NavGame } from "../experience/navigation";
import type { ServiceKind } from "../catalog/public-discovery";
import "./account.css";
import "./overview.css";

function nextSteps(t: Translator): Record<string, string> {
  return {
    needs_information: t("account:copy.addTheRequestedInformation", {
      defaultValue: "Add the requested information",
    }),
    quoted: t("account:copy.reviewYourQuote", {
      defaultValue: "Review your quote",
    }),
    awaiting_payment: t("account:copy.openCheckout", {
      defaultValue: "Open checkout",
    }),
    submitted: t("account:copy.waitingForOurReview", {
      defaultValue: "Waiting for our review",
    }),
    queued: t("account:copy.yourOrderIsQueued", {
      defaultValue: "Your order is queued",
    }),
    in_progress: t("account:copy.workIsInProgress", {
      defaultValue: "Work is in progress",
    }),
    on_hold: t("account:copy.reviewTheLatestUpdate", {
      defaultValue: "Review the latest update",
    }),
  };
}
function orderNext(item: OrderSummary, t: Translator) {
  const nextStep = nextSteps(t);
  return item.kind === "shop" && item.shop_resolution
    ? nextAction(item, t)
    : (nextStep[item.state] ??
        t("account:copy.viewOrder", { defaultValue: "View order" }));
}
function Chevron() {
  return (
    <span aria-hidden="true" className="overview-chevron">
      ›
    </span>
  );
}
function Row({
  to,
  label,
  primary,
  secondary,
  progress,
  action,
  pill,
}: {
  to: string;
  label?: string;
  primary: ReactNode;
  secondary: ReactNode;
  progress?: number | undefined;
  /** The row's action word, drawn as a button inside the one row link. */
  action?: string;
  pill?: ReactNode;
}) {
  const { t, formatNumber } = useI18n("account");
  return (
    <li>
      <Link
        className={`overview-row${progress === undefined ? "" : " has-progress"}`}
        to={to}
        aria-label={label}
      >
        <span className="overview-row-text">
          <strong>{primary}</strong>
          <small>{secondary}</small>
        </span>
        {pill}
        {progress !== undefined && (
          <span className="overview-progress">
            <span>
              {t("account:overview.reported", {
                defaultValue: "{{percent}} reported",
                percent: formatNumber(progress / 100, {
                  style: "percent",
                  maximumFractionDigits: 2,
                }),
              })}
            </span>
            <progress aria-hidden="true" max={100} value={progress} />
          </span>
        )}
        {action ? (
          <span
            className="btn overview-row-action"
            data-variant="secondary"
            data-size="sm"
            aria-hidden="true"
          >
            {action}
          </span>
        ) : (
          <Chevron />
        )}
      </Link>
    </li>
  );
}
/** Whose move, for the In progress status pill (DESIGN §3.6). */
function orderTone(item: OrderSummary): ListTone {
  if (item.kind === "shop" && item.shop_resolution === "failed")
    return "problem";
  if (
    ["needs_information", "quoted", "awaiting_payment", "on_hold"].includes(
      item.state,
    )
  )
    return "action";
  if (item.state === "completed") return "done";
  if (["cancelled", "rejected", "expired"].includes(item.state))
    return "closed";
  return "working";
}
/**
 * A "Needs you" row is led by the action (04 §12.1): "Pay for order
 * 4f2a9c1e · USD 22.92" with the button word "Pay".
 */
function needsYou(
  item: OrderSummary,
  product: string,
  t: Translator,
  locale: Locale,
) {
  const total =
    item.accepted_price && item.accepted_price.currency === "USD"
      ? createFormatters(locale).formatMoney(
          item.accepted_price.amount_minor,
          "USD",
        )
      : "";
  if (item.kind === "shop" && item.shop_resolution)
    return {
      text: orderNext(item, t),
      action: t("account:copy.openOrder", { defaultValue: "Open order" }),
    };
  switch (item.state) {
    case "awaiting_payment":
      return {
        // R-075: the row names the product, not the order's hex ref.
        text: t("account:overview.payForProduct", {
          defaultValue: "Pay for {{product}}{{total}}",
          product,
          total: total ? ` · ${total}` : "",
        }),
        action: t("account:copy.pay", { defaultValue: "Pay" }),
      };
    case "quoted":
      return {
        text: t("account:copy.reviewYourQuote", {
          defaultValue: "Review your quote",
        }),
        action: t("account:copy.reviewQuote", { defaultValue: "Review quote" }),
      };
    case "needs_information":
      return {
        text: t("account:copy.addTheRequestedInformation", {
          defaultValue: "Add the requested information",
        }),
        action: t("account:copy.addInformation", {
          defaultValue: "Add information",
        }),
      };
    case "on_hold":
      return {
        text: t("account:copy.reviewTheLatestUpdate", {
          defaultValue: "Review the latest update",
        }),
        action: t("account:copy.review", { defaultValue: "Review" }),
      };
    default:
      return {
        text: orderNext(item, t),
        action: t("account:copy.openOrder", { defaultValue: "Open order" }),
      };
  }
}
function PanelHeading({ title, link }: { title: string; link?: ReactNode }) {
  return (
    <div className="account-panel-heading overview-panel-heading">
      <h2>{title}</h2>
      {link}
    </div>
  );
}
function LoadingCard() {
  const { t } = useI18n("account");
  return (
    <section className="account-panel overview-loading">
      <p role="status">
        {t("overview.loadingYourWork", { defaultValue: "Loading your work…" })}
      </p>
      <div aria-hidden="true" className="overview-placeholder">
        {[0, 1, 2].map((row) => (
          <div key={row}>
            <span />
            <span />
          </div>
        ))}
      </div>
    </section>
  );
}
export default function AccountOverview({
  user,
}: {
  user?: string | undefined;
}) {
  const { t, i18n, locale, formatNumber } = useI18n("account");
  const work = useResource("/me/overview", overviewSchema);
  const wallet = useWalletBalance();
  const sales = useResource("/submissions?after=&state=", salesSchema);
  // The root loader's navigation, when a data router renders this page.
  const root = useContext(UNSAFE_DataRouterDataContext)?.loaderData.root as
    { navigation?: NavGame[] | null } | undefined;
  const { reload: reloadWork } = work;
  const { reload: reloadWallet } = wallet;
  useEffect(() => {
    const visible = () => {
      if (!document.hidden) reloadWork();
    };
    window.addEventListener("focus", visible);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.removeEventListener("focus", visible);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [reloadWork]);
  const main = useRef<HTMLDivElement>(null);
  const retried = useRef(false);
  const workFailed = !work.data && !!work.error;
  const walletFailed = !wallet.data && !!wallet.error;
  const retrying = workFailed && work.loading;
  // Round 14 (S8): the wallet card's height depends on its balance (cash,
  // held, credit and its terms), so the page waits for that read too. A
  // balance arriving after the work once pushed the rail down 158 px.
  const walletAnswered = !!wallet.data || !!wallet.error;
  useEffect(() => {
    if (workFailed || !retried.current) return;
    retried.current = false;
    // The retry button has gone with its failure card; keep keyboard users here.
    if (document.activeElement === document.body)
      main.current?.focus({ preventScroll: true });
  }, [workFailed]);
  const data = work.data;
  const productOf = useProductNames(
    data ? [...data.attention, ...data.active] : undefined,
  );
  const empty =
    data &&
    !data.attention.length &&
    !data.active.length &&
    !data.upcoming.length &&
    !data.messages.length;
  const reported = new Map(
    data?.progress.map((item) => [item.order_id, item.reported_percent]),
  );
  const orders = new Map(
    [...(data?.attention ?? []), ...(data?.active ?? [])].map((item) => [
      item.id,
      item.game_name,
    ]),
  );
  const live = (root?.navigation ?? []).filter((game) => game.live);
  const sold = sales.data?.items.slice(0, 5) ?? [];
  // R-075 rail: the first upcoming session and three recent conversations.
  const next = data?.upcoming[0];
  const recent = data?.messages.slice(0, 3) ?? [];
  return (
    <div className="customer-overview">
      <div className="overview-layout">
        {wallet.data?.frozen && (
          <p className="overview-notice" role="status">
            {t("overview.spendingAndWithdrawalsArePausedForA", {
              defaultValue:
                "Spending and withdrawals are paused for a payment review.",
            })}
          </p>
        )}
        <div className="overview-main" ref={main} tabIndex={-1}>
          {workFailed ? (
            <section className="account-panel overview-failure">
              <h2>
                {t("overview.yourOrdersAndMessagesDidnTLoad", {
                  defaultValue: "Your orders and messages didn’t load",
                })}
              </h2>
              {/* R-017: the heading says what failed and the button offers
                  the retry, so only a real support reference is added. */}
              {work.error instanceof APIError && work.error.generic ? (
                work.error.requestID && (
                  <p>
                    {t("overview.sendSupportThisReference", {
                      defaultValue:
                        "If it keeps happening, send support this reference: {{reference}}.",
                      reference: work.error.requestID,
                    })}
                  </p>
                )
              ) : (
                <ErrorNotice error={work.error} />
              )}
              <button
                type="button"
                className="button compact secondary"
                aria-disabled={retrying || undefined}
                onClick={() => {
                  if (retrying) return;
                  retried.current = true;
                  reloadWork();
                  if (walletFailed) reloadWallet();
                }}
              >
                {retrying
                  ? t("account:copy.tryingAgain", {
                      defaultValue: "Trying again…",
                    })
                  : t("account:copy.tryAgain", { defaultValue: "Try again" })}
              </button>
              <span className="ui-visually-hidden" aria-live="polite">
                {retrying
                  ? t("account:copy.tryingAgain", {
                      defaultValue: "Trying again…",
                    })
                  : ""}
              </span>
            </section>
          ) : !data || !walletAnswered ? (
            <LoadingCard />
          ) : (
            <>
              {!!data.attention.length && (
                <section className="account-panel attention-panel">
                  <PanelHeading
                    title={t("overview.needsYou", {
                      defaultValue: "Needs you",
                    })}
                  />
                  <ul className="overview-list">
                    {data.attention.map((item) => {
                      const next = needsYou(item, productOf(item), t, locale);
                      return (
                        <Row
                          key={item.id}
                          to={orderDestination(item)}
                          label={t("account:overview.viewOrder", {
                            defaultValue:
                              "View order {{id}} · {{game}} · {{next}}",
                            id: item.id,
                            game: item.game_name,
                            next: next.text,
                          })}
                          // AB3 (D1): only the total is money.
                          primary={moneyText(joinSeparators(next.text))}
                          secondary={
                            <>
                              <span>{item.game_name}</span> ·{" "}
                              <span>{orderKind(item.kind, t)}</span>
                            </>
                          }
                          action={next.action}
                        />
                      );
                    })}
                  </ul>
                  {data.more_attention && (
                    <p className="overview-more">
                      <Link to="/orders">
                        {t("overview.viewAllOrders", {
                          defaultValue: "View all orders",
                        })}
                      </Link>
                    </p>
                  )}
                </section>
              )}
              {!!data.active.length && (
                <section className="account-panel">
                  <PanelHeading
                    title={t("overview.inProgress", {
                      defaultValue: "In progress",
                    })}
                    link={
                      <Link to="/orders">
                        {t("overview.allOrders", {
                          defaultValue: "All orders",
                        })}
                      </Link>
                    }
                  />
                  <ul className="overview-list">
                    {data.active.slice(0, 5).map((item) => {
                      const progress = reported.get(item.id);
                      return (
                        <Row
                          key={item.id}
                          to={orderDestination(item)}
                          label={t("account:overview.viewOrderProgress", {
                            defaultValue:
                              "View order {{id}} · {{game}} · {{next}}{{progress}}",
                            id: item.id,
                            game: item.game_name,
                            next: orderNext(item, t),
                            progress:
                              progress === undefined
                                ? ""
                                : " · " +
                                  t("account:overview.reported", {
                                    defaultValue: "{{percent}} reported",
                                    percent: formatNumber(progress / 100, {
                                      style: "percent",
                                      maximumFractionDigits: 2,
                                    }),
                                  }),
                          })}
                          // R-075: the product is the row title, never the
                          // game alone.
                          primary={productOf(item)}
                          secondary={
                            <>
                              <span>{item.game_name}</span> ·{" "}
                              <span className="overview-status">
                                {orderNext(item, t)}
                              </span>{" "}
                              ·{" "}
                              <Trans
                                i18n={i18n}
                                t={t}
                                i18nKey="account:overview.updated"
                                defaults="Updated <time/>"
                                components={{
                                  time: <ListTime iso={item.updated_at} />,
                                }}
                              />
                            </>
                          }
                          pill={
                            <ListPill tone={orderTone(item)}>
                              {orderStatusName(item, t)}
                            </ListPill>
                          }
                          progress={progress}
                        />
                      );
                    })}
                  </ul>
                  {data.more_active && (
                    <p className="overview-more">
                      {t("overview.moreActiveOrdersAreAvailableInYour", {
                        defaultValue:
                          "More active orders are in your order list.",
                      })}
                    </p>
                  )}
                </section>
              )}
              {empty && (
                <section className="account-panel overview-empty">
                  <h2>
                    {t("overview.startWithAGame", {
                      defaultValue: "Start with a game",
                    })}
                  </h2>
                  <p>
                    {t("overview.ordersAndSessionsYouStartWillShow", {
                      defaultValue:
                        "Orders and sessions you start will show up here.",
                    })}
                  </p>
                  {live.length ? (
                    // D13: one landmark for the panel; each game is a list
                    // named by its game, so two games with one name never
                    // make two identical landmarks.
                    <nav
                      aria-label={t("overview.startWithAGame", {
                        defaultValue: "Start with a game",
                      })}
                    >
                      {live.map((game) => (
                        <div key={game.slug} className="overview-start">
                          <strong id={`overview-start-${game.slug}`}>
                            {game.name}
                          </strong>
                          <ul aria-labelledby={`overview-start-${game.slug}`}>
                            {game.services.map((service: ServiceKind) => (
                              <li key={service}>
                                <Link
                                  className="btn"
                                  data-variant="secondary"
                                  to={serviceHref(game.slug, service)}
                                >
                                  {serviceName(service, t)}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </nav>
                  ) : (
                    <Link className="btn" data-variant="primary" to="/games">
                      {t("overview.browseGames", {
                        defaultValue: "Browse games",
                      })}
                    </Link>
                  )}
                </section>
              )}
            </>
          )}
        </div>
        {/* R-075: from 1200 the rail sits beside the work (8/12 + 4/12).
            Each block shows only when it has something to show. R-007: the
            rail waits for the main column, so one placeholder stands in for
            the page and nothing loaded earlier is pushed down. */}
        {(data || workFailed) && walletAnswered && (
          <aside
            className="overview-rail"
            aria-label={t("overview.walletAndUpdates", {
              defaultValue: "Wallet and updates",
            })}
          >
            <OverviewWallet user={user} wallet={wallet} retry={!workFailed} />
            {next && (
              <section className="account-panel">
                <PanelHeading
                  title={t("overview.nextSession", {
                    defaultValue: "Next session",
                  })}
                />
                <ul className="overview-list">
                  <Row
                    to={orderSectionPath(next.order_id, "progress")}
                    primary={timeLabel(next.starts_at, next.timezone, locale)}
                    secondary={
                      <>
                        <span>
                          {next.state === "confirmed"
                            ? t("overview.confirmedSession", {
                                defaultValue: "Confirmed session",
                              })
                            : t("overview.proposedSession", {
                                defaultValue:
                                  "Proposed · awaiting confirmation",
                              })}
                        </span>
                        {orders.get(next.order_id) && (
                          <>
                            {" · "}
                            <span>{orders.get(next.order_id)}</span>
                          </>
                        )}
                      </>
                    }
                  />
                </ul>
                {(data.upcoming.length > 1 || data.more_upcoming) && (
                  <p className="overview-more">
                    {t("overview.laterSessionsAreOnEachOrder", {
                      defaultValue: "Later sessions are on each order.",
                    })}
                  </p>
                )}
              </section>
            )}
            {!!recent.length && (
              <section className="account-panel">
                <PanelHeading
                  title={t("overview.recentMessages", {
                    defaultValue: "Recent messages",
                  })}
                  link={
                    <Link to="/support">
                      {t("overview.allMessages", {
                        defaultValue: "All messages",
                      })}
                    </Link>
                  }
                />
                <ul className="overview-list">
                  {recent.map((thread) => (
                    <Row
                      key={thread.id}
                      to={`/support/${thread.id}`}
                      label={t("account:overview.replyUnread", {
                        defaultValue:
                          "Reply to PLAYORA · {{subject}} · {{countLabel}} unread",
                        subject: thread.subject,
                        countLabel: formatNumber(thread.unread),
                      })}
                      primary={thread.subject}
                      secondary={t("account:overview.unread", {
                        defaultValue: "{{countLabel}} unread",
                        countLabel: formatNumber(thread.unread),
                      })}
                    />
                  ))}
                </ul>
              </section>
            )}
          </aside>
        )}
        {(data || workFailed) && walletAnswered && (
          <div className="overview-after">
            {sold.length > 0 && (
              <section className="account-panel">
                <PanelHeading
                  title={t("overview.selling", { defaultValue: "Selling" })}
                  link={
                    <Link to="/sell">
                      {t("overview.allSales", { defaultValue: "All sales" })}
                    </Link>
                  }
                />
                <ul className="overview-list">
                  {sold.map((sale) => (
                    <Row
                      key={sale.id}
                      to={`/sell/${sale.id}`}
                      primary={sale.title}
                      secondary={
                        <>
                          <span>{sale.game}</span> ·{" "}
                          <span>{saleState(sale.state, t)}</span>
                        </>
                      }
                    />
                  ))}
                </ul>
              </section>
            )}
            {/* R-007: after the main column and the sales above it have
                answered, so it is never pushed down once shown. */}
            {(!!sales.data || !!sales.error) && (
              <p className="overview-help">
                {t("account:overview.questions", {
                  defaultValue: "Questions about an order or a sale?",
                })}{" "}
                <Link className="standalone-link" to="/support">
                  {t("overview.messagePLAYORA", {
                    defaultValue: "Message PLAYORA",
                  })}
                </Link>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
function serviceName(service: ServiceKind, t: Translator) {
  switch (service) {
    case "boost":
      return t("account:copy.boosting", { defaultValue: "Boosting" });
    case "shop":
      return t("account:copy.shop", { defaultValue: "Shop" });
    case "accounts":
      return t("account:copy.accounts", { defaultValue: "Accounts" });
    case "news":
      return t("account:copy.news", { defaultValue: "News" });
  }
}
