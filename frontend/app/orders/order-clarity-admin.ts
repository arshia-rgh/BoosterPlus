import { financeViewPath } from "../payments/finance-views";
import type { Blocker, Work } from "../fulfillment/model";
import {
  CHECKING,
  heldBy,
  isBoost,
  joinLabels,
  liveState,
  payBlocker,
  primaryBlocker,
  reasonLine,
  row,
  sentences,
  shortDateTime,
  waitingToStart,
  wasReassigned,
  wasSentBack,
  type Clarity,
  type ClarityAction,
  type ClarityOrder,
  type ClarityReadiness,
  type ClarityWork,
} from "./order-clarity-shared";

const workSection = "fulfillment";
const messageCustomer: ClarityAction = {
  label: "Message customer",
  section: "messages",
  params: { channel: "support" },
};
const seeActivity: ClarityAction = {
  label: "See activity",
  section: "history",
};
const openCase: ClarityAction = { label: "Open case", section: "payment" };
const openDelivery: ClarityAction = {
  label: "Open delivery",
  section: workSection,
};
const messageBooster: ClarityAction = {
  label: "Message booster",
  section: "messages",
  params: { channel: "coordination" },
};

function reviewPay(order: Pick<ClarityOrder, "id">, work: ClarityWork) {
  return {
    label: "Review pay",
    href: work?.earnings_id
      ? `/admin/finance/booster-earnings/${work.earnings_id}`
      : `${financeViewPath("booster-earnings")}?order_id=${order.id}`,
  };
}

/** Sends the shared chat's dialog in, preset. Older orders must open that chat. */
export function signInFormAction(
  work: ClarityWork,
  label: string,
): ClarityAction {
  return work?.coordination_id
    ? {
        label,
        section: "messages",
        params: { channel: "coordination", form: "game_access" },
      }
    : { label, section: workSection };
}

/** One admin sentence for a blocker. The checklist and Start line reuse it. */
export function adminBlocker(
  blocker: Blocker,
  work: Work,
  order: Pick<ClarityOrder, "id">,
): Clarity {
  const alias = work.alias || "The booster";
  switch (blocker.requirement) {
    case "pay_agreement":
      return blocker.state === "declined"
        ? row(
            "Your turn",
            blocker.reason
              ? `Declined: ${blocker.reason.replace(/\.+$/, "")}.`
              : "Declined.",
            "Propose again or reassign.",
            reviewPay(order, work),
            true,
          )
        : row(
            "Booster's turn",
            `${alias} hasn't accepted the pay yet.`,
            "",
            messageBooster,
            true,
          );
    case "service_hold":
      return row(
        "Your turn",
        "An open case is stopping work.",
        "Close it so work can continue.",
        openCase,
        true,
      );
    case "details":
      return row(
        "Customer's turn",
        `Waiting for the customer to add their ${joinLabels(blocker.fields ?? [])}.`,
        "They've been asked on their order page.",
        messageCustomer,
        true,
      );
    case "game_access":
      if (blocker.state === "form_sent")
        return row(
          "Customer's turn",
          "Form sent.",
          "Waiting for the customer.",
          messageCustomer,
          true,
        );
      if (blocker.state === "expired")
        return row(
          "Your turn",
          "The sign-in expired.",
          "",
          signInFormAction(work, "Send sign-in form"),
          true,
        );
      return row(
        "Your turn",
        "The booster needs game sign-in.",
        // An older form is bound to someone else, so it can never count.
        blocker.state === "unbound_form"
          ? "The earlier form doesn't count for this booster, so send a new one."
          : "",
        signInFormAction(work, "Send sign-in form"),
        true,
      );
    case "confirmed_session":
      return blocker.state === "proposed"
        ? row(
            "Booster's turn",
            `Waiting for ${alias} to confirm the suggested time.`,
            "You can also confirm it.",
            {
              label: "Open sessions",
              section: workSection,
              focus: "order-sessions",
            },
            true,
          )
        : row(
            "Customer's turn",
            "No play time suggested yet.",
            "",
            messageCustomer,
            true,
          );
  }
}

const isYours = (blocker: Blocker) =>
  blocker.requirement === "service_hold" ||
  (blocker.requirement === "pay_agreement" && blocker.state === "declined") ||
  (blocker.requirement === "game_access" && blocker.state !== "form_sent");

export const adminPrimaryBlocker = (blockers: readonly Blocker[]) =>
  primaryBlocker(blockers, isYours);

