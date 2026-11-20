import { Trans } from "react-i18next";
import { operationMessage } from "./messages";
import type { Locale } from "../i18n/locale";
import { useI18n } from "../i18n/provider";
import { Link } from "../portal-router";
import { LocalTime } from "../ui/local-time";
import { Action, ErrorNotice } from "../catalog/controls";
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
export default function OperationsOverview() {
  const { t, i18n, locale, formatNumber, formatMoney } = useI18n("operations");
  const resource = useResource("/admin/operations", overviewSchema),
    value = resource.data;
  return (
    <section
      aria-label={t("overview.operationsOverview", {
        defaultValue: "Operations overview",
      })}
      className="operations-overview"
    >
      <h2>
        {t("overview.operationsOverview", {
          defaultValue: "Operations overview",
        })}
      </h2>
      <p>
        {t("overview.startWithWaitingRequestsThenCheckUpcoming", {
          defaultValue:
            "Start with waiting requests, then check upcoming sessions and service health.",
        })}
      </p>
      <nav
        className="operations-shortcuts"
        aria-label={t("overview.staffQuickActions", {
          defaultValue: "Staff quick actions",
        })}
      >
        {/* In-app links: one secondary-button pattern, no external arrow
            (↗ marks links that leave PLAYORA, §6.2). */}
        <Link
          className="btn"
          data-variant="secondary"
          to="/admin/orders?state=submitted"
        >
          {t("overview.reviewOrders", { defaultValue: "Review orders" })}
        </Link>
        <Link className="btn" data-variant="secondary" to="/admin/support">
          {t("overview.openSupportInbox", {
            defaultValue: "Open support inbox",
          })}
        </Link>
        <Link className="btn" data-variant="secondary" to="/admin/submissions">
          {t("overview.reviewSellerSubmissions", {
            defaultValue: "Review seller submissions",
          })}
        </Link>
      </nav>
      {/* Refresh is a secondary action; the page's tasks are the links. */}
      <Action
        variant="secondary"
        disabled={resource.loading}
        onClick={resource.reload}
      >
        {t("overview.refreshOperations", {
          defaultValue: "Refresh operations",
        })}
      </Action>
      <ErrorNotice error={resource.error} />
      {resource.loading && (
        <p role="status">
          {t("overview.loadingOperations", {
            defaultValue: "Loading operations…",
          })}
        </p>
      )}
      {value && (
        <>
          <p>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="operations:messages.refreshed"
              defaults="Refreshed <time/>"
              components={{
                time: (
                  <time dateTime={value.observed_at}>
                    <LocalTime value={value.observed_at} />
                  </time>
                ),
              }}
            />
          </p>
          <div className="operations-metrics">
            {value.withdrawals.map((row) => (
              <section
                className="operation-metric"
                key={row.portal + row.state}
              >
                <h3>
                  <Link to={row.href}>
                    {t("operations:messages.withdrawals", {
                      defaultValue: "{{portal}} withdrawals · {{state}}",
                      portal:
                        row.portal === "booster"
                          ? t("operations:copy.booster", {
                              defaultValue: "Booster",
                            })
                          : t("operations:copy.customer", {
                              defaultValue: "Customer",
                            }),
                      state:
                        row.state === "pending"
                          ? t("operations:copy.awaitingStaff", {
                              defaultValue: "Awaiting staff",
                            })
                          : t("operations:copy.processing", {
                              defaultValue: "Processing",
                            }),
                    })}
                  </Link>
                </h3>
                <p className="operation-count">{formatNumber(row.count)}</p>
                <p>
                  {t("operations:messages.heldAmount", {
                    defaultValue: "{{amount}} held",
                    amount: formatMoney(row.amount_minor, "USD"),
                  })}
                </p>
                <p>
                  {row.oldest_at ? (
                    <>
                      <Trans
                        i18n={i18n}
                        t={t}
                        i18nKey="operations:messages.oldest"
                        defaults="Oldest: {{age}} · <time/>"
                        components={{
                          time: (
                            <time dateTime={row.oldest_at}>
                              <LocalTime value={row.oldest_at} />
                            </time>
                          ),
                        }}
                        values={{
                          age: queueAge(
                            row.oldest_at,
                            value.observed_at,
                            locale,
                          ),
                        }}
                      />
                    </>
                  ) : (
                    t("operations:copy.noWaitingRequests", {
                      defaultValue: "No waiting requests",
                    })
                  )}
                </p>
              </section>
            ))}
            {value.cards
              .filter((card) => card.count > 0 && !/withdrawal/.test(card.key))
              .map((card) => (
                <section className="operation-metric" key={card.key}>
                  <h3>
                    <Link to={card.href}>
                      {operationMessage(card.label, t)}
                    </Link>
                  </h3>
                  <p className="operation-count">{formatNumber(card.count)}</p>
                  <p>{operationMessage(card.detail, t)}</p>
                </section>
              ))}
          </div>
          {!value.cards.some((card) => card.count > 0) &&
            !value.withdrawals.some((row) => row.count > 0) && (
              <p>
                {t("overview.noActivityInTheMonitoredQueuesAt", {
                  defaultValue:
                    "No activity in the monitored queues at this refresh.",
                })}
              </p>
            )}
          {value.cards.some((card) => card.count === 0) && (
            <Disclosure
              className="operations-quiet-queues"
              summary={t("operations:messages.quietQueues", {
                defaultValue: "Queues with no current items ({{countLabel}})",
                countLabel: formatNumber(
                  value.cards.filter((card) => card.count === 0).length,
                ),
              })}
            >
              <ul className="order-list">
                {value.cards
                  .filter((card) => card.count === 0)
                  .map((card) => (
                    <li key={card.key}>
                      <Link to={card.href}>
                        {t("operations:messages.queueCount", {
                          defaultValue: "{{label}}: {{countLabel}}",
                          label: operationMessage(card.label, t),
                          countLabel: formatNumber(0),
                        })}
                      </Link>
                      <span>{operationMessage(card.detail, t)}</span>
                    </li>
                  ))}
              </ul>
            </Disclosure>
          )}
          <div className="operations-worklists">
            <section className="catalog-section">
              <h3>
                {t("overview.oldestRequestsToReview", {
                  defaultValue: "Oldest requests to review",
                })}
              </h3>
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
                <p>
                  {t("overview.noSubmittedOrdersAreWaitingForReview", {
                    defaultValue: "No submitted orders are waiting for review.",
                  })}
                </p>
              )}
              <Link to="/admin/orders">
                {t("overview.openTheCompleteOrderQueue", {
                  defaultValue: "Open the complete order queue",
                })}
              </Link>
            </section>
            <section className="catalog-section">
              <h3>
                {t("overview.nextConfirmedSessions", {
                  defaultValue: "Next confirmed sessions",
                })}
              </h3>
              <p>
                {t("overview.startingWithinTheNext24HoursTimes", {
                  defaultValue:
                    "Starting within the next 24 hours. Times below use your device’s timezone.",
                })}
              </p>
              {value.sessions.length ? (
                <ul className="order-list">
                  {value.sessions.map((row) => (
                    <li key={`${row.href}-${row.at}`}>
                      <Link to={row.href}>
                        {operationMessage(row.label, t)}
                      </Link>
                      <time dateTime={row.at}>
                        <LocalTime value={row.at} />
                      </time>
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
              <Link to="/admin/calendar">
                {t("overview.openStaffCalendars", {
                  defaultValue: "Open staff calendars",
                })}
              </Link>
            </section>
          </div>
          <section className="catalog-section operations-health">
            <h3>
              {t("overview.backgroundTasksNeedingAttention", {
                defaultValue: "Background tasks needing attention",
              })}
            </h3>
            {value.oldest_runnable_at && (
              <p>
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="operations:messages.oldestRunnable"
                  defaults="Oldest runnable task was scheduled for <time/>."
                  components={{
                    time: (
                      <time dateTime={value.oldest_runnable_at}>
                        <LocalTime value={value.oldest_runnable_at} />
                      </time>
                    ),
                  }}
                />
              </p>
            )}
            {value.jobs.length ? (
              <ul>
                {value.jobs.map((job) => (
                  <li key={job.id}>
                    {t("operations:messages.jobFailure", {
                      defaultValue: "{{kind}} — {{failure}}",
                      kind: kindLabel(job.kind, t),
                      failure: failureLabel(job.error_code, t),
                    })}
                  </li>
                ))}
              </ul>
            ) : (
              <p>
                {t("overview.noFailedTasksAreWaiting", {
                  defaultValue: "No failed tasks are waiting.",
                })}
              </p>
            )}
            <Link to="/admin/jobs">
              {t("overview.inspectAndRecoverBackgroundTasks", {
                defaultValue: "Inspect and recover background tasks",
              })}
            </Link>
          </section>
          <p className="quiet">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="operations:messages.countsBasis"
              defaults="Counts reflect workflow activity at the refresh time above. Review <finance>finance</finance> for checkout, payment exceptions and outgoing transfers; use <reports>reports</reports> for recorded financial totals."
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
