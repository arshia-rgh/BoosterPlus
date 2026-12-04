import { Trans } from "react-i18next";
import { operationMessage } from "./messages";
import type { Locale } from "../i18n/locale";
import { useI18n } from "../i18n/provider";
import { Link } from "../portal-router";
import { LocalTime } from "../ui/local-time";
import { ErrorNotice } from "../catalog/controls";
import { useResource } from "../orders/resource";
import { overviewSchema, kindLabel, failureLabel } from "./model";
import { Disclosure } from "../ui/primitives/disclosure";
function queueAge(value: string, observed: string, locale: Locale = "en") {
  const minutes = Math.max(
    0,
    Math.floor((Date.parse(observed) - Date.parse(value)) / 60000),
  );
  if (locale !== "en")
    return new Intl.NumberFormat(locale, {
      style: "unit",
      unit: minutes < 60 ? "minute" : minutes < 1440 ? "hour" : "day",
      unitDisplay: "short",
    }).format(
      minutes < 60
        ? minutes
        : Math.floor(minutes / (minutes < 1440 ? 60 : 1440)),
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
  const { t, i18n, locale, formatNumber, formatMoney } = useI18n("operations");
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
          // R-083: the sub-line is the state and the oldest request's age;
          // the held amount is in the tile's title.
          sub: row.oldest_at
            ? t("overview.oldestAgo", {
                defaultValue: "Oldest {{age}} ago",
                age: queueAge(row.oldest_at, value.observed_at, locale),
              })
            : row.state === "pending"
              ? t("operations:copy.awaitingStaff", {
                  defaultValue: "Awaiting staff",
                })
              : t("operations:copy.processing", {
                  defaultValue: "Processing",
                }),
          age: t("operations:messages.heldAmount", {
            defaultValue: "{{amount}} held",
            amount: formatMoney(row.amount_minor, "USD"),
          }),
        })),
        ...value.cards
          .filter((card) => card.count > 0 && !/withdrawal/.test(card.key))
          .map((card) => ({
            key: card.key,
            href: card.href,
            label: operationMessage(card.label, t),
            count: card.count,
            sub: operationMessage(card.detail, t),
            age: "",
          })),
      ]
    : [];
  const quiet = value?.cards.filter((card) => card.count === 0) ?? [];
  return (
    <section
      aria-label={t("overview.operationsOverview", {
        defaultValue: "Operations overview",
      })}
      className="operations-overview"
    >
      <p className="ops-refreshed">
        {value && (
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="operations:messages.refreshed"
            defaults="Refreshed <time/>"
            components={{ time: <LocalTime value={value.observed_at} /> }}
          />
        )}
        <button
          type="button"
          className="ops-text-button"
          disabled={resource.loading}
          onClick={resource.reload}
        >
          {resource.loading
            ? t("overview.refreshing", { defaultValue: "Refreshing…" })
            : t("overview.refresh", { defaultValue: "Refresh" })}
        </button>
      </p>
      <ErrorNotice error={resource.error} />
      {resource.loading && !value && (
        <p role="status">
          {t("overview.loadingOperations", {
            defaultValue: "Loading operations…",
          })}
        </p>
      )}
      {value && (
        <>
          {value.jobs.length > 0 && (
            <section className="ops-alert" aria-labelledby="ops-alert-title">
              <h2 id="ops-alert-title">
                {t("overview.tasksNeedAttention", {
                  count: value.jobs.length,
                  defaultValue_one:
                    "{{count, number}} background task needs attention",
                  defaultValue:
                    "{{count, number}} background tasks need attention",
                })}
              </h2>
              <ul>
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
                <p>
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
              <Link className="ops-more" to="/admin/jobs">
                {t("overview.inspectAndRecoverBackgroundTasks", {
                  defaultValue: "Inspect and recover tasks",
                })}{" "}
                <span aria-hidden="true" data-directional="true">
                  →
                </span>
              </Link>
            </section>
          )}
          {figures.length ? (
            <ul
              className="ops-figures"
              aria-label={t("overview.queues", { defaultValue: "Queues" })}
            >
              {figures.map((figure) => (
                <li key={figure.key}>
                  <Link
                    className="ops-figure"
                    to={figure.href}
                    title={
                      figure.age
                        ? t("overview.figureTitleWithAge", {
                            defaultValue:
                              "{{label}}: {{count}}. {{sub}}, {{age}}.",
                            label: figure.label,
                            count: formatNumber(figure.count),
                            sub: figure.sub,
                            age: figure.age,
                          })
                        : t("overview.figureTitle", {
                            defaultValue: "{{label}}: {{count}}. {{sub}}.",
                            label: figure.label,
                            count: formatNumber(figure.count),
                            sub: figure.sub,
                          })
                    }
                  >
                    <span className="ops-figure-label">{figure.label}</span>
                    <span className="ops-figure-count">
                      {formatNumber(figure.count)}
                    </span>
                    <span className="ops-figure-sub">{figure.sub}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p>
              {t("overview.noActivityInTheMonitoredQueuesAt", {
                defaultValue:
                  "No activity in the monitored queues at this refresh.",
              })}
            </p>
          )}
          {quiet.length > 0 && (
            <Disclosure
              className="operations-quiet-queues"
              summary={t("operations:messages.quietQueues", {
                defaultValue: "Queues with no current items ({{countLabel}})",
                countLabel: formatNumber(quiet.length),
              })}
            >
              <ul className="ops-rows">
                {quiet.map((card) => (
                  <li key={card.key}>
                    <Link to={card.href}>
                      {operationMessage(card.label, t)}
                    </Link>
                    <span>{operationMessage(card.detail, t)}</span>
                  </li>
                ))}
              </ul>
            </Disclosure>
          )}
          <div className="operations-worklists">
            <section aria-labelledby="ops-requests-title">
              <h2 id="ops-requests-title">
                {t("overview.oldestRequestsToReview", {
                  defaultValue: "Oldest requests to review",
                })}
              </h2>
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
                <p>
                  {t("overview.noSubmittedOrdersAreWaitingForReview", {
                    defaultValue: "No submitted orders are waiting for review.",
                  })}
                </p>
              )}
              <Link className="ops-more" to="/admin/orders">
                {t("overview.openTheCompleteOrderQueue", {
                  defaultValue: "View all orders",
                })}{" "}
                <span aria-hidden="true" data-directional="true">
                  →
                </span>
              </Link>
            </section>
            <section aria-labelledby="ops-sessions-title">
              <h2 id="ops-sessions-title">
                {t("overview.nextConfirmedSessions", {
                  defaultValue: "Next confirmed sessions",
                })}
              </h2>
              <p className="ops-note">
                {t("overview.startingWithinTheNext24HoursTimes", {
                  defaultValue:
                    "In the next 24 hours, in your device’s time zone.",
                })}
              </p>
              {value.sessions.length ? (
                <ul className="ops-rows">
                  {value.sessions.slice(0, 5).map((row) => (
                    <li key={`${row.href}-${row.at}`}>
                      <Link to={row.href}>
                        {operationMessage(row.label, t)}
                      </Link>
                      <LocalTime value={row.at} style="session" />
                    </li>
                  ))}
                </ul>
              ) : (
                <p>
                  {t("overview.noConfirmedSessionsStartInThisWindow", {
                    defaultValue: "No confirmed sessions start in this window.",
                  })}
                </p>
              )}
              <Link className="ops-more" to="/admin/calendar">
                {t("overview.openStaffCalendars", {
                  defaultValue: "View staff calendars",
                })}{" "}
                <span aria-hidden="true" data-directional="true">
                  →
                </span>
              </Link>
            </section>
          </div>
          <p className="quiet">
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
        </>
      )}
    </section>
  );
}
