import type { NextStep } from "../fulfillment/model";
import {
  isBoost,
  joinLabels,
  liveState,
  reasonLine,
  row,
  sentences,
  shortDateTime,
  wasReassigned,
  wasSentBack,
  type Clarity,
  type ClarityAction,
  type ClarityOrder,
  type ClarityWork,
} from "./order-clarity-shared";

const openMessages: ClarityAction = {
  label: "Open messages",
  section: "messages",
  params: { channel: "support" },
};
const openHelp: ClarityAction = { label: "Open Help", section: "help" };

function sharedChat(work: ClarityWork): Record<string, string> {
  return { channel: work?.coordination_id ? "coordination" : "support" };
}

function newRequest(order: ClarityOrder): ClarityAction {
  return {
    label: "Start a new request",
    href: order.slug ? `/games/${order.slug}` : "/games",
  };
}

function reviewAction(order: ClarityOrder): ClarityAction {
  return {
    label: "Leave a review",
    section: isBoost(order) ? "progress" : "delivery",
  };
}

function closedRow(order: ClarityOrder, state: string): Clarity | null {
  if (order.kind === "shop" && order.shop_resolution === "failed")
    return row(
      "Closed",
      "We couldn't deliver this item.",
      "The reason and your refund are below.",
      {
        label: "See details",
        section: "overview",
        focus: "order-shop-outcome",
      },
    );
  switch (state) {
    case "completed":
      // J7: never ask for a review that already exists.
      return order.reviewed
        ? row(
            "Finished",
            "Your order is finished.",
            "See the proof and your review.",
          )
        : row(
            "Finished",
            "Your order is finished.",
            "See the proof and leave a review.",
            reviewAction(order),
          );
    case "cancelled":
      return row(
        "Closed",
        "This order was cancelled.",
        sentences(reasonLine(order.note), "Refund updates are under Help."),
        openHelp,
      );
    case "rejected":
      return row(
        "Closed",
        "We can't take this request.",
        reasonLine(order.note),
        newRequest(order),
      );
    case "expired":
      return row("Closed", "This price expired.", "", newRequest(order));
  }
  return null;
}

function beforePayment(order: ClarityOrder, state: string): Clarity | null {
  switch (state) {
    case "submitted":
      return row(
        "PLAYORA's turn",
        "We're reviewing your request.",
        "We'll send a price or ask a question.",
        openMessages,
      );
    case "needs_information":
      return row("Your turn", "We need more from you.", order.note ?? "", {
        label: "Update your request",
        section: "overview",
        focus: "order-request",
      });
    case "quoted":
      return row(
        "Your turn",
        "Your price is ready.",
        order.quote_expires_at
          ? `Accept it before ${shortDateTime(order.quote_expires_at)}.`
          : "",
        { label: "Review price", section: "overview", focus: "order-quote" },
      );
    case "awaiting_payment":
      return row(
        "Your turn",
        "Pay to start your order.",
        "Work begins after payment.",
        { label: "Pay now", section: "payment" },
      );
  }
  return null;
}

function deliveryRow(order: ClarityOrder, state: string): Clarity {
  if (state === "on_hold") return pausedRow(order.note);
  if (order.kind === "account" && state === "in_progress")
    return row(
      "In progress",
      "Account delivery is in progress.",
      "See Delivery for access updates and your next step.",
      { label: "See delivery", section: "delivery" },
    );
  return order.kind === "shop"
    ? row("PLAYORA's turn", "We're delivering your item.", "", {
        label: "See delivery",
        section: "delivery",
      })
    : row(
        "PLAYORA's turn",
        "We're transferring your account.",
        "Follow your handover and confirm receipt in Delivery.",
        { label: "See delivery", section: "delivery" },
      );
}

/** An open help request leads, matching the Help tab's turn and line. */
function caseRow(state: string): Clarity {
  switch (state) {
    case "decided":
      return row(
        "Your turn",
        "Read our decision on your help request.",
        "",
        { label: "See decision", section: "help" },
        true,
      );
    case "awaiting_customer":
      return row(
        "Your turn",
        "We need a reply about your help request.",
        "",
        { label: "Reply", section: "help" },
        true,
      );
    default:
      return row(
        "PLAYORA's turn",
        "Work is paused while we look into your help request.",
        "",
        openHelp,
        true,
      );
  }
}

function pausedRow(note: string | undefined): Clarity {
  const reason = sentences(
    reasonLine(note),
    "If this asks you for something, reply in Messages.",
  );
  return row("Paused", "Your order is paused.", reason, {
    label: "Message us",
    section: "messages",
    params: { channel: "support" },
  });
}

