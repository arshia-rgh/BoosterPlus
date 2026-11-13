import { Link } from "../portal-router";
import { RegionError } from "../ui/feedback";
import { Skeleton } from "../ui/primitives";
import { useResource } from "../orders/resource";
import { listingSchema, type Work } from "./model";
import { workNextStep, workStatus } from "./work-presentation";
import Agenda from "./agenda";
import { useWalletBalance } from "../wallet/balance";
import { usd } from "../wallet/model";
import { Icon } from "../ui/icon";
import "../account/overview.css";

/** Work that waits on the booster: opening it is the next step. */
const needsBooster = (item: Work) =>
  !item.completion_pending && ["queued", "on_hold"].includes(item.state);

function WorkRow({ item, action }: { item: Work; action?: string }) {
  return (
    <li>
      <Link
        className="overview-row"
        to={`/booster/orders/${item.order_id}`}
        state={{ assignmentOrigin: "overview" }}
        aria-label={`View assignment ${item.order_id} · ${item.game}`}
      >
        <span className="overview-row-text">
          <strong>{action ? workNextStep(item) : item.game}</strong>
          <small>
            {action ? item.game : workStatus(item)} · Assignment{" "}
            {item.order_id.slice(0, 8)}
          </small>
        </span>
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
          <span aria-hidden="true" className="overview-chevron">
            ›
          </span>
        )}
      </Link>
    </li>
  );
}

/**
 * Booster home (04 §13.1): the next session, what needs the booster, up to
 * five assigned orders and agreed pay with a link to Earnings. No wallet
 * card on this page; the wallet has its own destination.
 */
export default function BoosterHome() {
  const work = useResource("/booster/fulfillment?state=active", listingSchema);
  const wallet = useWalletBalance(true);
  const items = work.data?.items ?? [];
  const needs = items.filter(needsBooster);
  const assigned = items.filter((item) => !needsBooster(item)).slice(0, 5);
  return (
    <div className="booster-home">
      <div className="overview-layout">
        <Agenda compact />
        {!!needs.length && (
          <section className="account-panel attention-panel">
            <div className="account-panel-heading overview-panel-heading">
              <h2>Needs you</h2>
            </div>
            <ul className="overview-list">
              {needs.map((item) => (
                <WorkRow key={item.order_id} item={item} action="Open order" />
              ))}
            </ul>
          </section>
        )}
        <section className="account-panel">
          <div className="account-panel-heading overview-panel-heading">
            <h2>Assigned orders</h2>
            <Link to="/booster/orders">All orders</Link>
          </div>
          {/* Skeleton while loading (§8.5); one PanelState if it fails. */}
          {!work.data &&
            (work.loading ? (
              <Skeleton label="Loading your assigned orders…" lines={3} />
            ) : (
              <RegionError
                error={work.error}
                message="We couldn’t load your assigned orders."
                retry={work.reload}
              />
            ))}
          {!!work.data && !!work.error && (
            <RegionError
              error={work.error}
              message="We couldn’t refresh your assigned orders."
              retry={work.reload}
              busy={work.loading}
            />
          )}
          {work.data && !items.length && (
            <p>
              No active assignments.{" "}
              <Link to="/booster/calendar">Keep your availability current</Link>
              .
            </p>
          )}
          {!!assigned.length && (
            <ul className="overview-list">
              {assigned.map((item) => (
                <WorkRow key={item.order_id} item={item} />
              ))}
            </ul>
          )}
        </section>
        <section className="account-panel booster-pay">
          <div className="account-panel-heading overview-panel-heading">
            <h2>Pay</h2>
            <Link to="/booster/earnings">
              Earnings <Icon name="arrow-right" size="sm" />
            </Link>
          </div>
          {/* Agreed pay awaiting release: the API has no monthly figure. */}
          {wallet.data ? (
            <p className="booster-pay-figure">
              <span className="booster-pay-amount">
                {usd(wallet.data.pending_earnings_minor)}
              </span>{" "}
              agreed, awaiting release
            </p>
          ) : wallet.error && !wallet.loading ? (
            <RegionError
              error={wallet.error}
              message="We couldn’t load your pay."
              retry={wallet.reload}
            />
          ) : (
            <Skeleton label="Loading pay…" lines={1} />
          )}
        </section>
      </div>
    </div>
  );
}
