import { z } from "../validation";
import { Action, ErrorNotice } from "../catalog/controls";
import { useResource } from "../orders/resource";
import type { Work } from "./model";
import { ExecutionActions } from "./actions";
const schema = z.object({
  ready: z.boolean(),
  requirement: z.enum([
    "ready",
    "details",
    "game_access",
    "confirmed_session",
    "service_hold",
    "pay_agreement",
    "not_active",
  ]),
  checked_at: z.string(),
});
const messages = {
  ready:
    "Required details and access or scheduling prerequisites are present. The server checks again when you start or resume.",
  details: "Waiting for the customer to complete required order details.",
  game_access:
    "Current temporary game access is missing or expired. Ask the customer to update it through their order.",
  confirmed_session:
    "A future confirmed session is required. Review proposals in Sessions.",
  service_hold:
    "An open service case blocks execution. Ask your administrator to resolve the case.",
  pay_agreement:
    "Accept the current net-pay agreement before starting or resuming this assignment.",
  not_active:
    "This assignment is no longer active. No start or resume action is available.",
};
export default function AssignmentActions({
  work,
  reload,
}: {
  work: Work;
  reload: () => void;
}) {
  const readiness = useResource(
    `/booster/fulfillment/${work.order_id}/readiness?revision=${String(work.version)}&order=${String(work.order_version)}&access=${String(work.access_version)}`,
    schema,
  );
  const readinessPanel = (
    <section className="assignment-readiness" aria-label="Assignment readiness">
      <div className="assignment-readiness-heading">
        <h4>
          {readiness.data?.ready ? "Ready for work" : "Work prerequisites"}
        </h4>
        <Action
          variant="secondary"
          disabled={readiness.loading}
          onClick={readiness.reload}
        >
          Check again
        </Action>
      </div>
      <ErrorNotice error={readiness.error} />
      {readiness.data ? (
        readiness.data.ready ? (
          <details>
            <summary>Readiness checks</summary>
            <p>{messages[readiness.data.requirement]}</p>
          </details>
        ) : (
          <p>{messages[readiness.data.requirement]}</p>
        )
      ) : (
        <p role="status">
          {readiness.loading
            ? "Checking required details and access…"
            : "Readiness is unavailable. Check again before starting work."}
        </p>
      )}
    </section>
  );
  return (
    <>
      {!["queued", "in_progress", "on_hold"].includes(work.state) && (
        <p>
          Progress reporting is closed for this assignment. Its overview remains
          available.
        </p>
      )}
      <ExecutionActions
        work={work}
        admin={false}
        reload={reload}
        readiness={readinessPanel}
        startAllowed={
          !!readiness.data?.ready && !readiness.loading && !readiness.error
        }
      />
    </>
  );
}