/** Customer tasks from the server's next step. Pay never appears here. */
function nextStepRow(
  next: NextStep | undefined,
  state: string,
  work: NonNullable<ClarityWork>,
): Clarity | null {
  const chat = sharedChat(work);
  const form = (label: string): ClarityAction => ({
    label,
    section: "messages",
    params: chat,
  });
  if (next?.case_open) return caseRow("open");
  switch (next?.code) {
    case "add_details":
      return row(
        "Your turn",
        `Add your ${joinLabels(next.fields ?? [])}.`,
        `Your booster can't ${state === "on_hold" ? "continue" : "start"} without them.`,
        { label: "Add details", section: "progress", focus: "order-game-id" },
        true,
      );
    case "complete_access_form":
      return wasReassigned(work) && work.mode === "account"
        ? row(
            "Your turn",
            "Your booster changed.",
            "Change your game password now, then share the new sign-in using the private form.",
            form("Share sign-in"),
            true,
          )
        : row(
            "Your turn",
            "Share your game sign-in using the private form.",
            "Never send it as a normal message.",
            form("Open form"),
            true,
          );
    case "await_access_form":
      // Nothing to press until the form exists.
      return wasReassigned(work) && work.mode === "account"
        ? row(
            "Your turn",
            "Your booster changed.",
            "Change your game password now. We'll send a private form for the new sign-in; don't send it in chat.",
            undefined,
            true,
          )
        : row(
            "PLAYORA's turn",
            "We'll ask for your game sign-in soon.",
            "",
            undefined,
            true,
          );
    case "propose_session":
      return row(
        "Your turn",
        "Suggest a time to play.",
        "Work starts once a time is confirmed.",
        {
          label: "Suggest a time",
          section: "progress",
          focus: "order-sessions",
        },
        true,
      );
    case "session_proposed":
      return row(
        "Booster's turn",
        `${work.alias || "Your booster"} is confirming your suggested time.`,
        "",
        undefined,
        true,
      );
  }
  return null;
}

export function customerClarity(
  order: ClarityOrder,
  work: ClarityWork,
): Clarity {
  const state = liveState(order, work);
  const closed = closedRow(order, state);
  if (closed) return closed;
  const early = beforePayment(order, state);
  if (early) return early;
  if (order.case_check === "pending")
    return row("PLAYORA's turn", "Checking help request status…");
  if (order.case_check === "failed")
    return row(
      "PLAYORA's turn",
      "Help request status couldn't load.",
      "Refresh the page to check again.",
      openHelp,
    );
  // With or without a booster: the case, not the work, decides the turn.
  if (order.case_state && order.case_state !== "closed")
    return caseRow(order.case_state);
  if (!isBoost(order)) return deliveryRow(order, state);
  if (!work) {
    // J1: a failed read says so; it never claims there is no booster.
    if (order.work_unavailable)
      return row(
        "PLAYORA's turn",
        "Progress can't load right now.",
        "Refresh the page, or try again in a moment.",
      );
    if (state === "on_hold") return pausedRow(order.note);
    const fields = order.detail_fields ?? [];
    return row(
      "PLAYORA's turn",
      "Paid. We're choosing your booster.",
      fields.length
        ? `Once a booster is assigned, we'll ask for your ${joinLabels(fields)}.`
        : "",
      openMessages,
    );
  }
  const chat = sharedChat(work);
  const alias = work.alias || "Your booster";
  if (work.completion_pending)
    return row(
      "PLAYORA's turn",
      `${alias} says it's finished.`,
      "We're checking the work.",
      { label: "See proof", section: "messages", params: chat },
    );
  const task = nextStepRow(work.next, state, work);
  if (task) return task;
  if (state === "in_progress") {
    if (wasSentBack(work))
      return row(
        "Booster's turn",
        `We asked ${alias} to finish more work.`,
        work.note,
        { ...openMessages, params: chat },
      );
    return row(
      "Booster's turn",
      `${alias} is working on your order: ${String(work.progress)}%.`,
      "Updates appear here.",
      { ...openMessages, params: chat },
    );
  }
  if (state === "on_hold") return pausedRow(work.note);
  // Ready and pay-pending read the same: two rows would reveal pay by inference.
  return row(
    "PLAYORA's turn",
    "We're getting your booster ready.",
    "Nothing needed from you.",
    { label: "Message booster", section: "messages", params: chat },
  );
}
