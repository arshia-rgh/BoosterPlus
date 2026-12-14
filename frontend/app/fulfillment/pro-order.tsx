import { Fragment } from "react";
import { useI18n } from "../i18n/provider";
import { Card, DotStatus, GameTag } from "../ui/primitives/surfaces";
import { Note } from "../ui/note";
import { Icon } from "../ui/icon";
import { ClarityLink } from "../orders/clarity-link";
import { useLocation } from "../portal-router";
import { boosterBlocker } from "../orders/order-clarity";
import type { Clarity } from "../orders/order-clarity-shared";
import type { WorkReadinessState } from "../orders/order-work";
import { goalLine } from "./order-details-card";
import { workStatus } from "./work-presentation";
import { WorkLink } from "./booster-home";
import type { Blocker, Work } from "./model";
import "./pro-work.css";

/**
 * The Pro assigned-order page (canvas board ProOrder, card #567): the
 * status note over the tabs, the Overview cards and the Progress step track.
 */

/** The order's status as one note; a held or blocked order is a warning. */
export function WorkStatusNote({
  work,
  clarity,
}: {
  work: Work;
  clarity: Clarity;
}) {
  const { t } = useI18n("fulfillment");
  const warning = clarity.blocked || work.state === "on_hold";
  // A link to the tab already open repeats that tab's own button (#567 review).
  const open =
    new URLSearchParams(useLocation().search).get("section") || "overview";
  const action =
    clarity.action &&
    !clarity.action.href &&
    !clarity.action.params &&
    (clarity.action.section ?? "overview") === open
      ? undefined
      : clarity.action;
  return (
    <Note
      tone={warning ? "warning" : "info"}
      title={workStatus(work, t)}
      action={
        action &&
        (warning || work.state !== "in_progress") && (
          <ClarityLink
            className="button secondary work-button-sm"
            action={action}
          />
        )
      }
    >
      {[clarity.headline, clarity.reason].filter(Boolean).join(" ")}
    </Note>
  );
}

/** What was ordered, as the board's two-column list of facts. */
export function WorkFacts({ work }: { work: Work }) {
  const { t, locale } = useI18n("fulfillment");
  const answered = work.shared.filter((field) => field.display);
  const group = (name: string) =>
    answered.filter((field) => field.group === name);
  const goal = group("goal");
  const notes = group("notes");
  const facts = (name: string) =>
    group(name).map((field) => (
      <div key={field.key}>
        {/* <bdi>: the text keeps its own direction, the cell the page's. */}
        <dt>
          <bdi>{field.label}</bdi>
        </dt>
        <dd>
          <bdi>{field.display}</bdi>
        </dd>
      </div>
    ));
  return (
    <Card>
      <div className="work-card-head">
        <h2>
          {t("orderDetailsCard.orderDetails", {
            defaultValue: "Order details",
          })}
        </h2>
      </div>
      <dl className="work-facts">
        {!!goal.length && (
          <div>
            <dt>
              {t("orderDetailsCard.theGoal", { defaultValue: "The goal" })}
            </dt>
            <dd>{goalLine(goal, locale)}</dd>
          </div>
        )}
        {facts("player")}
        <div>
          <dt>{t("proOrder.game", { defaultValue: "Game" })}</dt>
          <dd>
            <GameTag game={work.game_slug ?? ""}>{work.game}</GameTag>
          </dd>
        </div>
        {facts("options")}
        {!!notes.length && (
          <div className="work-fact-wide">
            <dt>
              {t("orderDetailsCard.customerSNotes", {
                defaultValue: "Customer's notes",
              })}
            </dt>
            {notes.map((field) => (
              <dd className="preserve-lines" key={field.key}>
                <bdi>{field.display}</bdi>
              </dd>
            ))}
          </div>
        )}
      </dl>
    </Card>
  );
}

type Requirement = Blocker["requirement"];

/**
 * Before work can start: every requirement this work is checked against,
 * met (jade dot) or still open (amber dot, with its way forward). Only
 * queued and held work is checked.
 */
