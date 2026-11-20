import type { LastChange } from "../fulfillment/model";
import type { Role } from "./order-clarity";
import type { OrderEvent } from "./model";
import { createTranslator, type Translator } from "../i18n/runtime";
import { eventNote } from "../i18n/event-note";
import type { Locale } from "../i18n/locale";

/** Every order event reads as a sentence. Raw action names never render. */
const sentences = new Map<string, string>([
  ["created", "Order placed"],
  ["revised", "Request updated"],
  ["quote_issued", "Price sent"],
  ["accept", "Price accepted"],
  ["decline", "Price declined"],
  ["clarify", "More information requested"],
  ["reject", "Request declined"],
  ["cancel", "Order cancelled"],
  ["assigned", "Booster assigned"],
  ["reassigned", "Booster changed"],
  ["start", "Work started"],
  ["resume", "Work resumed"],
  ["hold", "Put on hold"],
  ["progress", "Progress updated"],
  ["submit_completion", "Sent for approval"],
  ["approve_completion", "Work approved"],
  ["return_completion", "Sent back for more work"],
  ["estimate", "Delivery estimate updated"],
  ["delivery_forecast", "Delivery estimate updated"],
  ["handoff_updated", "Details updated"],
  ["proof_published", "Proof published"],
  ["session_proposed", "Play time suggested"],
  ["session_confirm", "Play time confirmed"],
  ["session_cancel", "Play time cancelled"],
  ["session_attended", "Session attended"],
  ["session_no_show", "Session missed"],
  ["review_hold", "Paused for review"],
  ["review_finished", "Review finished"],
  ["payment_verified", "Payment verified"],
  ["payment_reversed", "Payment reversed"],
  ["checkout_expired", "Checkout expired"],
  ["supplier_checkout_expired", "Checkout expired"],
  ["supplier_routing_checkout_expired", "Checkout expired"],
  ["account_reservation_expired", "Reservation expired"],
  ["shop_reservation_expired", "Reservation expired"],
  ["account_reserved", "Account reserved"],
  ["shop_reserved", "Item reserved"],
  ["case_opened", "Help request opened"],
  ["case_updated", "Help request updated"],
  ["case_resolved", "Help request closed"],
  ["refund_updated", "Refund updated"],
  ["refund_confirmed", "Refund confirmed"],
  ["outgoing_exception", "Refund needs review"],
  ["shop_delivery_processing", "Delivery processing"],
  ["shop_delivery_fail_refunded", "Delivery failed and refunded"],
  ["supplier_staff_fail_refunded", "Delivery failed and refunded"],
  ["supplier_delivery_started", "Delivery started"],
  ["supplier_delivery_delayed", "Delivery processing"],
  ["supplier_delivery_review", "Delivery processing"],
]);

/** A booster learns that work is affected, never that a case or refund is why. */
const boosterReviewActions = [
  "review_hold",
  "payment_reversed",
  "case_opened",
  "case_updated",
];

export function activitySentence(
  action: string,
  viewer?: Role,
  t: Translator = createTranslator(),
) {
  if (viewer === "booster") {
    if (boosterReviewActions.includes(action))
      return t("orders:activity.actions.review_hold", {
        defaultValue: "Paused for review",
      });
    if (action === "case_resolved")
      return t("orders:activity.actions.review_finished", {
        defaultValue: "Review finished",
      });
  }
  const fallback = sentences.get(action);
  return fallback
    ? t(`orders:activity.actions.${action}`, { defaultValue: fallback })
    : t("orders:activity.updated", { defaultValue: "Order updated" });
}

/** One update, from a work view or from an order event. */
export interface OrderUpdate {
  action: string;
  from?: string | undefined;
  to?: string | undefined;
  note: string;
  byKind: LastChange["by_kind"];
  byLabel: string;
  at: string;
}

/** Fixed system sentences only. People's own notes are never rewritten. */
const systemNote = (message: string) =>
  message.replace(/ready for fulfillment/i, "ready to start");

type EventLanguage = { t: Translator; locale: Locale };
function orderNote(action: string, note: string, language?: EventLanguage) {
  return language
    ? eventNote("order", action, note, language.t, language.locale)
    : note;
}

const fromEvent = (
  event: OrderEvent,
  language?: EventLanguage,
): OrderUpdate => ({
  action: event.action,
  from: event.from_state,
  to: event.to_state,
  // "Order placed" already says what the fixed "Order created." message would.
  note:
    event.action === "created"
      ? ""
      : orderNote(
          event.action,
          event.actor_kind === "system"
            ? systemNote(event.message)
            : event.message,
          language,
        ),
  byKind: event.actor_kind,
  byLabel: event.actor_label,
  at: event.created_at,
});

