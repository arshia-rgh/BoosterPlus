import { useI18n } from "../i18n/provider";
import { type Translator } from "../i18n/runtime";
import { formatDate } from "../i18n/date";
import { useEffect, useRef, type ReactNode } from "react";
import { useProductNames } from "../orders/product-names";
import {
  orderDestination,
  nextAction,
  type OrderSummary,
  orderSectionPath,
} from "../orders/presentation";
import { Link } from "../portal-router";
import { useResource } from "../orders/resource";
import { overviewSchema } from "./overview-model";
export { overviewSchema } from "./overview-model";
import { useWalletBalance } from "../wallet/balance";
import OverviewWallet from "../wallet/overview-wallet";
import { ListPill, type ListTone } from "../ui/list-rows";
import { FeedTime } from "../ui/local-time";
import { listingSchema as salesSchema } from "../submissions/model";
import { Card } from "../ui/primitives/surfaces";
import { Note } from "../ui/note";
import { PanelState, RegionError, regionErrorMessage } from "../ui/feedback";
import { APIError } from "../identity/api";
import { Icon } from "../ui/icon";
import { OfferArt, packageRanks, useNavGames, useReleases } from "./offer-art";
import "../ui/primitives/badge.css";
import "./account-overview.css";

function nextSteps(t: Translator): Record<string, string> {
  return {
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
  return item.kind === "shop" && item.shop_resolution
    ? nextAction(item, t)
    : (nextSteps(t)[item.state] ??
        t("account:copy.viewOrder", { defaultValue: "View order" }));
}
/** "Order 4f2a9c1e": the 8-character reference in mono. */
function OrderRef({ id }: { id: string }) {
  const { t } = useI18n("account");
  return (
    <>
      {t("account:overview.order", { defaultValue: "Order" })}{" "}
      <span className="mono">{id.slice(0, 8)}</span>
    </>
  );
}
/**
 * A "Needs you" row (canvas Account board): the action in words, the order
 * reference, and one pill naming the customer's move. Pay is jade, a quote
 * is information and missing details are amber (DESIGN §3.6).
 */
function needsYou(
  item: OrderSummary,
  product: string,
  t: Translator,
): { title: string; detail: string; pill: string; tone: ListTone } {
  // A shop delivery decision outranks the order state (as orderNext).
  if (item.kind === "shop" && item.shop_resolution)
    return {
      title: nextAction(item, t),
      detail: product,
      pill: t("account:copy.openOrder", { defaultValue: "Open order" }),
      tone: "working",
    };
  switch (item.state) {
    case "awaiting_payment":
      return {
        title: t("account:overview.payFor", {
          defaultValue: "Pay for {{product}}",
          product,
        }),
        detail: item.game_name,
        pill: t("account:copy.pay", { defaultValue: "Pay" }),
        tone: "done",
      };
    case "quoted":
      return {
        title: t("account:copy.reviewQuote", { defaultValue: "Review quote" }),
        detail: product,
        pill: t("account:overview.pillQuote", { defaultValue: "Quote" }),
        tone: "working",
      };
    default:
      return {
        title: t("account:copy.addInformation", {
          defaultValue: "Add information",
        }),
        detail: product,
        pill: t("account:overview.pillDetails", { defaultValue: "Details" }),
        tone: "action",
      };
  }
}
/** The pill on a Selling row: one short word for the seller's state. */
function saleStatus(
  state: string,
  t: Translator,
): { text: string; tone: ListTone } {
  switch (state) {
    case "submitted":
      return {
        text: t("account:overview.saleInReview", { defaultValue: "In review" }),
        tone: "working",
      };
    case "needs_information":
      return {
        text: t("account:overview.saleChangesRequested", {
          defaultValue: "Changes requested",
        }),
        tone: "action",
      };
    case "approved_pending_terms":
      return {
        text: t("account:overview.saleReviewProposal", {
          defaultValue: "Review your proposal",
        }),
        tone: "done",
      };
    case "accepted":
      return {
        text: t("account:overview.saleAccepted", { defaultValue: "Accepted" }),
        tone: "done",
      };
    case "draft":
      return {
        text: t("account:overview.saleDraft", { defaultValue: "Draft" }),
        tone: "closed",
      };
    case "rejected":
      return {
        text: t("account:overview.saleNotAccepted", {
          defaultValue: "Not accepted",
        }),
        tone: "closed",
      };
    default:
      return {
        text: t("account:overview.saleWithdrawn", {
          defaultValue: "Withdrawn",
        }),
        tone: "closed",
      };
  }
}
function Chevron() {
  return <Icon name="arrow-right" className="ov-chevron" directional />;
}
function CardHeading({ title, link }: { title: string; link?: ReactNode }) {
  return (
    <div className="ov-card-heading">
      <h2>{title}</h2>
      {link}
    </div>
  );
}
/** Placeholders at the final size while the page's reads answer (§8.5). */
function LoadingCards() {
  const { t } = useI18n("account");
  return (
    <div className="ov-grid" aria-busy="true">
      <p role="status" className="ui-visually-hidden">
        {t("overview.loadingYourWork", { defaultValue: "Loading your work…" })}
      </p>
      <div className="ov-main" aria-hidden="true">
        {[3, 2].map((rows, index) => (
          <Card key={index}>
            <span className="skeleton ov-sk-title" />
            {Array.from({ length: rows }, (_, row) => (
              <span key={row} className="skeleton ov-sk-row" />
            ))}
          </Card>
        ))}
      </div>
      <div className="ov-rail" aria-hidden="true">
        <Card raised>
          <span className="skeleton ov-sk-title" />
          <span className="skeleton ov-sk-figure" />
          <span className="skeleton ov-sk-line" />
        </Card>
      </div>
    </div>
  );
}
export default function AccountOverview() {
  const {
    t,
    locale,
    formatNumber,
    formatDate: formatParts,
  } = useI18n("account");
  const work = useResource("/me/overview", overviewSchema);
  const wallet = useWalletBalance();
  const sales = useResource("/submissions?after=&state=", salesSchema);
  const games = useNavGames();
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
  const retrying = workFailed && work.loading;
  const walletAnswered = !!wallet.data || !!wallet.error;
  const salesAnswered = !!sales.data || !!sales.error;
  useEffect(() => {
    if (workFailed || !retried.current) return;
    retried.current = false;
    // The retry button has gone with its failure; keep keyboard users here.
    if (document.activeElement === document.body)
      main.current?.focus({ preventScroll: true });
  }, [workFailed]);
  const data = work.data;
  const productOf = useProductNames(
    data ? [...data.attention, ...data.active] : undefined,
  );
  // A rank-climb package shows its target rank; anything else its game.
  const releases = useReleases(
    (data?.attention ?? [])
      .filter((item) => item.kind === "package")
      .map((item) => item.slug),
  );
  const sold = sales.data?.items.slice(0, 3) ?? [];
  const salesFailed = !sales.data && !!sales.error;
  const workEmpty =
    !!data &&
    !data.attention.length &&
    !data.active.length &&
    !data.upcoming.length &&
    !data.messages.length;
  // A sale counts once its read answers; a failed read is never "no sales".
  const empty = workEmpty && !!sales.data && !sold.length;
  // Money is never hidden: a funded wallet stays beside the empty state.
  const funded =
    !!wallet.data &&
    [
      wallet.data.available_minor,
      wallet.data.promo_available_minor,
      wallet.data.held_minor,
    ].some((minor) => /[1-9]/.test(minor));
  const reported = new Map(
    data?.progress.map((item) => [item.order_id, item.reported_percent]),
  );
  const orders = new Map(
    [...(data?.attention ?? []), ...(data?.active ?? [])].map((item) => [
      item.id,
      item,
    ]),
  );
  const next = data?.upcoming[0];
  const nextOrder = next && orders.get(next.order_id);
  const recent = data?.messages.slice(0, 3) ?? [];
  // Only a home with nothing else on it waits for the sales read.
  const ready = !!data && walletAnswered && (!workEmpty || salesAnswered);
  const start = (
    <PanelState
      kind="empty"
      icon="layout"
      title={t("overview.startWithAGame", {
        defaultValue: "Start with a game",
      })}
      description={t("overview.ordersAndSessionsYouStartWillShow", {
        defaultValue: "Orders and sessions you start will show up here.",
      })}
    >
      <Link className="btn" data-variant="primary" to="/games">
        {t("overview.browseGames", { defaultValue: "Browse games" })}
      </Link>
    </PanelState>
  );
  return (
    <div className="ov" ref={main} tabIndex={-1}>
      <p className="ov-lead">
        {t("overview.lead", {
          defaultValue: "What needs you, what is moving, and your balance.",
        })}
      </p>
      {workFailed ? (
        // The shared region error's look (§8.5), keeping this page's retry:
        // the same button stays focused while it says "Trying again…".
        <div className="ui-region-error">
          <p role="alert">
            <Icon name="warning" />
            <span>
              {regionErrorMessage(
                work.error,
                t("overview.yourOrdersAndMessagesDidnTLoad", {
                  defaultValue: "Your orders and messages didn’t load",
                }),
              )}
              {work.error instanceof APIError &&
                work.error.generic &&
                work.error.requestID && (
                  <>
                    {" "}
                    {t("overview.sendSupportThisReference", {
                      defaultValue:
                        "If it keeps happening, send support this reference: {{reference}}.",
                      reference: work.error.requestID,
                    })}
                  </>
                )}
            </span>
          </p>
          <button
            type="button"
            className="btn"
            data-variant="secondary"
            data-size="sm"
            aria-disabled={retrying || undefined}
            onClick={() => {
              if (retrying) return;
              retried.current = true;
              reloadWork();
              if (!wallet.data) reloadWallet();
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
        </div>
      ) : !ready ? (
        <LoadingCards />
      ) : (
        empty && !funded && start
      )}
      {wallet.data?.frozen && (
        <Note
          tone="warning"
          title={t("overview.walletOnHold", { defaultValue: "Wallet on hold" })}
          action={
            <Link
              className="btn"
              data-variant="secondary"
              data-size="sm"
              to="/support"
            >
              {t("overview.messagePLAYORA", {
                defaultValue: "Message PLAYORA",
              })}
            </Link>
          }
        >
          {t("overview.spendingAndWithdrawalsArePausedForA", {
            defaultValue:
              "Spending and withdrawals are paused for a payment review.",
          })}
        </Note>
      )}
      {((ready && (!empty || funded)) || (workFailed && walletAnswered)) && (
        <div className="ov-grid">
          <div className="ov-main">
            {empty && start}
            {data && !!data.attention.length && (
              <Card>
                <div className="ov-card-heading">
                  <h2>
                    {t("overview.needsYou", { defaultValue: "Needs you" })}
                  </h2>
                  {/* The server sends at most 5; "N+" is for 10 and up
                      (§6.8), and View all orders covers the rest. */}
                  <span className="ui-count-badge">
                    {formatNumber(data.attention.length)}
                  </span>
                </div>
                <ul className="ov-list">
                  {data.attention.map((item) => {
                    const product = productOf(item);
                    const row = needsYou(item, product, t);
                    const ranks =
                      item.kind === "package"
                        ? packageRanks(
                            releases?.get(item.slug),
                            item.package,
                            item.variant,
                          )
                        : undefined;
                    return (
                      <li key={item.id}>
                        <Link className="ov-row" to={orderDestination(item)}>
                          <span className="ov-row-start">
                            <OfferArt
                              slug={item.slug}
                              approved={games.get(item.slug)?.art}
                              rank={ranks?.[1]}
                              size="row"
                            />
                            <span className="ov-row-text">
                              <strong>{row.title}</strong>
                              <small>
                                <OrderRef id={item.id} /> · {row.detail}
                              </small>
                            </span>
                          </span>
                          <span className="ov-row-end">
                            <ListPill tone={row.tone}>{row.pill}</ListPill>
                            <Chevron />
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                {data.more_attention && (
                  <Link className="ui-link ov-more" to="/orders">
                    {t("overview.viewAllOrders", {
                      defaultValue: "View all orders",
                    })}
                  </Link>
                )}
              </Card>
            )}
            {data && !!data.active.length && (
              <Card>
                <CardHeading
                  title={t("overview.inProgress", {
                    defaultValue: "In progress",
                  })}
                  link={
                    <Link className="ui-link" to="/orders">
                      {t("overview.allOrders", { defaultValue: "All orders" })}
                    </Link>
                  }
                />
                <ul className="ov-list">
                  {data.active.slice(0, 5).map((item) => {
                    const progress = reported.get(item.id);
                    return (
                      <li key={item.id}>
                        <Link
                          className="ov-progress-row"
                          to={orderDestination(item)}
                        >
                          <span className="ov-progress-head">
                            <strong>{productOf(item)}</strong>
                            {progress !== undefined && (
                              <small>
                                {t("account:overview.reported", {
                                  defaultValue: "{{percent}} reported",
                                  percent: formatNumber(progress / 100, {
                                    style: "percent",
                                    maximumFractionDigits: 2,
                                  }),
                                })}
                              </small>
                            )}
                          </span>
                          {progress !== undefined && (
                            <progress
                              className="ov-bar"
                              max={100}
                              value={progress}
                              aria-hidden="true"
                            />
                          )}
                          <small>
                            <OrderRef id={item.id} /> · {orderNext(item, t)}
                          </small>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                {data.more_active && (
                  <p className="ov-more">
                    {t("overview.moreActiveOrdersAreAvailableInYour", {
                      defaultValue:
                        "More active orders are in your order list.",
                    })}
                  </p>
                )}
              </Card>
            )}
            {!!recent.length && (
              <Card>
                <CardHeading
                  title={t("overview.recentMessages", {
                    defaultValue: "Recent messages",
                  })}
                  link={
                    <Link className="ui-link" to="/support">
                      {t("overview.allMessages", {
                        defaultValue: "All messages",
                      })}
                    </Link>
                  }
                />
                <ul className="ov-list">
                  {recent.map((thread) => (
                    <li key={thread.id}>
                      <Link className="ov-row" to={`/support/${thread.id}`}>
                        <span className="ov-row-start">
                          <span className="ov-avatar" aria-hidden="true">
                            {/* The brand's initial, the same in every language. */}
                            {"PLAYORA".charAt(0)}
                          </span>
                          <span className="ov-row-text">
                            <strong>
                              {t("overview.playoraSupport", {
                                defaultValue: "PLAYORA support",
                              })}
                            </strong>
                            <small>
                              {thread.subject}
                              {thread.updated_at && (
                                <>
                                  {" · "}
                                  <FeedTime value={thread.updated_at} />
                                </>
                              )}
                            </small>
                          </span>
                        </span>
                        <span className="ov-row-end">
                          <span className="ui-count-badge">
                            {formatNumber(thread.unread)}
                          </span>
                          <span className="ui-visually-hidden">
                            {t("account:overview.unread", {
                              defaultValue: "{{countLabel}} unread",
                              countLabel: formatNumber(thread.unread),
                            })}
                          </span>
                          <Chevron />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
          <aside
            className="ov-rail"
            aria-label={t("overview.walletAndUpdates", {
              defaultValue: "Wallet and updates",
            })}
          >
            <OverviewWallet wallet={wallet} retry={!workFailed} />
            {next && (
              <Card>
                <h2>
                  {t("overview.nextSession", { defaultValue: "Next session" })}
                </h2>
                <Link
                  className="ov-session"
                  to={orderSectionPath(next.order_id, "progress")}
                >
                  <span className="ov-date" aria-hidden="true">
                    <small>
                      {formatParts(next.starts_at, {
                        month: "short",
                        timeZone: next.timezone,
                      })}
                    </small>
                    <strong>
                      {formatParts(next.starts_at, {
                        day: "numeric",
                        timeZone: next.timezone,
                      })}
                    </strong>
                  </span>
                  <span className="ov-row-text">
                    <strong>
                      {/* The tile carries the date; the line, the time
                          (in the session's zone, named when it differs). */}
                      {formatDate(next.starts_at, {
                        style: "time",
                        timeZone: next.timezone,
                        viewerZone:
                          Intl.DateTimeFormat().resolvedOptions().timeZone,
                        locale,
                      })}
                      {nextOrder && (
                        <>
                          {" · "}
                          {/* The product name keeps its own direction in Arabic. */}
                          <bdi>{productOf(nextOrder)}</bdi>
                        </>
                      )}
                    </strong>
                    <small>
                      <OrderRef id={next.order_id} />
                    </small>
                  </span>
                </Link>
                {next.state === "confirmed" ? (
                  <ListPill tone="done">
                    {t("overview.confirmed", { defaultValue: "Confirmed" })}
                  </ListPill>
                ) : (
                  <ListPill tone="action">
                    {t("overview.proposed", {
                      defaultValue: "Proposed",
                    })}
                  </ListPill>
                )}
                {(data.upcoming.length > 1 || data.more_upcoming) && (
                  <p className="ov-more">
                    {t("overview.laterSessionsAreOnEachOrder", {
                      defaultValue: "Later sessions are on each order.",
                    })}
                  </p>
                )}
              </Card>
            )}
            {salesFailed && !workFailed && (
              <Card>
                <h2>{t("overview.selling", { defaultValue: "Selling" })}</h2>
                <RegionError
                  error={sales.error}
                  message={t("overview.yourSalesDidnTLoad", {
                    defaultValue: "Your sales didn’t load",
                  })}
                  retry={sales.reload}
                  busy={sales.loading}
                />
              </Card>
            )}
            {sold.length > 0 && (
              <Card>
                <CardHeading
                  title={t("overview.selling", { defaultValue: "Selling" })}
                  link={
                    <Link className="ui-link" to="/sell">
                      {t("overview.allSales", { defaultValue: "All sales" })}
                    </Link>
                  }
                />
                <ul className="ov-list">
                  {sold.map((sale) => {
                    const status = saleStatus(sale.state, t);
                    return (
                      <li key={sale.id}>
                        <Link className="ov-row" to={`/sell/${sale.id}`}>
                          <span className="ov-row-text">
                            <strong>{sale.title}</strong>
                            <small>{sale.game}</small>
                          </span>
                          <span className="ov-row-end">
                            <ListPill tone={status.tone}>
                              {status.text}
                            </ListPill>
                            <Chevron />
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}
            <Card tight className="ov-help">
              <strong>
                {t("account:overview.questions", {
                  defaultValue: "Questions about an order or a sale?",
                })}
              </strong>
              <Link
                className="btn"
                data-variant="quiet"
                data-size="sm"
                to="/support"
              >
                <Icon name="chats-circle" />
                {t("overview.messagePLAYORA", {
                  defaultValue: "Message PLAYORA",
                })}
              </Link>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}
