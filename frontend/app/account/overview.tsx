import { useEffect, useRef, type ReactNode } from "react";
import {
  orderDestination,
  orderKind,
  nextAction,
  type OrderSummary,
} from "../orders/presentation";
import { Link } from "../portal-router";
import { useResource } from "../orders/resource";
import { overviewSchema } from "./overview-model";
export { overviewSchema } from "./overview-model";
import { ErrorNotice } from "../catalog/controls";
import { timeLabel } from "../fulfillment/calendar-model";
import { useWalletBalance } from "../wallet/balance";
import OverviewWallet from "../wallet/overview-wallet";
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
}: {
  to: string;
  label?: string;
  primary: ReactNode;
  secondary: ReactNode;
  progress?: number | undefined;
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
        {progress !== undefined && (
          <span className="overview-progress">
            <span>{progress}% reported</span>
            <progress aria-hidden="true" max={100} value={progress} />
          </span>
        )}
        <Chevron />
      </Link>
    </li>
  );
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
  useEffect(() => {
    if (workFailed || !retried.current) return;
    retried.current = false;
    // The retry button has gone with its failure card; keep keyboard users here.
    if (document.activeElement === document.body)
      main.current?.focus({ preventScroll: true });
  }, [workFailed]);
  const data = work.data;
  const empty =
    data &&
    !data.attention.length &&
    !data.active.length &&
    !data.upcoming.length;
  const reported = new Map(
    data?.progress.map((item) => [item.order_id, item.reported_percent]),
  );
  const orders = new Map(
    [...(data?.attention ?? []), ...(data?.active ?? [])].map((item) => [
      item.id,
      item.game_name,
    ]),
  );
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
              <ErrorNotice error={work.error} />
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
          ) : !data ? (
            <LoadingCard />
          ) : (
            <>
              {!!data.attention.length && (
                <section className="account-panel attention-panel">
                  <PanelHeading title="Needs your attention" />
                  <ul className="overview-list">
                    {data.attention.map((item) => (
                      <Row
                        key={item.id}
                        to={orderDestination(item)}
                        label={`View order ${item.id} · ${item.game_name} · ${orderNext(item)}`}
                        primary={orderNext(item)}
                        secondary={
                          <>
                            <span>{item.game_name}</span> ·{" "}
                            <span>{orderKind(item.kind)}</span>
                          </>
                        }
                      />
                    ))}
                  </ul>
                  {data.more_attention && (
                    <p className="overview-more">
                      Showing five recent requests.{" "}
                      <Link to="/orders">View all orders</Link>
                    </p>
                  )}
                </section>
              )}
              {!!data.messages.length && (
                <section className="account-panel">
                  <PanelHeading
                    title="Unread messages"
                    link={<Link to="/support">Open inbox</Link>}
                  />
                  <ul className="overview-list">
                    {data.messages.map((thread) => (
                      <Row
                        key={thread.id}
                        to={`/support/${thread.id}`}
                        primary={thread.subject}
                        secondary={`${String(thread.unread)} unread`}
                      />
                    ))}
                  </ul>
                  {data.more_messages && (
                    <p className="overview-more">
                      More unread conversations are available in your inbox.
                    </p>
                  )}
                </section>
              )}
              {!!data.upcoming.length && (
                <section className="account-panel">
                  <PanelHeading title="Upcoming sessions" />
                  <ul className="overview-list">
                    {data.upcoming.map((item) => {
                      const game = orders.get(item.order_id);
                      return (
                        <Row
                          key={item.id}
                          to={`/orders/${item.order_id}?section=progress`}
                          primary={timeLabel(item.starts_at, item.timezone)}
                          secondary={
                            <>
                              <span>
                                {item.state === "confirmed"
                                  ? "Confirmed session"
                                  : "Proposed · awaiting confirmation"}
                              </span>
                              {game && (
                                <>
                                  {" · "}
                                  <span>{game}</span>
                                </>
                              )}
                            </>
                          }
                        />
                      );
                    })}
                  </ul>
                  {data.more_upcoming && (
                    <p className="overview-more">
                      Showing the next five sessions. Open your orders for later
                      bookings.
                    </p>
                  )}
                </section>
              )}
              {!!data.active.length && (
                <section className="account-panel">
                  <PanelHeading
                    title="Active orders"
                    link={<Link to="/orders">All orders</Link>}
                  />
                  <ul className="overview-list">
                    {data.active.map((item) => {
                      const progress = reported.get(item.id);
                      return (
                        <Row
                          key={item.id}
                          to={orderDestination(item)}
                          label={`View order ${item.id} · ${item.game_name} · ${orderNext(item)}${progress === undefined ? "" : ` · ${String(progress)}% reported`}`}
                          primary={item.game_name}
                          secondary={
                            <>
                              <span>{orderKind(item.kind)}</span> ·{" "}
                              <span className="overview-status">
                                {orderNext(item)}
                              </span>
                            </>
                          }
                          progress={progress}
                        />
                      );
                    })}
                  </ul>
                  {data.more_active && (
                    <p className="overview-more">
                      More active orders are available in your order list.
                    </p>
                  )}
                </section>
              )}
              {empty && (
                <section className="account-panel overview-empty">
                  <h2>No active orders</h2>
                  <p>
                    Choose a game to see what’s available. Orders and sessions
                    you start will show up here.
                  </p>
                  <Link className="button" to="/games">
                    Browse games
                  </Link>
                </section>
              )}
            </>
          )}
        </div>
        <OverviewWallet user={user} wallet={wallet} retry={!workFailed} />
      </div>
    </div>
  );
}