export const fromLastChange = (
  change: LastChange,
  language?: EventLanguage,
): OrderUpdate => ({
  action: change.action,
  from: change.from_state,
  to: change.to_state,
  note: orderNote(change.action, change.note, language),
  byKind: change.by_kind,
  byLabel: change.by_label,
  at: change.at,
});

export const eventUpdate = fromEvent;

/** The newest update either source knows about. */
export function latestUpdate(
  change: LastChange | undefined,
  events: readonly OrderEvent[],
  language?: EventLanguage,
): OrderUpdate | null {
  const last = events.at(-1);
  if (!change) return last ? fromEvent(last, language) : null;
  if (!last) return fromLastChange(change, language);
  return Date.parse(last.created_at) > Date.parse(change.at)
    ? fromEvent(last, language)
    : fromLastChange(change, language);
}

const explaining = new Map<string, string>([
  ["needs_information", "clarify"],
  ["rejected", "reject"],
  ["cancelled", "cancel"],
]);

/** The server supplies these generic labels when no personal alias is shown. */
function explanationActor(event: OrderEvent, language?: EventLanguage) {
  const label = event.actor_label;
  if (!language || language.locale === "en") return label;
  if (event.actor_kind === "customer" && label === "Customer")
    return language.t("orders:activity.customer", { defaultValue: label });
  if (event.actor_kind === "support" && label === "PLAYORA support")
    return language.t("orders:activity.playoraSupport", {
      defaultValue: label,
    });
  if (event.actor_kind === "booster" && label === "Assigned booster")
    return language.t("orders:activity.assignedBooster", {
      defaultValue: label,
    });
  return label;
}

/** The explanation behind the current state, and who gave it. */
export function explanation(
  state: string,
  events: readonly OrderEvent[],
  language?: EventLanguage,
) {
  const reversed = [...events].reverse();
  const action = explaining.get(state);
  const event =
    reversed.find((entry) => entry.action === action && entry.message) ??
    reversed.find((entry) => entry.message && entry.action !== "created");
  return event
    ? {
        message: orderNote(event.action, event.message, language),
        by: explanationActor(event, language),
      }
    : null;
}

/** "Alex (booster)", "PLAYORA support", or "You" when it was the viewer. */
export function whoLabel(
  viewer: Role,
  kind: LastChange["by_kind"],
  label: string,
  t: Translator = createTranslator(),
) {
  if (kind === "customer")
    return viewer === "customer"
      ? t("orders:activity.you", { defaultValue: "You" })
      : t("orders:activity.customer", { defaultValue: "Customer" });
  if (kind === "booster") {
    if (viewer === "booster")
      return t("orders:activity.you", { defaultValue: "You" });
    return label === "Assigned booster"
      ? t("orders:activity.assignedBooster", {
          defaultValue: "Assigned booster",
        })
      : t("orders:activity.namedBooster", {
          defaultValue: "{{name}} (booster)",
          name: label,
        });
  }
  if (kind === "system") return "PLAYORA";
  return viewer === "admin" && label !== "PLAYORA support"
    ? t("orders:activity.namedSupport", {
        defaultValue: "{{name}} (support)",
        name: label,
      })
    : t("orders:activity.playoraSupport", { defaultValue: "PLAYORA support" });
}

/** "3 min ago". The clock is a parameter so the wording can be tested. */
export function relativeTime(
  at: string,
  now = Date.now(),
  locale: Locale = "en",
) {
  const seconds = Math.max(0, Math.round((now - Date.parse(at)) / 1000));
  if (locale !== "en") {
    const unit =
      seconds < 60
        ? "second"
        : seconds < 3600
          ? "minute"
          : seconds < 86400
            ? "hour"
            : "day";
    const quantity =
      unit === "second"
        ? 0
        : Math.round(
            seconds / (unit === "minute" ? 60 : unit === "hour" ? 3600 : 86400),
          );
    return new Intl.RelativeTimeFormat(locale, {
      numeric: "auto",
      style: "short",
    }).format(-quantity, unit);
  }
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${String(minutes)} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${String(hours)} h ago`;
  const days = Math.round(hours / 24);
  return `${String(days)} ${days === 1 ? "day" : "days"} ago`;
}
