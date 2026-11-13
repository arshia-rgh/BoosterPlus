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
            <WorkSummary work={work} />
            {!admin && work.state === "in_progress" && (
              <Handoff detail={detail} work={work} reload={refresh} />
            )}
            {admin && (
              <ExecutionActions
                work={work}
                admin
                reload={refresh}
                {...(readiness ? { readiness } : {})}
              />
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
              <>
                <ForecastControls work={work} reload={refresh} />
                <Assignment
                  id={work.order_id}
                  orderVersion={work.order_version}
                  work={work}
                  reload={refresh}
                />
              </>
            )}
          </>
        ) : missing ? (
          admin ? (
            <Assignment
              id={detail.order.id}
              orderVersion={detail.order.version}
              work={null}
              reload={refresh}
            />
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
