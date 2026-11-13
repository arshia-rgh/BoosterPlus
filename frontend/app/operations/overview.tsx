import { Link } from "../portal-router";
import { LocalTime } from "../ui/local-time";
import { Action, ErrorNotice } from "../catalog/controls";
import { useResource } from "../orders/resource";
import { overviewSchema, kindLabel, failureLabel } from "./model";
import { usd } from "../wallet/model";
import { Disclosure } from "../ui/primitives/disclosure";
function queueAge(value: string, observed: string) {
  const minutes = Math.max(
    0,
    Math.floor((Date.parse(observed) - Date.parse(value)) / 60000),
  );
  return minutes < 60
    ? `${String(minutes)} min`
    : minutes < 1440
      ? `${String(Math.floor(minutes / 60))} hr`
      : `${String(Math.floor(minutes / 1440))} days`;
}
export default function OperationsOverview() {
  const resource = useResource("/admin/operations", overviewSchema),
    value = resource.data;
  return (
    <section aria-label="Operations overview" className="operations-overview">
      <h2>Operations overview</h2>
      <p>
        Start with waiting requests, then check upcoming sessions and service
        health.
      </p>
      <nav className="operations-shortcuts" aria-label="Staff quick actions">
        {/* In-app links: one secondary-button pattern, no external arrow
            (↗ marks links that leave PLAYORA, §6.2). */}
        <Link
          className="btn"
          data-variant="secondary"
          to="/admin/orders?state=submitted"
        >
          Review orders
        </Link>
        <Link className="btn" data-variant="secondary" to="/admin/support">
          Open support inbox
        </Link>
        <Link className="btn" data-variant="secondary" to="/admin/submissions">
          Review seller submissions
        </Link>
      </nav>
      {/* Refresh is a secondary action; the page's tasks are the links. */}
      <Action
        variant="secondary"
        disabled={resource.loading}
        onClick={resource.reload}
      >
        Refresh operations
      </Action>
      <ErrorNotice error={resource.error} />
      {resource.loading && <p role="status">Loading operations…</p>}
      {value && (
        <>
          <p>
            Refreshed{" "}
            <time dateTime={value.observed_at}>
              <LocalTime value={value.observed_at} />
            </time>
          </p>
          <div className="operations-metrics">
            {value.withdrawals.map((row) => (
              <section
                className="operation-metric"
                key={row.portal + row.state}
              >
                <h3>
                  <Link to={row.href}>
                    {row.portal === "booster" ? "Booster" : "Customer"}{" "}
                    withdrawals ·{" "}
                    {row.state === "pending" ? "Awaiting staff" : "Processing"}
                  </Link>
                </h3>
                <p className="operation-count">{row.count}</p>
                <p>{usd(row.amount_minor)} held</p>
                <p>
                  {row.oldest_at ? (
                    <>
                      Oldest: {queueAge(row.oldest_at, value.observed_at)} ·{" "}
                      <time dateTime={row.oldest_at}>
                        <LocalTime value={row.oldest_at} />
                      </time>
                    </>
                  ) : (
                    "No waiting requests"
                  )}
                </p>
              </section>
            ))}
            {value.cards
              .filter((card) => card.count > 0 && !/withdrawal/.test(card.key))
              .map((card) => (
                <section className="operation-metric" key={card.key}>
                  <h3>
                    <Link to={card.href}>{card.label}</Link>
                  </h3>
                  <p className="operation-count">{card.count}</p>
                  <p>{card.detail}</p>
                </section>
              ))}
          </div>
          {!value.cards.some((card) => card.count > 0) &&
            !value.withdrawals.some((row) => row.count > 0) && (
              <p>No activity in the monitored queues at this refresh.</p>
            )}
          {value.cards.some((card) => card.count === 0) && (
            <Disclosure
              className="operations-quiet-queues"
              summary={
                <>
                  Queues with no current items (
                  {value.cards.filter((card) => card.count === 0).length})
                </>
              }
            >
              <ul className="order-list">
                {value.cards
                  .filter((card) => card.count === 0)
                  .map((card) => (
                    <li key={card.key}>
                      <Link to={card.href}>{card.label}: 0</Link>
                      <span>{card.detail}</span>
                    </li>
                  ))}
              </ul>
            </Disclosure>
          )}
          <div className="operations-worklists">
            <section className="catalog-section">
              <h3>Oldest requests to review</h3>
              {value.requests.length ? (
                <ul className="order-list">
                  {value.requests.map((row) => (
                    <li key={row.href}>
                      <Link to={row.href}>{row.label}</Link>
                      <time dateTime={row.at}>
                        <LocalTime value={row.at} />
                      </time>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No submitted orders are waiting for review.</p>
              )}
              <Link to="/admin/orders">Open the complete order queue</Link>
            </section>
            <section className="catalog-section">
              <h3>Next confirmed sessions</h3>
              <p>
                Starting within the next 24 hours. Times below use your device’s
                timezone.
              </p>
              {value.sessions.length ? (
                <ul className="order-list">
                  {value.sessions.map((row) => (
                    <li key={`${row.href}-${row.at}`}>
                      <Link to={row.href}>{row.label}</Link>
                      <time dateTime={row.at}>
                        <LocalTime value={row.at} />
                      </time>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No confirmed sessions start in this window.</p>
              )}
              <Link to="/admin/calendar">Open staff calendars</Link>
            </section>
          </div>
          <section className="catalog-section operations-health">
            <h3>Background tasks needing attention</h3>
            {value.oldest_runnable_at && (
              <p>
                Oldest runnable task was scheduled for{" "}
                <time dateTime={value.oldest_runnable_at}>
                  <LocalTime value={value.oldest_runnable_at} />
                </time>
                .
              </p>
            )}
            {value.jobs.length ? (
              <ul>
                {value.jobs.map((job) => (
                  <li key={job.id}>
                    {kindLabel(job.kind)} — {failureLabel(job.error_code)}
                  </li>
                ))}
              </ul>
            ) : (
              <p>No failed tasks are waiting.</p>
            )}
            <Link to="/admin/jobs">Inspect and recover background tasks</Link>
          </section>
          <p className="quiet">
            Counts reflect workflow activity at the refresh time above. Review{" "}
            <Link to="/admin/finance">finance</Link> for checkout, payment
            exceptions and outgoing transfers; use{" "}
            <Link to="/admin/reports">reports</Link> for recorded financial
            totals.
          </p>
        </>
      )}
    </section>
  );
}
