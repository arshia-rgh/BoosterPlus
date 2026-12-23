import { formatDate } from "../i18n/date";
import type { Blocker, Readiness, Work } from "../fulfillment/model";
import { createTranslator, type Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { localZone } from "../ui/format";

/** Who is looking. Every sentence on the banner depends on this. */
export type Role = "customer" | "booster" | "admin";
export type TurnChip =
  | "Your turn"
  | "PLAYORA's turn"
  | "Booster's turn"
  | "Customer's turn"
  | "In progress"
  | "Paused"
  | "Finished"
  | "Closed";
const turnKeys = new Map<TurnChip, string>([
  ["Your turn", "yourTurn"],
  ["PLAYORA's turn", "playorasTurn"],
  ["Booster's turn", "boostersTurn"],
  ["Customer's turn", "customersTurn"],
  ["In progress", "inProgress"],
  ["Paused", "paused"],
  ["Finished", "finished"],
  ["Closed", "closed"],
]);
export function turnLabel(chip: TurnChip, t: Translator = createTranslator()) {
  return t(`orders:orderStatusBanner.${turnKeys.get(chip) ?? "closed"}`, {
    defaultValue: chip,
  });
}

/** Where the one button goes. `focus` is an element to bring into view. */
export interface ClarityAction {
  label: string;
  section?: string;
  params?: Record<string, string>;
  href?: string;
  focus?: string;
  /** Leads into a staff decision: not offered on an admin phone (R-088). */
  edit?: boolean;
}

export interface Clarity {
  chip: TurnChip;
  headline: string;
  reason: string;
  action?: ClarityAction | undefined;
  /** Blocked states carry a champagne edge. */
  blocked: boolean;
}

/** The order facts a banner reads. Boosters have no order record, only work. */
export interface ClarityOrder {
  id: string;
  kind: "custom" | "package" | "account" | "shop";
  state: string;
  slug?: string | undefined;
  shop_resolution?: string | undefined;
  paid: boolean;
  /** When a quote expires, for "Accept it before {date}". */
  quote_expires_at?: string | undefined;
  /** The newest customer-visible explanation in the order's activity. */
  note?: string | undefined;
  /** Who wrote that explanation. */
  note_by?: string | undefined;
  /** Labels of the details asked for after a booster is assigned. */
  detail_fields?: string[] | undefined;
  /** State of the customer's open help request, if one is open. */
  case_state?: string | undefined;
  /** A required case read has not confirmed the next action. */
  case_check?: "pending" | "failed" | undefined;
  /**
   * Round 11 (J1): the work read failed (not "no work yet"), so who is
   * working is unknown; the banner must not guess "no booster".
   */
  work_unavailable?: boolean | undefined;
  /** Round 11 (J7): a finished order already has a review (not withdrawn). */
  reviewed?: boolean | undefined;
  /** False when the purchase takes no review: nothing asks for one. */
  reviewable?: boolean | undefined;
}

export type ClarityWork = Work | null | undefined;
export type ClarityReadiness = Readiness | null | undefined;

export function row(
  chip: TurnChip,
  headline: string,
  reason = "",
  action?: ClarityAction,
  blocked = false,
): Clarity {
  return { chip, headline, reason, action, blocked };
}

/** "6 Nov, 14:32", the one date format on order status text (R-006). */
export const shortDateTime = (value: string, locale: Locale = "en") =>
  formatDate(value, { style: "date-time", locale, timeZone: localZone() });

/** "MLBB User ID and Zone ID". */
export function joinLabels(
  labels: readonly string[],
  t: Translator = createTranslator(),
  locale: Locale = "en",
) {
  if (labels.length < 2)
    return (
      labels[0] ?? t("orders:clarity.details", { defaultValue: "details" })
    );
  if (locale !== "en")
    return new Intl.ListFormat(locale, {
      style: "long",
      type: "conjunction",
    }).format(labels);
  return `${labels.slice(0, -1).join(", ")} and ${labels.at(-1) ?? ""}`;
}

/** Labels never start a sentence, but aliases and fallbacks can be empty. */
export const reasonLine = (
  note: string | undefined,
  t: Translator = createTranslator(),
) =>
  note?.trim()
    ? t("orders:clarity.reason", {
        defaultValue: "Reason: {{note}}",
        note: note.trim(),
      })
    : "";

export const sentences = (...parts: (string | undefined)[]) =>
  parts
    .map((part) => part?.trim() ?? "")
    .filter(Boolean)
    .join(" ");

export const isBoost = (order: Pick<ClarityOrder, "kind">) =>
  order.kind === "custom" || order.kind === "package";

/** Work polls more often than the order, so it is the fresher state. */
export const liveState = (
  order: Pick<ClarityOrder, "state">,
  work: ClarityWork,
) => work?.state ?? order.state;

/** Start and resume checks only apply here. */
export const waitingToStart = (state: string) =>
  state === "queued" || state === "on_hold";

export const startVerb = (state: string) =>
  state === "on_hold" ? "resume" : "start";

export const wasSentBack = (work: ClarityWork) =>
  work?.last_change?.action === "return_completion";

export const wasReassigned = (work: ClarityWork) =>
  work?.last_change?.action === "reassigned";

/** Who paused this order, when the latest update says so. */
export function heldBy(work: ClarityWork) {
  const change = work?.last_change;
  return change && (change.action === "hold" || change.action === "reassigned")
    ? change.by_label
    : "PLAYORA";
}

export const payBlocker = (readiness: ClarityReadiness) =>
  readiness?.blockers.find(
    (blocker) => blocker.requirement === "pay_agreement",
  );

export const CHECKING = row(
  "PLAYORA's turn",
  "Checking what this order needs.",
);
export const checkingClarity = (t: Translator) =>
  row(
    "PLAYORA's turn",
    t("orders:clarity.checking", {
      defaultValue: "Checking what this order needs.",
    }),
  );

/**
 * The blocker worth leading with. Unsettled pay comes first, because the form
 * and session steps wait on it. Otherwise, your own task goes ahead of waiting.
 */
export function primaryBlocker(
  blockers: readonly Blocker[],
  isYours: (blocker: Blocker) => boolean,
): Blocker | undefined {
  const pay = blockers.find(
    (blocker) => blocker.requirement === "pay_agreement",
  );
  if (pay) return pay;
  return blockers.find(isYours) ?? blockers[0];
}

/** Order facts for the banner, shared by the customer and admin workspaces. */
export function clarityOrder(
  detail: {
    order: {
      id: string;
      kind: ClarityOrder["kind"];
      state: string;
      slug: string;
      service: string;
      shop_resolution?: string | undefined;
    };
    contract?: { payment_state: string } | undefined;
    quote?: { data: { expires_at: string } } | undefined;
    offer: {
      configuration: {
        services: {
          key: string;
          fields: { label: string; stage?: string; required?: boolean }[];
        }[];
      };
    };
  },
  note: { message: string; by: string } | null,
): ClarityOrder {
  const service = detail.offer.configuration.services.find(
    (candidate) => candidate.key === detail.order.service,
  );
  return {
    id: detail.order.id,
    kind: detail.order.kind,
    state: detail.order.state,
    slug: detail.order.slug,
    shop_resolution: detail.order.shop_resolution,
    paid: detail.contract?.payment_state === "settled",
    quote_expires_at: detail.quote?.data.expires_at,
    note: note?.message,
    note_by: note?.by,
    detail_fields: (service?.fields ?? [])
      .filter((field) => field.stage === "fulfillment" && field.required)
      .map((field) => field.label),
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
    : { label, section: "fulfillment" };
}
