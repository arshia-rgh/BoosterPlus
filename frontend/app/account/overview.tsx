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
import { Link, UNSAFE_DataRouterStateContext } from "../portal-router";
import { useResource } from "../orders/resource";
import { overviewSchema } from "./overview-model";
export { overviewSchema } from "./overview-model";
import { ErrorNotice } from "../catalog/controls";
import { timeLabel } from "../fulfillment/calendar-model";
import { useWalletBalance } from "../wallet/balance";
import { usd } from "../wallet/model";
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

const nextStep: Record<string, string> = {
  needs_information: "Add the requested information",
  quoted: "Review your quote",
  awaiting_payment: "Open checkout",
  submitted: "Waiting for our review",
  queued: "Your order is queued",
  in_progress: "Work is in progress",
  on_hold: "Review the latest update",
};
function orderNext(item: OrderSummary) {
  return item.kind === "shop" && item.shop_resolution
    ? nextAction(item)
    : (nextStep[item.state] ?? "View order");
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
            <span>{progress}% reported</span>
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
function needsYou(item: OrderSummary, product: string) {
  const total =
    item.accepted_price && item.accepted_price.currency === "USD"
      ? usd(item.accepted_price.amount_minor)
      : "";
  if (item.kind === "shop" && item.shop_resolution)
    return { text: orderNext(item), action: "Open order" };
  switch (item.state) {
    case "awaiting_payment":
      return {
        // R-075: the row names the product, not the order's hex ref.
        text: `Pay for ${product}${total ? ` · ${total}` : ""}`,
        action: "Pay",
      };
    case "quoted":
      return { text: "Review your quote", action: "Review quote" };
    case "needs_information":
      return {
        text: "Add the requested information",
        action: "Add information",
      };
    case "on_hold":
      return { text: "Review the latest update", action: "Review" };
    default:
      return { text: orderNext(item), action: "Open order" };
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
  return (
    <section className="account-panel overview-loading">
      <p role="status">Loading your work…</p>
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
  const work = useResource("/me/overview", overviewSchema);
  const wallet = useWalletBalance();
  const sales = useResource("/submissions?after=&state=", salesSchema);
  // The root loader's navigation, when a data router renders this page.
  const root = useContext(UNSAFE_DataRouterStateContext)?.loaderData.root as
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
            Spending and withdrawals are paused for a payment review.
          </p>
        )}
        <div className="overview-main" ref={main} tabIndex={-1}>
          {workFailed ? (
            <section className="account-panel overview-failure">
              <h2>Your orders and messages didn’t load</h2>
              {/* R-017: the heading says what failed and the button offers
                  the retry, so only a real support reference is added. */}
              {work.error instanceof APIError && work.error.generic ? (
                work.error.requestID && (
                  <p>
                    If it keeps happening, send support this reference:{" "}
                    {work.error.requestID}.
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
                {retrying ? "Trying again…" : "Try again"}
              </button>
              <span className="ui-visually-hidden" aria-live="polite">
                {retrying ? "Trying again…" : ""}
              </span>
            </section>
          ) : !data || !walletAnswered ? (
            <LoadingCard />
          ) : (
            <>
              {!!data.attention.length && (
                <section className="account-panel attention-panel">
                  <PanelHeading title="Needs you" />
                  <ul className="overview-list">
                    {data.attention.map((item) => {
                      const next = needsYou(item, productOf(item));
                      return (
                        <Row
                          key={item.id}
                          to={orderDestination(item)}
                          label={`View order ${item.id} · ${item.game_name} · ${next.text}`}
                          // AB3 (D1): only the total is money.
                          primary={moneyText(joinSeparators(next.text))}
                          secondary={
                            <>
                              <span>{item.game_name}</span> ·{" "}
                              <span>{orderKind(item.kind)}</span>
                            </>
                          }
                          action={next.action}
                        />
                      );
                    })}
                  </ul>
                  {data.more_attention && (
                    <p className="overview-more">
                      <Link to="/orders">View all orders</Link>
                    </p>
                  )}
                </section>
              )}
              {!!data.active.length && (
                <section className="account-panel">
                  <PanelHeading
                    title="In progress"
                    link={<Link to="/orders">All orders</Link>}
                  />
                  <ul className="overview-list">
                    {data.active.slice(0, 5).map((item) => {
                      const progress = reported.get(item.id);
                      return (
                        <Row
                          key={item.id}
                          to={orderDestination(item)}
                          label={`View order ${item.id} · ${item.game_name} · ${orderNext(item)}${progress === undefined ? "" : ` · ${String(progress)}% reported`}`}
                          // R-075: the product is the row title, never the
                          // game alone.
                          primary={productOf(item)}
                          secondary={
                            <>
                              <span>{item.game_name}</span> ·{" "}
                              <span className="overview-status">
                                {orderNext(item)}
                              </span>{" "}
                              ·{" "}
                              <ListTime
                                iso={item.updated_at}
                                prefix="Updated "
                              />
                            </>
                          }
                          pill={
                            <ListPill tone={orderTone(item)}>
                              {orderStatusName(item)}
                            </ListPill>
                          }
                          progress={progress}
                        />
                      );
                    })}
                  </ul>
                  {data.more_active && (
                    <p className="overview-more">
                      More active orders are in your order list.
                    </p>
                  )}
                </section>
              )}
              {empty && (
                <section className="account-panel overview-empty">
                  <h2>Start with a game</h2>
                  <p>Orders and sessions you start will show up here.</p>
                  {live.length ? (
                    // D13: one landmark for the panel; each game is a list
                    // named by its game, so two games with one name never
                    // make two identical landmarks.
                    <nav aria-label="Start with a game">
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
                                  {serviceName(service)}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </nav>
                  ) : (
                    <Link className="btn" data-variant="primary" to="/games">
                      Browse games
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
          <aside className="overview-rail" aria-label="Wallet and updates">
            <OverviewWallet user={user} wallet={wallet} retry={!workFailed} />
            {next && (
              <section className="account-panel">
                <PanelHeading title="Next session" />
                <ul className="overview-list">
                  <Row
                    to={orderSectionPath(next.order_id, "progress")}
                    primary={timeLabel(next.starts_at, next.timezone)}
                    secondary={
                      <>
                        <span>
                          {next.state === "confirmed"
                            ? "Confirmed session"
                            : "Proposed · awaiting confirmation"}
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
                    Later sessions are on each order.
                  </p>
                )}
              </section>
            )}
            {!!recent.length && (
              <section className="account-panel">
                <PanelHeading
                  title="Recent messages"
                  link={<Link to="/support">All messages</Link>}
                />
                <ul className="overview-list">
                  {recent.map((thread) => (
                    <Row
                      key={thread.id}
                      to={`/support/${thread.id}`}
                      label={`Reply to PLAYORA · ${thread.subject} · ${String(thread.unread)} unread`}
                      primary={thread.subject}
                      secondary={`${String(thread.unread)} unread`}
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
                  title="Selling"
                  link={<Link to="/sell">All sales</Link>}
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
                          <span>{saleState(sale.state)}</span>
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
                Questions about an order or a sale?{" "}
                <Link className="standalone-link" to="/support">
                  Message PLAYORA
                </Link>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
function serviceName(service: ServiceKind) {
  switch (service) {
    case "boost":
      return "Boosting";
    case "shop":
      return "Shop";
    case "accounts":
      return "Accounts";
    case "news":
      return "News";
  }
}
