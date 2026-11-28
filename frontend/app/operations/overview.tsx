import { Link } from "../portal-router";
import { LocalTime } from "../ui/local-time";
import { ErrorNotice } from "../catalog/controls";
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
/**
 * The admin overview (R-083): one strip of compact figures, each a whole
 * link with a one-line label (the full text in `title`) over a 40 px mono
 * count and one sub-line; then two plain lists of at most five rows with a
 * jade "View all" link; session times absolute with a weekday. Background
 * task failures show as one rose banner, only when there are any. Counts
 * come from the overview data; nothing is invented or estimated.
 */
export default function OperationsOverview() {
  const resource = useResource("/admin/operations", overviewSchema),
    value = resource.data;
  const figures = value
    ? [
        ...value.withdrawals.map((row) => ({
          key: `withdrawals-${row.portal}-${row.state}`,
          href: row.href,
          // Round 9 (taste note 1): the state is in the label, so two
          // tiles for one portal never share a name.
          // F-08: the distinguishing state leads, so a clipped label still
          // tells two tiles apart.
          label: `${row.state === "pending" ? "Awaiting" : "Processing"} · ${row.portal === "booster" ? "booster" : "customer"} withdrawals`,
          count: row.count,
          // R-083: the sub-line is the state and the oldest request's age;
          // the held amount is in the tile's title.
          sub: row.oldest_at
            ? `Oldest ${queueAge(row.oldest_at, value.observed_at)} ago`
            : row.state === "pending"
              ? "Awaiting staff"
              : "Processing",
          age: `${usd(row.amount_minor)} held`,
        })),
        ...value.cards
          .filter((card) => card.count > 0 && !/withdrawal/.test(card.key))
          .map((card) => ({
            key: card.key,
            href: card.href,
            label: card.label,
            count: card.count,
            sub: card.detail,
            age: "",
          })),
      ]
    : [];
  const quiet = value?.cards.filter((card) => card.count === 0) ?? [];
  return (
    <section aria-label="Operations overview" className="operations-overview">
      <p className="ops-refreshed">
        {value && (
          <>
            Refreshed <LocalTime value={value.observed_at} />
          </>
        )}
        <button
          type="button"
          className="ops-text-button"
          disabled={resource.loading}
          onClick={resource.reload}
        >
          {resource.loading ? "Refreshing…" : "Refresh"}
        </button>
      </p>
      <ErrorNotice error={resource.error} />
      {resource.loading && !value && <p role="status">Loading operations…</p>}
      {value && (
        <>
          {value.jobs.length > 0 && (
            <section className="ops-alert" aria-labelledby="ops-alert-title">
              <h2 id="ops-alert-title">
                {`${String(value.jobs.length)} background ${value.jobs.length === 1 ? "task needs" : "tasks need"} attention`}
              </h2>
              <ul>
                {value.jobs.map((job) => (
                  <li key={job.id}>
                    {kindLabel(job.kind)}: {failureLabel(job.error_code)}
                  </li>
                ))}
              </ul>
              {value.oldest_runnable_at && (
                <p>
                  Oldest runnable task was due{" "}
                  <LocalTime value={value.oldest_runnable_at} />.
                </p>
              )}
              <Link className="ops-more" to="/admin/jobs">
                Inspect and recover tasks <span aria-hidden="true">→</span>
              </Link>
            </section>
          )}
          {figures.length ? (
            <ul className="ops-figures" aria-label="Queues">
              {figures.map((figure) => (
                <li key={figure.key}>
                  <Link
                    className="ops-figure"
                    to={figure.href}
                    title={`${figure.label}: ${String(figure.count)}. ${figure.sub}${figure.age ? `, ${figure.age}` : ""}.`}
                  >
                    <span className="ops-figure-label">{figure.label}</span>
                    <span className="ops-figure-count">{figure.count}</span>
                    <span className="ops-figure-sub">{figure.sub}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p>No activity in the monitored queues at this refresh.</p>
          )}
          {quiet.length > 0 && (
            <Disclosure
              className="operations-quiet-queues"
              summary={<>Queues with no current items ({quiet.length})</>}
            >
              <ul className="ops-rows">
                {quiet.map((card) => (
                  <li key={card.key}>
                    <Link to={card.href}>{card.label}</Link>
                    <span>{card.detail}</span>
                  </li>
                ))}
              </ul>
            </Disclosure>
          )}
          <div className="operations-worklists">
            <section aria-labelledby="ops-requests-title">
              <h2 id="ops-requests-title">Oldest requests to review</h2>
              {value.requests.length ? (
                <ul className="ops-rows">
                  {value.requests.slice(0, 5).map((row) => (
                    <li key={row.href}>
                      <Link to={row.href}>{row.label}</Link>
                      <LocalTime value={row.at} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No submitted orders are waiting for review.</p>
              )}
              <Link className="ops-more" to="/admin/orders">
                View all orders <span aria-hidden="true">→</span>
              </Link>
            </section>
            <section aria-labelledby="ops-sessions-title">
              <h2 id="ops-sessions-title">Next confirmed sessions</h2>
              <p className="ops-note">
                In the next 24 hours, in your device’s time zone.
              </p>
              {value.sessions.length ? (
                <ul className="ops-rows">
                  {value.sessions.slice(0, 5).map((row) => (
                    <li key={`${row.href}-${row.at}`}>
                      <Link to={row.href}>{row.label}</Link>
                      <LocalTime value={row.at} style="session" />
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No confirmed sessions start in this window.</p>
              )}
              <Link className="ops-more" to="/admin/calendar">
                View staff calendars <span aria-hidden="true">→</span>
              </Link>
            </section>
          </div>
          <p className="quiet">
            Counts are at the refresh time above. Checkout, payment exceptions
            and outgoing transfers are in{" "}
            <Link to="/admin/finance">Finance</Link>; recorded totals are in{" "}
            <Link to="/admin/reports">Reports</Link>.
          </p>
        </>
      )}
    </section>
  );
}
