import type { Locale } from "./locale";
import type { Translator } from "./runtime";
import { createFormatters } from "./format";
import english from "./locales/en/eventNotes.json";

type EventGroup = "order" | "booking" | "pay";
type Entry = { actions: readonly string[]; key: string };

/** The event action and exact persisted sentence must both identify a known server message. */
const fixed = new Map<EventGroup, Map<string, Entry>>();
function register<G extends EventGroup>(
  group: G,
  key: keyof (typeof english)[G] & string,
  actions: string[],
) {
  // eslint-disable-next-line security/detect-object-injection -- Both indexes are typed catalog keys supplied only by the literal registrations below.
  const text = english[group][key] as string;
  let entries = fixed.get(group);
  if (!entries) {
    entries = new Map();
    fixed.set(group, entries);
  }
  entries.set(text, { actions, key: group + "." + key });
}
register("order", "accountExpired", ["account_reservation_expired"]);
register("order", "accountReserved", ["account_reserved"]);
register("order", "supplierReserved", ["shop_reserved"]);
register("order", "priceConfirmed", ["shop_reserved"]);
register("order", "shopReserved", ["shop_reserved"]);
register("order", "processing", [
  "shop_delivery_processing",
  "shop_delivery_claim",
  "shop_delivery_take_over",
  "shop_delivery_hold",
  "shop_delivery_resume",
  "shop_delivery_submit",
  "shop_delivery_return",
  "supplier_staff_claim_manual",
]);
register("order", "complete", ["approve_completion"]);
register("order", "delayReview", ["supplier_delivery_review"]);
register("order", "started", ["supplier_delivery_started"]);
register("order", "paidProcessing", [
  "supplier_delivery_delayed",
  "supplier_delivery_review",
]);
register("order", "caseOpened", ["case_opened"]);
register("order", "caseUpdated", ["case_updated"]);
register("order", "caseResolved", ["case_resolved"]);
register("order", "checkoutExpired", ["checkout_expired"]);
register("order", "paymentQueued", ["payment_verified"]);
register("order", "paymentHeld", ["payment_verified"]);
register("order", "walletPaid", ["payment_verified"]);
register("order", "walletPaidHeld", ["payment_verified"]);
register("order", "paymentReversed", ["payment_reversed"]);
register("order", "refundUpdated", ["refund_updated", "refund_confirmed"]);
register("order", "supplierExpired", [
  "supplier_checkout_expired",
  "supplier_routing_checkout_expired",
]);
register("order", "shopExpired", ["shop_reservation_expired"]);
register("order", "outgoingRetry", ["outgoing_exception"]);
register("order", "outgoingChanged", ["outgoing_exception"]);
register("order", "revised", ["revised"]);
register("order", "proofPublished", ["proof_published"]);
register("order", "reviewHold", ["review_hold"]);
register("order", "reviewFinished", ["review_finished"]);
register("order", "accept", ["accept"]);
register("order", "decline", ["decline"]);
register("order", "cancel", ["cancel"]);
register("order", "clarify", ["clarify"]);
register("order", "reject", ["reject"]);
register("pay", "reassigned", ["reassigned"]);
register("pay", "proposed", ["proposed"]);
register("pay", "workApproved", ["work_approved"]);
register("pay", "revised", ["proposed"]);
register("pay", "settlementReviewed", ["settlement_reviewed"]);
register("pay", "shareVerified", ["work_approved"]);
register("pay", "cancelled", ["cancelled"]);
register("pay", "accepted", ["accepted"]);
register("pay", "declined", ["declined"]);
register("pay", "released", ["released"]);
register("pay", "zeroClosed", ["released"]);
register("booking", "replaced", ["cancelled"]);
register("booking", "reassigned", ["cancelled"]);
register("booking", "orderComplete", ["cancelled"]);

export function eventNote(
  group: EventGroup,
  action: string,
  note: string,
  t: Translator,
  locale: Locale,
) {
  if (locale === "en" || !note) return note;
  const known = fixed.get(group)?.get(note);
  if (known?.actions.includes(action))
    return t("eventNotes:" + known.key, { defaultValue: note });
  if (group === "pay" && action === "final_set") {
    const match =
      /^Staff set your final pay for this order to USD (\d{1,19})\.(\d{2}), from USD (\d{1,19})\.(\d{2})\. Reason: ([\s\S]+)$/.exec(
        note,
      );
    if (match) {
      const [
        ,
        whole = "",
        fraction = "",
        oldWhole = "",
        oldFraction = "",
        reason = "",
      ] = match;
      const { formatMoney } = createFormatters(locale);
      return t("eventNotes:dynamic.finalPay", {
        defaultValue: english.dynamic.finalPay,
        amount: formatMoney(whole + fraction, "USD"),
        previous: formatMoney(oldWhole + oldFraction, "USD"),
        reason,
      });
    }
  }
  if (
    group === "order" &&
    action === "handoff_updated" &&
    note.startsWith("Details updated: ") &&
    note.endsWith(".")
  ) {
    return t("eventNotes:dynamic.handoff", {
      defaultValue: english.dynamic.handoff,
      fields: note.slice("Details updated: ".length, -1),
    });
  }
  if (group === "order" && action === "delivery_forecast")
    return forecastNote(note, t, locale);
  return note;
}

function forecastNote(message: string, t: Translator, locale: Locale) {
  // The original note can contain any text or line breaks. The server appends
  // one structured line at the end and serializes every timestamp as RFC3339.
  const split = message.lastIndexOf("\n");
  if (split < 0) return message;
  const tail = message.slice(split + 1);
  const match =
    /^Operational forecast \(([^,()]{1,128}), rule ([^()]{1,128})\): start (\S{1,40}) – (\S{1,40}); finish (\S{1,40}) – (\S{1,40})\. Accepted delivery terms unchanged\.$/.exec(
      tail,
    );
  if (!match) return message;
  const [, zone = "", rule = "", ...times] = match;
  const dates = times.map((value) => new Date(value));
  if (dates.some((date) => !Number.isFinite(date.getTime()))) return message;
  try {
    const formatter = new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "long",
      timeZone: zone,
    });
    const [startEarly, startLate, endEarly, endLate] = dates.map((date) =>
      formatter.format(date),
    );
    return t("eventNotes:dynamic.forecast", {
      defaultValue: english.dynamic.forecast,
      note: message.slice(0, split),
      zone,
      rule,
      startEarly,
      startLate,
      endEarly,
      endLate,
    });
  } catch {
    return message;
  }
}
