import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { useState } from "react";
import { LocalTime } from "../ui/local-time";
import { z } from "../validation";
import { Action, ErrorNotice } from "../catalog/controls";
import { useResource } from "../orders/resource";
import { Disclosure } from "../ui/primitives/disclosure";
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
function History({ id }: { id: string }) {
  const { t, i18n, formatNumber } = useI18n("operations");
  const [after, setAfter] = useState("");
  const resource = useResource(
    `/admin/jobs/${encodeURIComponent(id)}/attempts?after=${encodeURIComponent(after)}`,
    schema,
  );
  return (
    <section
      aria-label={t("attempts.recordedTaskAttempts", {
        defaultValue: "Recorded task attempts",
      })}
    >
      <p>
        {t("attempts.attemptsAreRecordedFromTheDeploymentThat", {
          defaultValue:
            "Attempts are recorded from the deployment that introduced this history. Earlier attempt timestamps are unavailable. No message, payment or file contents are shown.",
        })}
      </p>
      <Action
        variant="secondary"
        disabled={resource.loading}
        onClick={resource.reload}
      >
        {t("attempts.refreshAttemptHistory", {
          defaultValue: "Refresh attempt history",
        })}
      </Action>
      <ErrorNotice error={resource.error} />
      {resource.loading && (
        <p role="status">
          {t("attempts.loadingAttemptHistory", {
            defaultValue: "Loading attempt history…",
          })}
        </p>
      )}
      {resource.data && (
        <>
          <ol className="secondary-list">
            {resource.data.items.map((item) => (
              <li key={`${String(item.generation)}:${String(item.number)}`}>
                <h3 className="subsection-heading">
                  {t("operations:messages.runAttempt", {
                    defaultValue: "Run {{run}} · Attempt {{attempt}}",
                    run: formatNumber(item.generation + 1),
                    attempt: formatNumber(item.number),
                  })}
                </h3>
                <p>{outcomeLabels(t).get(item.outcome)}</p>
                <p>
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey="operations:messages.started"
                    defaults="Started <time/>"
                    components={{
                      time: (
                        <time dateTime={item.started_at}>
                          <LocalTime value={item.started_at} />
                        </time>
                      ),
                    }}
                  />
                </p>
                {item.finished_at && (
                  <p>
                    <Trans
                      i18n={i18n}
                      t={t}
                      i18nKey="operations:messages.finished"
                      defaults="Finished <time/>"
                      components={{
                        time: (
                          <time dateTime={item.finished_at}>
                            <LocalTime value={item.finished_at} />
                          </time>
                        ),
                      }}
                    />
                  </p>
                )}
              </li>
            ))}
          </ol>
          {!resource.data.items.length && (
            <p>
              {t("attempts.noRecordedAttemptsThisTaskMayPredate", {
                defaultValue:
                  "No recorded attempts. This task may predate attempt recording or may not have run.",
              })}
            </p>
          )}
          {resource.data.next && (
            <Action
              onClick={() => {
                setAfter(resource.data?.next ?? "");
              }}
            >
              {t("attempts.olderAttempts", { defaultValue: "Older attempts" })}
            </Action>
          )}
        </>
      )}
      {after && (
        <Action
          onClick={() => {
            setAfter("");
          }}
        >
          {t("attempts.newestAttempts", { defaultValue: "Newest attempts" })}
        </Action>
      )}
    </section>
  );
}
export function AttemptHistory({ id }: { id: string }) {
  const { t } = useI18n("operations");
  const [open, setOpen] = useState(false);
  return (
    <Disclosure
      summary={t("operations:copy.recordedAttemptHistory", {
        defaultValue: "Recorded attempt history",
      })}
      onToggle={setOpen}
    >
      {open && <History id={id} />}
    </Disclosure>
  );
}
