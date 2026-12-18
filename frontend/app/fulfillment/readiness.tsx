import { turnLabel } from "../orders/order-clarity-shared";
import { useI18n } from "../i18n/provider";
import { Action } from "../catalog/controls";
import type { WorkReadinessState } from "../orders/order-work";
import { ClarityLink } from "../orders/clarity-link";
import { adminBlocker, boosterBlocker } from "../orders/order-clarity";
import type { Blocker, Work } from "./model";
import { ExecutionActions } from "./actions";

/** Everything still in the way, so nobody finds these out one at a time. */
export function BeforeWorkChecklist({
  audience,
  work,
  readiness,
  minimum = 1,
}: {
  audience: "booster" | "admin";
  work: Work;
  readiness: WorkReadinessState;
  /** Boosters already read the only item in their banner. */
  minimum?: number;
}) {
  const { t, locale } = useI18n("fulfillment");
  const blockers = readiness.data?.blockers ?? [];
  if (!["queued", "on_hold"].includes(work.state) || blockers.length < minimum)
    return null;
  // The sign-in form binds to a booster, so it waits until they've said yes.
  const payPending = blockers.some(
    (blocker) => blocker.requirement === "pay_agreement",
  );
  const waitsForPay = (blocker: Blocker) =>
    audience === "admin" &&
    payPending &&
    blocker.requirement === "game_access" &&
    blocker.state !== "form_sent";
  const describe = (blocker: Blocker) =>
    audience === "booster"
      ? boosterBlocker(blocker, work, t, locale)
      : adminBlocker(blocker, work, { id: work.order_id }, t, locale);
  return (
    <section
      className="before-work"
      aria-label={t("readiness.beforeWorkCanStart", {
        defaultValue: "Before work can start",
      })}
    >
      {/* Card #713: a sibling of Order details, so h2 like it (D2 look). */}
      <h2 className="section-heading">
        {t("readiness.beforeWorkCanStart", {
          defaultValue: "Before work can start",
        })}
      </h2>
      <ul>
        {blockers.map((blocker) => {
          const item = describe(blocker);
          return (
            <li key={blocker.requirement}>
              <p>
                <span className="before-work-turn">
                  {waitsForPay(blocker)
                    ? t("fulfillment:copy.next", { defaultValue: "Next" })
                    : turnLabel(item.chip, t)}
                </span>{" "}
                {item.headline} {item.reason}
              </p>
              {waitsForPay(blocker) ? (
                <p className="before-work-later">
                  {t("readiness.sendThisAfterTheBoosterAcceptsPay", {
                    defaultValue: "Send this after the booster accepts pay.",
                  })}
                </p>
              ) : (
                item.action && <ClarityLink action={item.action} />
              )}
            </li>
          );
        })}
      </ul>
      <Action variant="secondary" onClick={readiness.reload}>
        {t("readiness.checkAgain", { defaultValue: "Check again" })}
      </Action>
    </section>
  );
}

export default function AssignmentActions({
  work,
  reload,
  readiness,
}: {
  work: Work;
  reload: () => void;
  readiness: WorkReadinessState;
}) {
  const { t } = useI18n("fulfillment");
  return (
    <>
      {!["queued", "in_progress", "on_hold"].includes(work.state) && (
        <p>
          {t("readiness.progressUpdatesAreClosedForThisJob", {
            defaultValue:
              "Progress updates are closed for this job. Its overview stays available.",
          })}
        </p>
      )}
      <ExecutionActions
        work={work}
        admin={false}
        reload={reload}
        readiness={readiness}
      />
    </>
  );
}
