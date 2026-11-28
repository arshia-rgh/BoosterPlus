import { financeViewPath } from "../payments/finance-views";
import "../ui/secondary.css";
import { WorkSummary } from "./work-summary";
import Bookings from "./bookings";
import Coordination from "./coordination";
import ForecastControls from "./forecast";
import { Action, ErrorNotice } from "../catalog/controls";
import type { Detail } from "../orders/model";
import type { OrderWorkState, WorkReadinessState } from "../orders/order-work";
import { Assignment, ExecutionActions } from "./actions";
import Handoff from "./handoff";
import { active } from "./model";
import { Link } from "../portal-router";
import { PhoneEditNote } from "../admin/editor-lock";

/** The Work tab for staff and Progress tab for customers. */
export default function FulfillmentPanel({
  detail,
  admin,
  reload,
  visible = true,
  disabled = false,
  localCoordination = false,
  state,
  readiness,
}: {
  detail: Detail;
  admin: boolean;
  reload: () => void;
  visible?: boolean;
  disabled?: boolean;
  localCoordination?: boolean;
  state: OrderWorkState;
  readiness?: WorkReadinessState;
}) {
  const { work, missing } = state;
  const refresh = () => {
    state.reload();
    readiness?.reload();
    reload();
  };
  return (
    <section className="catalog-section">
      {admin && (
        <>
          <h2>Work</h2>
          <p>
            <Link
              to={`${financeViewPath("booster-earnings")}?order_id=${detail.order.id}`}
            >
              All booster shares and order pay totals
            </Link>
          </p>
        </>
      )}
      <fieldset className="order-task-controls" disabled={disabled}>
        <legend className="sr-only">
          {admin ? "Work controls" : "Progress details"}
        </legend>
        {!!state.error && (
          <div className="order-quiet-retry">
            <ErrorNotice error={state.error} />
            <Action variant="secondary" onClick={state.reload}>
              Try again
            </Action>
          </div>
        )}
        {work ? (
          <>
            {/* Assignment and actions stay mounted through a failed refresh. */}
            {!admin && active(work) && work.state !== "in_progress" && (
              <Handoff detail={detail} work={work} reload={refresh} />
            )}
            <WorkSummary work={work} customer={!admin} />
            {/* Round 14 (S2): below 768 the admin is for reading (R-088). The
                work's status, progress and booster stay; no control does. */}
            {admin && active(work) && (
              <div className="order-phone-summary" data-phone-only>
                <PhoneEditNote />
                <p>
                  Booster:{" "}
                  {work.assigned_id ? work.alias || "Assigned" : "Not assigned"}
                </p>
              </div>
            )}
            {!admin && work.state === "in_progress" && (
              <Handoff detail={detail} work={work} reload={refresh} />
            )}
            {admin && (
              <div data-edit-entry>
                <ExecutionActions
                  work={work}
                  admin
                  reload={refresh}
                  {...(readiness ? { readiness } : {})}
                />
              </div>
            )}
            {work.mode === "together" && (
              <div id="order-sessions" tabIndex={-1}>
                <Bookings
                  work={work}
                  audience={admin ? "admin" : "account"}
                  reload={refresh}
                  visible={visible}
                  disabled={disabled}
                />
              </div>
            )}
            <Coordination
              work={work}
              local={localCoordination}
              audience={admin ? "admin" : "account"}
              reload={refresh}
              blockers={readiness?.data?.blockers ?? []}
            />
            {admin && active(work) && (
              <div data-edit-entry>
                <ForecastControls work={work} reload={refresh} />
                <Assignment
                  id={work.order_id}
                  orderVersion={work.order_version}
                  work={work}
                  reload={refresh}
                />
              </div>
            )}
          </>
        ) : missing ? (
          admin ? (
            <>
              <div data-edit-entry>
                <Assignment
                  id={detail.order.id}
                  orderVersion={detail.order.version}
                  work={null}
                  reload={refresh}
                />
              </div>
              <div className="order-phone-summary" data-phone-only>
                <PhoneEditNote />
                <p>Booster: Not assigned</p>
              </div>
            </>
          ) : (
            <p>We're choosing your booster.</p>
          )
        ) : !state.checked ? (
          <p role="status">Loading…</p>
        ) : null}
      </fieldset>
    </section>
  );
}
export { BoosterQueue, BoosterOrder } from "./booster-workspace";