function closedRow(
  order: ClarityOrder,
  state: string,
  work: ClarityWork,
): Clarity | null {
  if (order.kind === "shop" && order.shop_resolution === "failed")
    return row(
      "Closed",
      "Delivery failed.",
      "Check the customer's refund.",
      openCase,
    );
  switch (state) {
    case "completed":
      if (!isBoost(order))
        return row("Finished", "This order is finished.", "", seeActivity);
      return work?.pay_released
        ? row("Finished", "Approved.", "The booster's pay has been released.")
        : row(
            "Finished",
            "Approved.",
            "The booster's pay still needs releasing.",
            reviewPay(order, work),
          );
    case "cancelled":
      return row(
        "Closed",
        `Cancelled by ${order.note_by ?? "PLAYORA"}.`,
        reasonLine(order.note),
        seeActivity,
      );
    case "rejected":
      return row(
        "Closed",
        `Declined by ${order.note_by ?? "PLAYORA"}.`,
        reasonLine(order.note),
      );
    case "expired":
      return row("Closed", "The customer didn't accept in time.");
  }
  return null;
}

function beforePayment(order: ClarityOrder, state: string): Clarity | null {
  switch (state) {
    case "submitted":
      return row(
        "Your turn",
        "New request to price.",
        "The customer is waiting.",
        { label: "Prepare quote", section: "quote", edit: true },
      );
    case "needs_information":
      return row(
        "Customer's turn",
        "Waiting for the customer to update their request.",
        "",
        messageCustomer,
      );
    case "quoted":
      return row(
        "Customer's turn",
        "Price sent.",
        order.quote_expires_at
          ? `It expires ${shortDateTime(order.quote_expires_at)}.`
          : "",
        messageCustomer,
      );
    case "awaiting_payment":
      return row(
        "Customer's turn",
        // R-092: staff words; nothing is asked of staff yet.
        "Nothing to do until the customer pays.",
        "",
        { label: "Check payment", section: "payment" },
      );
  }
  return null;
}

function deliveryRow(order: ClarityOrder, state: string): Clarity {
  if (state === "on_hold")
    return row(
      "Paused",
      `On hold by ${order.note_by ?? "PLAYORA"}.`,
      reasonLine(order.note),
      openDelivery,
    );
  return order.kind === "shop"
    ? row("Your turn", "Deliver this item.", "", openDelivery)
    : row("Your turn", "Transfer this account to the buyer.", "", openDelivery);
}

/** A new booster's sign-in leads, once they've accepted and unless it's sent. */
function boosterChanged(work: Work, readiness: NonNullable<ClarityReadiness>) {
  const access = readiness.blockers.find(
    (blocker) => blocker.requirement === "game_access",
  );
  return (
    wasReassigned(work) &&
    work.mode === "account" &&
    !payBlocker(readiness) &&
    !!access &&
    access.state !== "form_sent"
  );
}

export function adminClarity(
  order: ClarityOrder,
  work: ClarityWork,
  readiness: ClarityReadiness,
): Clarity {
  const state = liveState(order, work);
  const closed = closedRow(order, state, work);
  if (closed) return closed;
  const early = beforePayment(order, state);
  if (early) return early;
  if (!isBoost(order)) return deliveryRow(order, state);
  if (!work)
    return row(
      "Your turn",
      "Paid. Choose a booster.",
      "Nobody is working on this yet.",
      { label: "Choose booster", section: workSection, edit: true },
    );
  const alias = work.alias || "The booster";
  if (work.completion_pending)
    return row(
      "Your turn",
      "Check the finished work, then approve or send it back.",
      "",
      { label: "Review work", section: workSection, edit: true },
    );
  if (state === "in_progress") {
    const pay = payBlocker(readiness);
    if (pay) return adminBlocker(pay, work, order);
    if (wasSentBack(work))
      return row(
        "Booster's turn",
        `Sent back to ${alias}.`,
        work.note,
        messageBooster,
      );
    return row(
      "Booster's turn",
      `${alias} is working: ${String(work.progress)}%.`,
      "Nothing needed now.",
      seeActivity,
    );
  }
  if (!readiness) return CHECKING;
  if (boosterChanged(work, readiness))
    return row(
      "Your turn",
      "Booster changed.",
      "New sign-in is needed from the customer.",
      signInFormAction(work, "Send sign-in form"),
      true,
    );
  const first = adminPrimaryBlocker(readiness.blockers);
  if (first && waitingToStart(state)) return adminBlocker(first, work, order);
  return state === "on_hold"
    ? row(
        "Paused",
        `On hold by ${heldBy(work)}.`,
        sentences(reasonLine(work.note)),
        { label: "Resume work", section: workSection, edit: true },
      )
    : row(
        "Booster's turn",
        "Ready.",
        `Waiting for ${alias} to start.`,
        messageBooster,
      );
}
