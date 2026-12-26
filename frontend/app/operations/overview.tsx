import { Trans } from "react-i18next";
import { operationMessage } from "./messages";
import { useI18n } from "../i18n/provider";
import { Link } from "../portal-router";
import { LocalTime, useMinuteClock } from "../ui/local-time";
import { RegionError } from "../ui/feedback";
import { Note } from "../ui/note";
import { GameTag } from "../ui/primitives/surfaces";
import { formatWaiting } from "../ui/format";
import { useResource } from "../orders/resource";
import { listingSchema } from "../orders/model";
import { productName } from "../orders/product-names";
import { overviewSchema, kindLabel, failureLabel } from "./model";
import { CardHead, CardLink, Pill } from "../admin/staff-page";
import { Button } from "../ui/primitives";

/**
 * The queues the overview board always draws, in its order (canvas
 * AdmOverview). Withdrawal tiles follow the payments tile; any other queue
 * with work waiting follows the board's tiles, so nothing waiting is hidden.
 */
const boardQueues = [
  "requests",
  "completion",
  "deliveries",
  "unassigned",
  "financial_exceptions",
  "withdrawals",
  "wallet_topup_exceptions",
  "cases",
];

/** The two withdrawal tiles the board draws; the other two only with work. */
const boardWithdrawals = [
  "withdrawals-booster-pending",
  "withdrawals-customer-processing",
];

type Tile = {
  key: string;
  href: string;
  label: string;
  count: number;
  line: string;
  held?: string;
};

/**
 * The admin overview (canvas AdmOverview): "Operations overview" with its
 * refresh time and Refresh, a warning when background tasks need attention,
 * the queue tiles, the oldest requests to review and the next confirmed
 * sessions. Counts come from the overview read; nothing is estimated.
 */