export function StartChecklist({
  work,
  readiness,
}: {
  work: Work;
  readiness: WorkReadinessState;
}) {
  const { t, locale } = useI18n("fulfillment");
  if (!["queued", "on_hold"].includes(work.state)) return null;
  const blockers = readiness.data?.blockers ?? [];
  const open = new Map(
    blockers.map((blocker) => [blocker.requirement, blocker]),
  );
  // The order the backend checks them in (blocked.go startChecks).
  // Older work has no pay agreement to accept, so no pay row (#567 review).
  const legacy =
    work.legacy_pay && !work.earnings_id && !open.has("pay_agreement");
  const checked: Requirement[] = [
    ...(legacy ? [] : (["pay_agreement"] as const)),
    ...(open.has("service_hold") ? (["service_hold"] as const) : []),
    "details",
    work.mode === "account" ? "game_access" : "confirmed_session",
  ];
  const labels: Record<Requirement, string> = {
    pay_agreement: t("proOrder.payAccepted", { defaultValue: "Pay accepted" }),
    service_hold: t("proOrder.supportCaseClosed", {
      defaultValue: "Support case closed",
    }),
    details: t("proOrder.playerInformationSaved", {
      defaultValue: "Player information saved",
    }),
    game_access: t("proOrder.gameAccessReceived", {
      defaultValue: "Game access received",
    }),
    confirmed_session: t("proOrder.sessionConfirmed", {
      defaultValue: "Session confirmed",
    }),
  };
  return (
    <Card>
      <div className="work-card-head">
        <h2>
          {t("readiness.beforeWorkCanStart", {
            defaultValue: "Before work can start",
          })}
        </h2>
      </div>
      {readiness.data ? (
        <ul className="work-checklist">
          {checked.map((requirement) => {
            const blocker = open.get(requirement);
            const clarity = blocker
              ? boosterBlocker(blocker, work, t, locale)
              : undefined;
            return (
              <li key={requirement}>
                <DotStatus tone={blocker ? "warn" : "ok"}>
                  {/* eslint-disable-next-line security/detect-object-injection -- requirement is the closed Requirement union. */}
                  {labels[requirement]}
                </DotStatus>
                {/* What is missing (fields, why pay was declined). */}
                {clarity?.headline && (
                  <p className="work-muted work-small">{clarity.headline}</p>
                )}
                {clarity?.action && (
                  <ClarityLink
                    className="ui-link work-small"
                    action={clarity.action}
                  />
                )}
              </li>
            );
          })}
        </ul>
      ) : readiness.error ? (
        <p className="work-muted work-small">
          {work.state === "on_hold"
            ? t("fulfillment:actions.resumeCheckFailed", {
                defaultValue: "We couldn't check whether this can resume.",
              })
            : t("fulfillment:actions.startCheckFailed", {
                defaultValue: "We couldn't check whether this can start.",
              })}
        </p>
      ) : (
        <p className="work-muted work-small" role="status">
          {t("actions.checkingWhatSNeeded", {
            defaultValue: "Checking what's needed…",
          })}
        </p>
      )}
      {work.mode === "together" && (
        <p className="work-muted work-small">
          {t("fulfillment:bookings.workRequirements", {
            defaultValue:
              "Work can begin after the required player information is saved and a current session is confirmed.",
          })}
        </p>
      )}
      <div>
        <button
          type="button"
          className="btn"
          data-variant="secondary"
          data-size="sm"
          onClick={readiness.reload}
        >
          {t("readiness.checkAgain", { defaultValue: "Check again" })}
        </button>
      </div>
    </Card>
  );
}

/** The booster's pay for this work: the amount, its state and where to act. */
export function PayAgreementCard({ work }: { work: Work }) {
  const { t, formatMoney } = useI18n("fulfillment");
  if (!work.earnings_id)
    return work.legacy_pay ? (
      <Card>
        <div className="work-card-head">
          <h2>
            {t("boosterWorkspace.yourPayAgreement", {
              defaultValue: "Your pay agreement",
            })}
          </h2>
        </div>
        <p className="work-muted work-small">
          {t("boosterWorkspace.thisOlderWorkHasNoNewPay", {
            defaultValue:
              "This older work has no new pay agreement. No earnings amount has been inferred.",
          })}
        </p>
      </Card>
    ) : null;
  const state = work.pay_agreement_state;
  return (
    <Card>
      <div className="work-card-head">
        <h2>
          {t("boosterWorkspace.yourPayAgreement", {
            defaultValue: "Your pay agreement",
          })}
        </h2>
      </div>
      <div className="work-figure">
        {work.pay_net_minor !== undefined ? (
          <span className="money">{formatMoney(work.pay_net_minor)}</span>
        ) : (
          <span className="work-subtle work-small">
            {t("fulfillment:copy.netAmountUnavailable", {
              defaultValue: "Net amount unavailable",
            })}
          </span>
        )}
        <span className="work-muted work-small">
          {state === "accepted"
            ? t("proOrder.agreedNetShare", {
                defaultValue: "agreed net, for this assignment share",
              })
            : state === "declined"
              ? t("proOrder.declinedNetShare", {
                  defaultValue: "declined, for this assignment share",
                })
              : t("proOrder.proposedNetShare", {
                  defaultValue: "proposed net, for this assignment share",
                })}
        </span>
      </div>
      <p className="work-muted work-small">
        {t(
          "boosterWorkspace.completionApprovalDoesNotReleaseFundsAutomatically",
          {
            defaultValue:
              "Completion approval does not release funds automatically.",
          },
        )}
      </p>
      <WorkLink to={`/booster/earnings/${work.earnings_id}`}>
        {state === "accepted"
          ? t("fulfillment:copy.viewAcceptedTermsAndEarnings", {
              defaultValue: "View accepted terms and earnings",
            })
          : state === "declined"
            ? t("fulfillment:copy.seeTheOfferYouDeclined", {
                defaultValue: "See the offer you declined",
              })
            : t("fulfillment:copy.reviewAndRespondToPayAgreement", {
                defaultValue: "Review and respond to pay agreement",
              })}
      </WorkLink>
    </Card>
  );
}

/** The four steps of a job; finished steps carry a check. */
export function WorkSteps({ work }: { work: Work }) {
  const { t } = useI18n("fulfillment");
  if (work.state === "cancelled") return null;
  const current =
    work.state === "completed"
      ? 4
      : work.completion_pending
        ? 2
        : work.state === "queued"
          ? 0
          : 1;
  const steps = [
    t("proOrder.stepWaiting", { defaultValue: "Waiting to start" }),
    t("fulfillment:queueState.in_progress", { defaultValue: "In progress" }),
    t("proOrder.stepAwaitingApproval", { defaultValue: "Awaiting approval" }),
    t("fulfillment:queueState.completed", { defaultValue: "Completed" }),
  ];
  return (
    <ol
      className="work-steps"
      aria-label={t("proOrder.steps", { defaultValue: "Steps" })}
    >
      {steps.map((label, index) => (
        <Fragment key={label}>
          {index > 0 && <li aria-hidden="true" className="work-step-sep" />}
          <li
            className="work-step"
            data-state={
              index < current ? "done" : index === current ? "on" : undefined
            }
            aria-current={index === current ? "step" : undefined}
          >
            <span className="work-step-dot" aria-hidden="true">
              {index < current ? <Icon name="check" size="sm" /> : index + 1}
            </span>
            <span>{label}</span>
          </li>
        </Fragment>
      ))}
    </ol>
  );
}
