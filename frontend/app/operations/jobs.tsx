import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { ActionFields, requireText } from "../ui/action-fields";
import { AttemptHistory } from "./attempts";
import { type ListTone } from "../ui/list-rows";
import { localDateTime } from "../ui/data-table";
import { errorMessage } from "../identity/api";
import "../ui/secondary.css";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "../portal-router";
import { ErrorNotice, Text } from "../catalog/controls";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import { RegionError } from "../ui/feedback";
import { Note } from "../ui/note";
import { PhoneEditNote } from "../ui/editor-lock";
import {
  CardHead,
  Pill,
  StaffEmpty,
  StaffFilters,
  StaffPager,
} from "../admin/staff-page";
import {
  jobSchema,
  jobStateSchema,
  listingSchema,
  kindLabel,
  stateLabel,
  failureLabel,
  type Job,
} from "./model";
import "./jobs.css";

// Column widths (%) from the AdmJobs board, 1280 and up.
const jobWidths = [34, 15, 11, 18, 11, 11];

const short = (id: string) => id.slice(0, 8);

/** The audited retry (canvas AdmJobs): the reason, then one primary. */
function Retry({ job, retried }: { job: Job; retried: () => void }) {
  const { t } = useI18n("operations");
  const [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  async function retry() {
    setBusy(true);
    setError(null);
    try {
      requireText("reason", reason, 1, 2000, t);
      await post(
        `/admin/jobs/${encodeURIComponent(job.id)}/retry`,
        { generation: job.retry_generation, reason },
        jobSchema,
      );
      retried();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <ActionFields error={error} busy={busy}>
      <div className="jobs-retry">
        <Note tone="warning">
          {t("jobs.investigateFailureFirst", {
            defaultValue:
              "Investigate the failure first. Another attempt may resend an email after an ambiguous delivery result; the handler checks current eligibility and expired references.",
          })}
        </Note>
        <PhoneEditNote />
        <div className="jobs-retry" data-edit-entry>
          <h3 className="jobs-label">
            {t("operations:copy.reviewAndRetryThisTask", {
              defaultValue: "Review and retry this task",
            })}
          </h3>
          <ErrorNotice error={error} />
          <fieldset className="jobs-retry-fields" disabled={busy}>
            <Text
              name="reason"
              label={t("jobs.reasonForRetry", {
                defaultValue: "Reason for retry",
              })}
              multiline
              value={reason}
              change={setReason}
              help={t("jobs.retryReasonHelp", {
                defaultValue:
                  "Describe the investigation and why another attempt is appropriate. Do not include credentials or private messages.",
              })}
            />
          </fieldset>
          {/* Outside the locked fieldset, so it keeps focus while busy (#681). */}
          <button
            type="button"
            className="btn"
            data-variant="primary"
            aria-busy={busy || undefined}
            aria-disabled={busy || undefined}
            onClick={() => {
              if (!busy) void retry();
            }}
          >
            {busy
              ? t("jobs.queuing", { defaultValue: "Queuing…" })
              : t("jobs.queueAnotherAttempt", {
                  defaultValue: "Queue another attempt",
                })}
          </button>
        </div>
      </div>
    </ActionFields>
  );
}
function RetryQueued() {
  const { t } = useI18n("operations");
  return (
    <Note>
      {t("jobs.anotherAttemptQueued", {
        defaultValue: "Another attempt queued. Audited task recovery recorded.",
      })}
    </Note>
  );
}
function TaskDetail({
  job,
  retried,
  onRetried,
}: {
  job: Job;
  retried: boolean;
  onRetried: () => void;
}) {
  const { t, i18n, locale } = useI18n("operations");
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    // Opening a task from the table moves focus to it.
    section.current?.focus();
  }, []);
  const date = (value: string) => (
    <time dateTime={value}>{localDateTime(value, locale)}</time>
  );
  return (
    <section
      ref={section}
      className="ui-card"
      aria-label={t("operations:messages.task", {
        defaultValue: "Task {{id}}",
        id: job.id,
      })}
      tabIndex={-1}
    >
      <CardHead
        title={
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="operations:jobs.taskHeading"
            defaults="Task <id>{{id}}</id>"
            values={{ id: short(job.id) }}
            components={{ id: <span className="staff-mono" /> }}
          />
        }
      />
      <dl className="staff-facts jobs-facts">
        <div>
          <dt>{t("jobs.taskReference", { defaultValue: "Task reference" })}</dt>
          <dd className="staff-mono">{job.id}</dd>
        </div>
        <div>
          <dt>{t("jobs.created", { defaultValue: "Created" })}</dt>
          <dd>{date(job.created_at)}</dd>
        </div>
        <div>
          <dt>{t("jobs.scheduled", { defaultValue: "Scheduled" })}</dt>
          <dd>{date(job.available_at)}</dd>
        </div>
        {job.lease_until && (
          <div>
            <dt>
              {t("jobs.currentLeaseEnds", {
                defaultValue: "Current lease ends",
              })}
            </dt>
            <dd>{date(job.lease_until)}</dd>
          </div>
        )}
      </dl>
      {retried ? (
        <RetryQueued />
      ) : job.retryable ? (
        <Retry key={job.retry_generation} job={job} retried={onRetried} />
      ) : job.state === "failed" ? (
        <Note tone="danger">
          {t("jobs.thisTaskRequiresOperatorInvestigationBeforeIt", {
            defaultValue:
              "This task requires operator investigation before it can be recovered.",
          })}
        </Note>
      ) : job.state === "pending" || job.state === "running" ? (
        <Note tone="info">
          {t("jobs.scheduledAndRunningCannotBeRetried", {
            defaultValue:
              "Scheduled and running tasks cannot be manually retried.",
          })}
        </Note>
      ) : null}
      <hr className="jobs-rule" />
      <AttemptHistory
        key={`${job.id}:${String(job.retry_generation)}`}
        id={job.id}
      />
    </section>
  );
}
// Canvas pills: needs attention bad, scheduled plain, running info.
function stateTone(state: Job["state"]): ListTone {
  return state === "failed"
    ? "problem"
    : state === "complete"
      ? "done"
      : state === "running"
        ? "working"
        : "closed";
}
const kinds = [
  "news.publish",
  "payments.refund",
  "payments.payout",
  "payments.seller_obligation",
  "payments.outgoing_reconcile",
  "payments.invoice",
  "payments.reconcile",
  "system.ping",
  "identity.email",
  "activity.email",
  "media.scan",
  "availability.changed",
  "availability.fanout",
  "availability.email",
  "supplier.price_sync",
];
/** Jobs (canvas AdmJobs): filters, the task table and one task open. */
export default function BackgroundJobs() {
  const { t, i18n, locale, formatNumber } = useI18n("operations");
  const [params, setParams] = useSearchParams(),
    state = params.get("state") ?? "failed",
    kind = params.get("kind") ?? "",
    after = params.get("after") ?? "",
    selected = params.get("task") ?? "",
    resource = useResource(
      `/admin/jobs?state=${encodeURIComponent(state)}&kind=${encodeURIComponent(kind)}&after=${encodeURIComponent(after)}`,
      listingSchema,
    );
  const taskLink = (job: Job) => {
    const next = new URLSearchParams(params);
    next.set("task", job.id);
    return `?${next.toString()}`;
  };
  const items = resource.data?.items;
  const open = items?.find((job) => job.id === selected);
  // Page level: a retried failed task leaves the failed list on reload,
  // and the confirmation must outlive its detail panel.
  const [retriedID, setRetriedID] = useState("");
  const heads = {
    task: t("operations:copy.task", { defaultValue: "Task" }),
    state: t("operations:copy.state", { defaultValue: "State" }),
    attempts: t("operations:copy.attempts", { defaultValue: "Attempts" }),
    failure: t("operations:copy.failure", { defaultValue: "Failure" }),
    created: t("operations:copy.created", { defaultValue: "Created" }),
    scheduled: t("operations:copy.scheduled", { defaultValue: "Scheduled" }),
  };
  const date = (value: string) => (
    <time className="staff-small staff-subtle staff-num" dateTime={value}>
      {localDateTime(value, locale)}
    </time>
  );
  return (
    <div className="staff-page">
      <section className="ui-card" aria-labelledby="jobs-heading">
        <CardHead
          id="jobs-heading"
          title={t("jobs.backgroundTasks", {
            defaultValue: "Background tasks",
          })}
        />
        <p className="staff-small staff-muted">
          {t("jobs.inspectTaskStateWithoutViewingPayloadsOr", {
            defaultValue:
              "Inspect task state without viewing payloads or secrets. Retry only after investigation; scheduled and running tasks cannot be manually retried.",
          })}
        </p>
        <div className="jobs-toolbar">
          <StaffFilters
            label={t("jobs.filterJobs", { defaultValue: "Filter jobs" })}
            selects={[
              {
                key: "state",
                label: t("operations:copy.taskState", {
                  defaultValue: "Task state",
                }),
                value: state,
                options: jobStateSchema.options.map(
                  (value) => [value, stateLabel(value, t)] as const,
                ),
              },
              {
                key: "kind",
                label: t("operations:copy.taskKind", {
                  defaultValue: "Task kind",
                }),
                value: kind,
                options: [
                  [
                    "",
                    t("operations:copy.allTaskKinds", {
                      defaultValue: "All task kinds",
                    }),
                  ],
                  ...kinds.map(
                    (value) => [value, kindLabel(value, t)] as const,
                  ),
                ],
              },
            ]}
            apply={(key, value) => {
              setParams((query) => {
                if (value) query.set(key, value);
                else query.delete(key);
                for (const name of ["task", "after", "offset", "pages"])
                  query.delete(name);
                return query;
              });
            }}
          />
          <button
            type="button"
            className="btn"
            data-variant="secondary"
            disabled={resource.loading}
            onClick={() => {
              // A fresh read shows the task's own state again.
              setRetriedID("");
              resource.reload();
            }}
          >
            {t("jobs.refreshBackgroundTasks", {
              defaultValue: "Refresh background tasks",
            })}
          </button>
        </div>
        {resource.error ? (
          <RegionError
            error={resource.error}
            message={errorMessage(resource.error, t, locale)}
            retry={resource.reload}
            busy={resource.loading}
          />
        ) : !items ? (
          <p className="staff-panel-line" role="status">
            {t("jobs.loadingBackgroundTasks", {
              defaultValue: "Loading background tasks…",
            })}
          </p>
        ) : !items.length ? (
          <StaffEmpty
            icon="hourglass-medium"
            title={t("operations:copy.noTasksMatchThisView", {
              defaultValue: "No tasks match this view",
            })}
          >
            {t("operations:copy.chooseAnotherStateOrTaskKind", {
              defaultValue: "Choose another state or task kind.",
            })}
          </StaffEmpty>
        ) : (
          <>
            <div className="staff-table-wrap">
              <table className="staff-t">
                <caption>
                  {t("jobs.backgroundTasks", {
                    defaultValue: "Background tasks",
                  })}
                </caption>
                <thead>
                  <tr>
                    {Object.values(heads).map((head, index) => (
                      <th key={head} scope="col" data-w={jobWidths.at(index)}>
                        {head}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((job) => (
                    <tr key={job.id}>
                      <td data-label={heads.task}>
                        <Link
                          className="staff-link"
                          to={taskLink(job)}
                          aria-current={job.id === selected || undefined}
                        >
                          <Trans
                            i18n={i18n}
                            t={t}
                            i18nKey="operations:jobs.taskLink"
                            defaults="{{kind}} task <id>{{id}}</id>"
                            values={{
                              kind: kindLabel(job.kind, t),
                              id: short(job.id),
                            }}
                            components={{ id: <span className="staff-mono" /> }}
                          />
                        </Link>
                      </td>
                      <td data-label={heads.state}>
                        <Pill tone={stateTone(job.state)}>
                          {stateLabel(job.state, t)}
                        </Pill>
                      </td>
                      <td data-label={heads.attempts}>
                        <span className="staff-num">
                          {t("operations:messages.attemptsOf", {
                            defaultValue: "{{attempts}} of {{max}}",
                            attempts: formatNumber(job.attempts),
                            max: formatNumber(job.max_attempts),
                          })}
                        </span>
                      </td>
                      <td data-label={heads.failure}>
                        <span className="staff-small">
                          {failureLabel(job.error_code, t)}
                        </span>
                      </td>
                      <td data-label={heads.created}>{date(job.created_at)}</td>
                      <td data-label={heads.scheduled}>
                        {date(job.available_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <StaffPager
              label={t("jobs.taskPages", { defaultValue: "Task pages" })}
              count={items.length}
              next={resource.data?.next ?? ""}
              nextLabel={t("ui:dataTable.next", { defaultValue: "Next" })}
            />
          </>
        )}
      </section>
      {open && (
        <TaskDetail
          key={open.id}
          job={open}
          retried={retriedID === open.id}
          onRetried={() => {
            setRetriedID(open.id);
            resource.reload();
          }}
        />
      )}
      {selected && items && !open && retriedID === selected && <RetryQueued />}
      {selected && items && !open && retriedID !== selected && (
        <p className="staff-panel-line" role="status">
          {t("jobs.thatTaskIsNotOnThisPage", {
            defaultValue:
              "That task is not on this page. Choose it again from the list.",
          })}
        </p>
      )}
    </div>
  );
}
