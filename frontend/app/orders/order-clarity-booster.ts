import type { Blocker } from "../fulfillment/model";
import {
  CHECKING,
  payBlocker,
  primaryBlocker,
  reasonLine,
  row,
  sentences,
  startVerb,
  waitingToStart,
  wasSentBack,
  joinLabels,
  type Clarity,
  type ClarityAction,
  type ClarityReadiness,
} from "./order-clarity-shared";
import type { Work } from "../fulfillment/model";

const reviewPay = (work: Work): ClarityAction | undefined =>
  work.earnings_id
    ? { label: "Review pay", href: `/booster/earnings/${work.earnings_id}` }
    : undefined;
const updateProgress: ClarityAction = {
  label: "Update progress",
  section: "progress",
};
const messageCustomer: ClarityAction = {
  label: "Message customer",
  section: "messages",
};

/** One booster sentence for a blocker. The Start line reuses it word for word. */
export function boosterBlocker(blocker: Blocker, work: Work): Clarity {
  const verb = startVerb(work.state);
  switch (blocker.requirement) {
    case "pay_agreement":
      return blocker.state === "declined"
        ? row(
            "PLAYORA's turn",
            "You declined this pay.",
            "We'll follow up.",
            undefined,
            true,
          )
        : row("Your turn", "Accept your pay first.", "", reviewPay(work), true);
    case "service_hold":
      return row(
        "PLAYORA's turn",
        "We're looking into a problem with this order.",
        "We'll update you here.",
        undefined,
        true,
      );
    case "details":
      return row(
        "Customer's turn",
        `Can't ${verb} yet: waiting for the customer to add their ${joinLabels(blocker.fields ?? [])}.`,
        "We've asked them on their order page.",
        messageCustomer,
        true,
      );
    case "game_access":
      if (blocker.state === "form_sent")
        return row(
          "Customer's turn",
          "Waiting for the customer to share sign-in.",
          "",
          undefined,
          true,
        );
      if (blocker.state === "expired")
        return row(
          "PLAYORA's turn",
          "The game sign-in expired.",
          work.coordination_id
            ? "Support needs to request it again. To remind them, use the shared chat; the customer reads it too."
            : "Support needs to request it again.",
          work.coordination_id
            ? { label: "Open the shared chat", section: "messages" }
            : undefined,
          true,
        );
      return row(
        "PLAYORA's turn",
        "No game sign-in yet.",
        "We'll get it from the customer. Please don't ask in chat.",
        undefined,
        true,
      );
    case "confirmed_session":
      return blocker.state === "proposed"
        ? row(
            "Your turn",
            "Confirm the suggested time.",
            "",
            { label: "Open sessions", section: "sessions" },
            true,
          )
        : row(
            "Customer's turn",
            "No play time suggested yet.",
            "Keep your availability up to date.",
            { label: "Set availability", href: "/booster/calendar" },
            true,
          );
  }
}

const isYours = (blocker: Blocker) =>
  (blocker.requirement === "pay_agreement" && blocker.state !== "declined") ||
  (blocker.requirement === "confirmed_session" && blocker.state === "proposed");

export const boosterPrimaryBlocker = (blockers: readonly Blocker[]) =>
  primaryBlocker(blockers, isYours);

export function boosterClarity(
  work: Work,
  readiness: ClarityReadiness,
): Clarity {
  const state = work.state;
  if (state === "completed" && work.pay_released)
    return row("Finished", "Approved.", "Your pay has been released.");
  if (state === "completed")
    return row("Finished", "Approved.", "Your pay is released separately.", {
      label: "See earnings",
      href: work.earnings_id
        ? `/booster/earnings/${work.earnings_id}`
        : "/booster/earnings",
    });
  if (state === "cancelled")
    return row("Closed", "This job was cancelled.", "No more work is needed.");
  if (state !== "queued" && state !== "in_progress" && state !== "on_hold")
    return row("Closed", "This job is closed.", "No action is needed.");
  if (work.completion_pending)
    return row(
      "PLAYORA's turn",
      "Sent for approval.",
      "We'll tell you if anything else is needed.",
      { label: "See proof", section: "messages" },
    );
  if (state === "in_progress") {
    const pay = payBlocker(readiness);
    if (pay) return boosterBlocker(pay, work);
    if (wasSentBack(work))
      return row(
        "Your turn",
        "More work is needed.",
        work.note,
        updateProgress,
      );
    return row(
      "Your turn",
      // R-092: the record's header shows the percentage once.
      "You're working on this.",
      "Keep the customer updated.",
      updateProgress,
    );
  }
  if (!readiness) return CHECKING;
  const first = boosterPrimaryBlocker(readiness.blockers);
  if (first && waitingToStart(state)) return boosterBlocker(first, work);
  return state === "on_hold"
    ? row(
        "Your turn",
        "On hold.",
        sentences(reasonLine(work.note), "When you're ready, resume."),
        { label: "Resume work", section: "progress" },
      )
    : row("Your turn", "Ready to start.", "Everything you need is in place.", {
        label: "Start work",
        section: "progress",
      });
}