export default function OperationsOverview() {
  const { t, i18n, locale, formatNumber, formatMoney } = useI18n("operations");
  const resource = useResource("/admin/operations", overviewSchema);
  // The oldest submitted orders, with their customer and product (card #573).
  const requests = useResource(
    "/admin/orders?state=submitted&sort=created&dir=asc",
    listingSchema,
  );
  const now = useMinuteClock();
  const value = resource.data;
  const loading = resource.loading || requests.loading;
  const reload = () => {
    resource.reload();
    requests.reload();
  };
  const withdrawals: Tile[] =
    value?.withdrawals.map((row) => ({
      key: `withdrawals-${row.portal}-${row.state}`,
      href: row.href,
      label:
        row.state === "pending"
          ? row.portal === "booster"
            ? t("overview.awaitingBoosterWithdrawals", {
                defaultValue: "Awaiting · booster withdrawals",
              })
            : t("overview.awaitingCustomerWithdrawals", {
                defaultValue: "Awaiting · customer withdrawals",
              })
          : row.portal === "booster"
            ? t("overview.processingBoosterWithdrawals", {
                defaultValue: "Processing · booster withdrawals",
              })
            : t("overview.processingCustomerWithdrawals", {
                defaultValue: "Processing · customer withdrawals",
              }),
      count: row.count,
      held: formatMoney(row.amount_minor, "USD"),
      // The minute clock is null until hydration ends; the age follows it.
      line:
        row.oldest_at && now !== null
          ? t("overview.oldestAgo", {
              defaultValue: "Oldest {{age}} ago",
              age: formatWaiting(row.oldest_at, now, locale) ?? "",
            })
          : "",
    })) ?? [];
  const cardTile = (card: NonNullable<typeof value>["cards"][number]) => ({
    key: card.key,
    href: card.href,
    label: operationMessage(card.label, t),
    count: card.count,
    line: operationMessage(card.detail, t),
  });
  const tiles: Tile[] = value
    ? [
        ...boardQueues.flatMap((key) => {
          if (key === "withdrawals")
            return boardWithdrawals.flatMap((id) =>
              withdrawals.filter((tile) => tile.key === id),
            );
          const card = value.cards.find((item) => item.key === key);
          return card ? [cardTile(card)] : [];
        }),
        ...withdrawals.filter(
          (tile) => !boardWithdrawals.includes(tile.key) && tile.count > 0,
        ),
        ...value.cards
          .filter(
            (card) =>
              card.count > 0 &&
              !boardQueues.includes(card.key) &&
              !card.key.startsWith("withdrawals_"),
          )
          .map(cardTile),
      ]
    : [];
  const quiet = tiles.every((tile) => tile.count === 0);
  const rows = requests.data?.orders.slice(0, 5) ?? [];
  return (
    <div className="staff-page">
      <div className="staff-card-head">
        <div className="staff-card-title">
          <h2 className="staff-h3">
            {t("overview.operationsOverview", {
              defaultValue: "Operations overview",
            })}
          </h2>
          {value && (
            <span className="staff-small staff-subtle">
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="operations:messages.refreshed"
                defaults="Refreshed <time/>"
                components={{ time: <LocalTime value={value.observed_at} /> }}
              />
            </span>
          )}
        </div>
        <Button
          className="btn"
          onClick={reload}
          variant="secondary"
          busy={loading}
          busyLabel={t("overview.refreshing", { defaultValue: "Refreshing…" })}
        >
          {t("overview.refresh", { defaultValue: "Refresh" })}
        </Button>
      </div>
      {resource.error ? (
        <RegionError
          error={resource.error}
          message={t("overview.couldNotLoad", {
            defaultValue: "We couldn't load the operations overview.",
          })}
          retry={reload}
          busy={loading}
        />
      ) : null}
      {!value && !resource.error && (
        <p className="staff-panel-line" role="status">
          {t("overview.loadingOperations", {
            defaultValue: "Loading operations…",
          })}
        </p>
      )}
      {value && (
        <>
          {value.jobs.length > 0 && (
            <Note
              tone="warning"
              title={t("overview.tasksNeedAttention", {
                count: value.jobs.length,
                defaultValue_one:
                  "{{count, number}} background task needs attention",
                defaultValue:
                  "{{count, number}} background tasks need attention",
              })}
              action={
                <Link
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  to="/admin/jobs"
                >
                  {t("overview.inspectAndRecoverBackgroundTasks", {
                    defaultValue: "Inspect and recover tasks",
                  })}
                </Link>
              }
            >
              {t("overview.inspectTaskState", {
                defaultValue:
                  "Inspect task state without viewing payloads or secrets.",
              })}
              <ul className="staff-note-list">
                {value.jobs.map((job) => (
                  <li key={job.id}>
                    {t("operations:messages.jobFailure", {
                      defaultValue: "{{kind}}: {{failure}}",
                      kind: kindLabel(job.kind, t),
                      failure: failureLabel(job.error_code, t),
                    })}
                  </li>
                ))}
              </ul>
              {value.oldest_runnable_at && (
                <p className="staff-note-line">
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey="operations:messages.oldestRunnable"
                    defaults="Oldest runnable task was due <time/>."
                    components={{
                      time: <LocalTime value={value.oldest_runnable_at} />,
                    }}
                  />
                </p>
              )}
            </Note>
          )}
          <section className="staff-section" aria-labelledby="ops-queues">
            <h2 id="ops-queues" className="staff-h3">
              {t("overview.queues", { defaultValue: "Queues" })}
            </h2>
            {quiet ? (
              <p className="staff-panel-line">
                {t("overview.noActivityInTheMonitoredQueuesAt", {
                  defaultValue:
                    "No activity in the monitored queues at this refresh.",
                })}
              </p>
            ) : (
              <ul className="staff-tiles">
                {tiles.map((tile) => (
                  <li key={tile.key}>
                    <Link className="staff-tile" to={tile.href}>
                      <span className="staff-tile-label">{tile.label}</span>
                      <span className="staff-tile-count">
                        {formatNumber(tile.count)}
                      </span>
                      {tile.held !== undefined && (
                        <span className="staff-small">
                          <Trans
                            i18n={i18n}
                            t={t}
                            i18nKey="operations:overview.heldAmount"
                            defaults="<money>{{amount}}</money> held"
                            values={{ amount: tile.held }}
                            components={{
                              money: <span className="staff-money" />,
                            }}
                          />
                        </span>
                      )}
                      {tile.line && (
                        <span className="staff-tile-line">{tile.line}</span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <p className="staff-foot">
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="operations:messages.countsBasis"
                defaults="Counts are at the refresh time above. Checkout, payment exceptions and outgoing transfers are in <finance>Finance</finance>; recorded totals are in <reports>Reports</reports>."
                components={{
                  finance: <Link to="/admin/finance" />,
                  reports: <Link to="/admin/reports" />,
                }}
              />
            </p>
          </section>
          <section className="ui-card" aria-labelledby="ops-requests">
            <CardHead
              id="ops-requests"
              title={t("overview.oldestRequestsToReview", {
                defaultValue: "Oldest requests to review",
              })}
            >
              <CardLink to="/admin/orders">
                {t("overview.openTheCompleteOrderQueue", {
                  defaultValue: "View all orders",
                })}
              </CardLink>
            </CardHead>
            {requests.error ? (
              <RegionError
                error={requests.error}
                message={t("overview.requestsCouldNotLoad", {
                  defaultValue: "We couldn't load the requests to review.",
                })}
                retry={requests.reload}
                busy={requests.loading}
              />
            ) : !requests.data ? (
              <p className="staff-panel-line" role="status">
                {t("overview.loadingRequests", {
                  defaultValue: "Loading requests…",
                })}
              </p>
            ) : rows.length === 0 ? (
              <p className="staff-panel-line">
                {t("overview.noSubmittedOrdersAreWaitingForReview", {
                  defaultValue: "No submitted orders are waiting for review.",
                })}
              </p>
            ) : (
              <div className="staff-table-wrap">
                <table className="staff-t">
                  <caption>
                    {t("overview.oldestRequestsToReview", {
                      defaultValue: "Oldest requests to review",
                    })}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col" data-w="18">
                        {t("overview.order", { defaultValue: "Order" })}
                      </th>
                      <th scope="col" data-w="18">
                        {t("overview.customer", { defaultValue: "Customer" })}
                      </th>
                      <th scope="col" data-w="26">
                        {t("overview.product", { defaultValue: "Product" })}
                      </th>
                      <th scope="col" data-w="16">
                        {t("overview.waiting", { defaultValue: "Waiting" })}
                      </th>
                      <th scope="col" data-w="22">
                        {t("overview.nextStep", { defaultValue: "Next step" })}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((order) => (
                      <tr key={order.id}>
                        <td
                          data-label={t("overview.order", {
                            defaultValue: "Order",
                          })}
                        >
                          <Link
                            className="staff-mono"
                            to={`/admin/orders/${order.id}`}
                          >
                            {order.id.slice(0, 8)}
                          </Link>
                        </td>
                        <td
                          data-label={t("overview.customer", {
                            defaultValue: "Customer",
                          })}
                        >
                          <bdi>
                            {order.staff?.customer_name ||
                              t("overview.customerUnavailable", {
                                defaultValue: "Customer unavailable",
                              })}
                          </bdi>
                        </td>
                        <td
                          data-label={t("overview.product", {
                            defaultValue: "Product",
                          })}
                        >
                          <span className="staff-cell">
                            <bdi>{productName(order, undefined, t)}</bdi>
                            <GameTag game={order.slug}>
                              {order.game_name}
                            </GameTag>
                          </span>
                        </td>
                        <td
                          data-label={t("overview.waiting", {
                            defaultValue: "Waiting",
                          })}
                        >
                          <span className="staff-num">
                            {now !== null &&
                              formatWaiting(order.created_at, now, locale)}
                          </span>
                        </td>
                        <td
                          data-label={t("overview.nextStep", {
                            defaultValue: "Next step",
                          })}
                        >
                          {/* Every row is a submitted order: its next step. */}
                          <Pill tone="action">
                            {t("overview.reviewRequest", {
                              defaultValue: "Review request",
                            })}
                          </Pill>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <section className="ui-card" aria-labelledby="ops-sessions">
            <CardHead
              id="ops-sessions"
              title={t("overview.nextConfirmedSessions", {
                defaultValue: "Next confirmed sessions",
              })}
              note={t("overview.startingWithinTheNext24HoursTimes", {
                defaultValue:
                  "In the next 24 hours, in your device’s time zone.",
              })}
            >
              <CardLink to="/admin/calendar">
                {t("overview.openStaffCalendars", {
                  defaultValue: "View staff calendars",
                })}
              </CardLink>
            </CardHead>
            {value.sessions.length ? (
              <ul className="staff-rows">
                {value.sessions.slice(0, 5).map((row) => (
                  <li key={`${row.href}-${row.at}`} className="staff-row">
                    <div className="staff-row-main">
                      <span className="staff-row-title staff-num">
                        <LocalTime value={row.at} style="session" />
                        {row.person && (
                          <>
                            {" · "}
                            <bdi>{row.person}</bdi>
                          </>
                        )}
                      </span>
                      <span className="staff-small staff-subtle">
                        {t("overview.sessionLine", {
                          defaultValue: "{{label}} · Order {{reference}}",
                          label: operationMessage(row.label, t),
                          reference: row.href.split("/").pop()?.slice(0, 8),
                        })}
                      </span>
                    </div>
                    <Link
                      className="btn"
                      data-variant="quiet"
                      data-size="sm"
                      to={row.href}
                    >
                      {t("overview.viewAssignment", {
                        defaultValue: "View assignment",
                      })}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="staff-panel-line">
                {t("overview.noConfirmedSessionsStartInThisWindow", {
                  defaultValue: "No confirmed sessions start in this window.",
                })}
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
