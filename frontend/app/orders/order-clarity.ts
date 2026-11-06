import type { Blocker, Work } from "../fulfillment/model";
import {
  adminBlocker,
  adminClarity,
  adminPrimaryBlocker,
} from "./order-clarity-admin";
import {
  boosterBlocker,
  boosterClarity,
  boosterPrimaryBlocker,
} from "./order-clarity-booster";
import { customerClarity } from "./order-clarity-customer";
import {
  startVerb,
  type Clarity,
  type ClarityAction,
  type ClarityOrder,
  type ClarityReadiness,
  type ClarityWork,
  type Role,
} from "./order-clarity-shared";

export type {
  Clarity,
  ClarityAction,
  ClarityOrder,
  Role,
} from "./order-clarity-shared";
export { shortDateTime } from "./order-clarity-shared";
export { adminBlocker, signInFormAction } from "./order-clarity-admin";
export { boosterBlocker } from "./order-clarity-booster";

/**
 * What the order status banner says: whose turn it is, why and the one next
 * action. Pure, so every row of the agreed wording is table-tested.
 */
export function orderClarity(
  role: Role,
  order: ClarityOrder,
  work: ClarityWork,
  readiness: ClarityReadiness,
): Clarity {
  if (role === "customer") return customerClarity(order, work);
  if (role === "admin") return adminClarity(order, work, readiness);
  return work
    ? boosterClarity(work, readiness)
    : {
        chip: "Closed",
        headline: "This job is closed.",
        reason: "No action is needed.",
        blocked: false,
      };
}

/** What stands in front of Start or Resume, in one line and one fix link. */
export interface StartBlock {
  line: string;
  fix?: ClarityAction | undefined;
}

export function startBlock(
  role: "booster" | "admin",
  blockers: readonly Blocker[],
  work: Work,
): StartBlock | null {
  const first =
    role === "booster"
      ? boosterPrimaryBlocker(blockers)
      : adminPrimaryBlocker(blockers);
  if (!first) return null;
  const clarity =
    role === "booster"
      ? boosterBlocker(first, work)
      : adminBlocker(first, work, { id: work.order_id });
  const verb = startVerb(work.state);
  const sentence = [clarity.headline, clarity.reason].filter(Boolean).join(" ");
  const line =
    role === "booster" && first.requirement === "details"
      ? sentence
      : `Can't ${verb} yet. ${sentence}`;
  // Sessions are the place to fix a session, wherever the banner points.
  const fix =
    first.requirement === "confirmed_session"
      ? {
          label: "Open sessions",
          section: role === "booster" ? "sessions" : "fulfillment",
        }
      : clarity.action;
  return { line, fix };
}

/** What Resume re-checks, in the action review before putting work on hold. */
export function resumeNeeds(work: Pick<Work, "mode">) {
  return `Resuming needs accepted pay, the customer's details, no open help request and ${
    work.mode === "account" ? "current game sign-in" : "a confirmed play time"
  }.`;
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

export type { ClarityReadiness, ClarityWork };
