import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { useState } from "react";
import { LocalTime } from "../ui/local-time";
import { z } from "../validation";
import { RegionError } from "../ui/feedback";
import { useResource } from "../orders/resource";
import "./attempts.css";
const schema = z.object({
  items: z.array(
    z.object({
      generation: z.number().int(),
      number: z.number().int(),
      outcome: z.enum([
        "running",
        "complete",
        "handler_failed",
        "lease_expired",
        "unavailable",
      ]),
      started_at: z.string(),
      finished_at: z.string().nullable(),
    }),
  ),
  next: z.string(),
});
const outcomeLabels = (t: import("../i18n/runtime").Translator) =>
  new Map([
    [
      "running",
      t("operations:copy.startedAwaitingOutcome", {
        defaultValue: "Started; awaiting outcome",
      }),
    ],
    ["complete", t("operations:copy.completed", { defaultValue: "Completed" })],
    [
      "handler_failed",
      t("operations:copy.handlerReportedFailure", {
        defaultValue: "Handler reported failure",
      }),
    ],
    [
      "lease_expired",
      t("operations:copy.workerLeaseExpired", {
        defaultValue: "Worker lease expired",
      }),
    ],
    [
      "unavailable",
      t("operations:copy.outcomeUnavailable", {
        defaultValue: "Outcome unavailable",
      }),
    ],
  ]);
/**
 * The selected task's recorded attempts (canvas AdmJobs): one panel per
 * attempt, newest first, read when the task is opened.
 */
export function AttemptHistory({ id }: { id: string }) {
  const { t, i18n, formatNumber } = useI18n("operations");
  const [after, setAfter] = useState("");
  const resource = useResource(
    `/admin/jobs/${encodeURIComponent(id)}/attempts?after=${encodeURIComponent(after)}`,
    schema,
  );
  const outcomes = outcomeLabels(t);
  const at = (key: string, fallback: string, value: string) => (
    <Trans
      i18n={i18n}
      t={t}
      i18nKey={key}
      defaults={fallback}
      components={{ time: <LocalTime value={value} /> }}
    />
  );
  return (
    <section className="staff-section" aria-labelledby={`attempts-${id}`}>
      <div className="staff-card-head">
        <h3 id={`attempts-${id}`} className="staff-label">
          {t("attempts.recordedTaskAttempts", {
            defaultValue: "Recorded task attempts",
          })}
        </h3>
        <button
          type="button"
          className="btn"
          data-variant="secondary"
          data-size="sm"
          disabled={resource.loading}
          onClick={resource.reload}
        >
          {t("attempts.refreshAttemptHistory", {
            defaultValue: "Refresh attempt history",
          })}
        </button>
      </div>
      <p className="staff-small staff-subtle">
        {t("attempts.attemptsAreRecordedFromTheDeploymentThat", {
          defaultValue:
            "Attempts are recorded from the deployment that introduced this history. Earlier attempt timestamps are unavailable. No message, payment or file contents are shown.",
        })}
      </p>
      {resource.error ? (
        <RegionError
          error={resource.error}
          message={t("attempts.couldNotLoad", {
            defaultValue: "We couldn't load the attempt history.",
          })}
          retry={resource.reload}
          busy={resource.loading}
        />
      ) : !resource.data ? (
        <p className="staff-panel-line" role="status">
          {t("attempts.loadingAttemptHistory", {
            defaultValue: "Loading attempt history…",
          })}
        </p>
      ) : !resource.data.items.length ? (
        <p className="staff-panel-line">
          {t("attempts.noRecordedAttemptsThisTaskMayPredate", {
            defaultValue:
              "No recorded attempts. This task may predate attempt recording or may not have run.",
          })}
        </p>
      ) : (
        <ol className="attempt-list">
          {resource.data.items.map((item) => (
            <li
              key={`${String(item.generation)}:${String(item.number)}`}
              className="ui-panel attempt-row"
            >
              <span>
                {t("operations:messages.runAttempt", {
                  defaultValue: "Run {{run}} · Attempt {{attempt}}",
                  run: formatNumber(item.generation + 1),
                  attempt: formatNumber(item.number),
                })}
              </span>
              <span className="staff-small staff-subtle">
                {outcomes.get(item.outcome)} ·{" "}
                {at(
                  "operations:messages.started",
                  "Started <time/>",
                  item.started_at,
                )}
                {item.finished_at && (
                  <>
                    {" · "}
                    {at(
                      "operations:messages.finished",
                      "Finished <time/>",
                      item.finished_at,
                    )}
                  </>
                )}
              </span>
            </li>
          ))}
        </ol>
      )}
      {(after || resource.data?.next) && (
        <div className="staff-pager">
          {after && (
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              data-size="sm"
              onClick={() => {
                setAfter("");
              }}
            >
              {t("attempts.newestAttempts", {
                defaultValue: "Newest attempts",
              })}
            </button>
          )}
          {resource.data?.next && (
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              data-size="sm"
              onClick={() => {
                setAfter(resource.data?.next ?? "");
              }}
            >
              {t("attempts.olderAttempts", { defaultValue: "Older attempts" })}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
