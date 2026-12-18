import { useI18n } from "../i18n/provider";
import { financeViewPath } from "../payments/finance-views";
import "../ui/secondary.css";
import { WorkSummary } from "./work-summary";
import Bookings from "./bookings";
import Coordination from "./coordination";
import { Action, ErrorNotice } from "../catalog/controls";
import type { Detail } from "../orders/model";
import type { OrderWorkState, WorkReadinessState } from "../orders/order-work";
import { useStaffSlots } from "../portal/staff-slots";
import Handoff from "./handoff";
import { active } from "./model";
import { Link } from "../portal-router";
import { PhoneEditNote } from "../ui/editor-lock";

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
  progress = true,
}: {
  detail: Detail;
  admin: boolean;
  reload: () => void;
  visible?: boolean;
  disabled?: boolean;
  localCoordination?: boolean;
  state: OrderWorkState;
  readiness?: WorkReadinessState;
  /** The customer order (card #566) shows progress in its own card. */
  progress?: boolean;
}) {
  const { t } = useI18n("fulfillment");
  const { Assignment, ExecutionActions, ForecastControls } = useStaffSlots();
  const { work, missing } = state;
  const refresh = () => {
    state.reload();
    readiness?.reload();
    reload();
  };
  return (
    <section className="catalog-section">
      {/* Card #566: the customer's card is titled like its legend. */}
      {!admin && !progress && (
        <h2 className="op-card-title">
          {t("fulfillment:copy.progressDetails", {
            defaultValue: "Progress details",
          })}
        </h2>
      )}
      {admin && (
        <>
          <h2>{t("panel.work", { defaultValue: "Work" })}</h2>
          <p>
            <Link
              to={`${financeViewPath("booster-earnings")}?order_id=${detail.order.id}`}
            >
              {t("panel.allBoosterSharesAndOrderPayTotals", {
                defaultValue: "All booster shares and order pay totals",
              })}
            </Link>
          </p>
        </>
      )}
      <fieldset className="order-task-controls" disabled={disabled}>
        <legend className="sr-only">
          {admin
            ? t("fulfillment:copy.workControls", {
                defaultValue: "Work controls",
              })
            : t("fulfillment:copy.progressDetails", {
                defaultValue: "Progress details",
              })}
        </legend>
        {!!state.error && (
          <div className="order-quiet-retry">
            <ErrorNotice error={state.error} />
            <Action variant="secondary" onClick={state.reload}>
              {t("panel.tryAgain", { defaultValue: "Try again" })}
            </Action>
          </div>
        )}
        {work ? (
          <>
            {/* Assignment and actions stay mounted through a failed refresh. */}
            {!admin && active(work) && work.state !== "in_progress" && (
              <Handoff detail={detail} work={work} reload={refresh} />
            )}
            <WorkSummary work={work} customer={!admin} progress={progress} />
            {/* Round 14 (S2): below 768 the admin is for reading (R-088). The
                work's status, progress and booster stay; no control does. */}
            {admin && active(work) && (
              <div className="order-phone-summary" data-phone-only>
                <PhoneEditNote />
                <p>
                  {t("panel.boosterLine", {
                    defaultValue: "Booster: {{booster}}",
                    booster: work.assigned_id
                      ? work.alias ||
                        t("panel.assigned", { defaultValue: "Assigned" })
                      : t("panel.notAssigned", {
                          defaultValue: "Not assigned",
                        }),
                  })}
                </p>
              </div>
            )}
            {!admin && work.state === "in_progress" && (
              <Handoff detail={detail} work={work} reload={refresh} />
            )}
            {admin && ExecutionActions && (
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
            {admin && active(work) && ForecastControls && Assignment && (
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
                {Assignment && (
                  <Assignment
                    id={detail.order.id}
                    orderVersion={detail.order.version}
                    work={null}
                    reload={refresh}
                  />
                )}
              </div>
              <div className="order-phone-summary" data-phone-only>
                <PhoneEditNote />
                <p>
                  {t("panel.boosterLine", {
                    defaultValue: "Booster: {{booster}}",
                    booster: t("panel.notAssigned", {
                      defaultValue: "Not assigned",
                    }),
                  })}
                </p>
              </div>
            </>
          ) : (
            <p>
              {t("panel.weReChoosingYourBooster", {
                defaultValue: "We're choosing your booster.",
              })}
            </p>
          )
        ) : !state.checked ? (
          <p role="status">
            {t("panel.loading", { defaultValue: "Loading…" })}
          </p>
        ) : null}
      </fieldset>
    </section>
  );
}
