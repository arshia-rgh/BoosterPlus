import { ActionFields, requireText } from "../ui/action-fields";
import { AttemptHistory } from "./attempts";
import { Disclosure } from "../ui/primitives/disclosure";
import { filterQuery } from "../ui/list-navigation";
import { ListPill, type ListTone } from "../ui/list-rows";
import {
  DataTable,
  TablePagination,
  localDateTime,
  type Column,
} from "../ui/data-table";
import { errorMessage } from "../identity/api";
import "../ui/secondary.css";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "../portal-router";
import { Action, ErrorNotice, Text } from "../catalog/controls";
import { ListFilters } from "../ui/list-filters";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import { Skeleton } from "../ui/primitives";
import {
  jobSchema,
  jobStateSchema,
  listingSchema,
  kindLabel,
  stateLabel,
  failureLabel,
  type Job,
} from "./model";
function Retry({ job, reload }: { job: Job; reload: () => void }) {
  const [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  async function retry() {
    setBusy(true);
    setError(null);
    try {
      requireText("reason", reason);
      await post(
        `/admin/jobs/${encodeURIComponent(job.id)}/retry`,
        { generation: job.retry_generation, reason },
        jobSchema,
      );
      reload();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  if (!job.retryable) return null;
  return (
    <ActionFields error={error} busy={busy}>
      <Disclosure summary="Review and retry this task">
        <p>
          Investigate the failure first. Another attempt may resend an email
          after an ambiguous delivery result; the handler checks current
          eligibility and expired references. If this action needs fresh
          verification, a dialog lets you confirm it without leaving this task.
        </p>
        <ErrorNotice error={error} />
        <fieldset disabled={busy}>
          <legend>Audited task recovery</legend>
          <Text
            name="reason"
            label="Reason for retry"
            multiline
            value={reason}
            change={setReason}
            help="Describe the investigation and why another attempt is appropriate. Do not include credentials or private message content."
          />
          <Action
            disabled={busy}
            onClick={() => {
              void retry();
            }}
          >
            Queue another attempt
          </Action>
        </fieldset>
      </Disclosure>
    </ActionFields>
  );
}
function TaskDetail({ job, reload }: { job: Job; reload: () => void }) {
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    // Opening a task from the table moves focus to it.
    section.current?.focus();
  }, []);
  return (
    <section
      ref={section}
      className="catalog-section"
      aria-label={`Task ${job.id}`}
      tabIndex={-1}
    >
      {/* D2 (round 29): the task is a section under the page's h1. */}
      <h2 className="section-heading">{kindLabel(job.kind)}</h2>
      <p>
        {stateLabel(job.state)} · {job.attempts} of {job.max_attempts} automatic
        attempts
      </p>
      <p>{failureLabel(job.error_code)}</p>
      <dl>
        <dt>Task reference</dt>
        <dd className="wrap-anywhere">{job.id}</dd>
        <dt>Created</dt>
        <dd>
          <time dateTime={job.created_at}>{localDateTime(job.created_at)}</time>
        </dd>
        <dt>Scheduled</dt>
        <dd>
          <time dateTime={job.available_at}>
            {localDateTime(job.available_at)}
          </time>
        </dd>
        {job.lease_until && (
          <>
            <dt>Current lease ends</dt>
            <dd>
              <time dateTime={job.lease_until}>
                {localDateTime(job.lease_until)}
              </time>
            </dd>
          </>
        )}
      </dl>
      <AttemptHistory
        key={`${job.id}:${String(job.retry_generation)}`}
        id={job.id}
      />
      <Retry key={job.retry_generation} job={job} reload={reload} />
      {job.state === "failed" && !job.retryable && (
        <p>
          This task requires operator investigation before it can be recovered.
        </p>
      )}
    </section>
  );
}
function stateTone(state: Job["state"]): ListTone {
  return state === "failed"
    ? "problem"
    : state === "complete"
      ? "done"
      : "working";
}
/** Jobs queue, admin template A (04 §14.1): filters, table, one task open. */
export default function BackgroundJobs() {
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
  const open = resource.data?.items.find((job) => job.id === selected);
  const columns: Column<Job>[] = [
    { key: "kind", header: "Task", cell: (job) => kindLabel(job.kind) },
    {
      key: "state",
      header: "State",
      cell: (job) => (
        <ListPill tone={stateTone(job.state)}>{stateLabel(job.state)}</ListPill>
      ),
    },
    {
      key: "attempts",
      header: "Attempts",
      numeric: true,
      cell: (job) => `${String(job.attempts)} of ${String(job.max_attempts)}`,
      sortValue: (job) => job.attempts,
    },
    {
      key: "failure",
      header: "Failure",
      cell: (job) => failureLabel(job.error_code),
    },
    {
      key: "created",
      header: "Created",
      cell: (job) => (
        <time dateTime={job.created_at}>{localDateTime(job.created_at)}</time>
      ),
      sortValue: (job) => job.created_at,
    },
    {
      key: "scheduled",
      header: "Scheduled",
      defaultHidden: true,
      cell: (job) => (
        <time dateTime={job.available_at}>
          {localDateTime(job.available_at)}
        </time>
      ),
      sortValue: (job) => job.available_at,
    },
  ];
  return (
    <section className="admin-jobs">
      {/* The page h1 names the module (Jobs); no repeated heading. */}
      <p>
        Inspect task state without viewing payloads or secrets. Retry only after
        investigation; scheduled and running tasks cannot be manually retried.
      </p>
      {/* ListFilters (§6.9): state and kind in the Filters dialog,
          applied values as chips; failed tasks are the default view. */}
      <ListFilters
        title="Filter jobs"
        values={{ state, ...(kind ? { kind } : {}) }}
        defaults={{ state: "failed" }}
        fields={[
          {
            key: "state",
            label: "Task state",
            options: jobStateSchema.options.map(
              (value) => [value, stateLabel(value)] as const,
            ),
          },
          {
            key: "kind",
            label: "Task kind",
            options: [
              ["", "All task kinds"],
              ...[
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
              ].map((value) => [value, kindLabel(value)] as const),
            ],
          },
        ]}
        apply={(next) => {
          const query = filterQuery(params, {
            state: next.state ?? null,
            kind: next.kind ?? null,
            task: null,
          });
          query.delete("from");
          query.delete("pages");
          setParams(query);
        }}
      />
      <DataTable<Job>
        id="admin-jobs"
        label="Background tasks"
        columns={columns}
        rows={resource.data?.items ?? null}
        loading={resource.loading}
        error={resource.error ? errorMessage(resource.error) : null}
        onRetry={resource.reload}
        rowKey={(job) => job.id}
        rowName={(job) => `${kindLabel(job.kind)} task ${job.id}`}
        rowLink={(job) => ({ to: taskLink(job), label: kindLabel(job.kind) })}
        toolbar={
          <button
            type="button"
            className="btn"
            data-variant="secondary"
            disabled={resource.loading}
            onClick={resource.reload}
          >
            Refresh background tasks
          </button>
        }
        empty={{
          title: "No tasks match this view",
          description: "Choose another state or task kind.",
        }}
      />
      {resource.data && (
        <TablePagination
          count={resource.data.items.length}
          next={resource.data.next}
          noun={["task", "tasks"]}
          label="Task pages"
        />
      )}
      {open && <TaskDetail key={open.id} job={open} reload={resource.reload} />}
      {selected && !resource.data && !resource.error && (
        <section className="catalog-section task-pending" aria-hidden="true">
          <Skeleton label="" lines={6} />
        </section>
      )}
      {selected && resource.data && !open && (
        <p role="status">
          That task is not on this page. Choose it again from the list.
        </p>
      )}
    </section>
  );
}
