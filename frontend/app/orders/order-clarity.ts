import type { Blocker, Work } from "../fulfillment/model";
import { createTranslator, type Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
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
  t: Translator = createTranslator(),
  locale: Locale = "en",
): Clarity {
  if (role === "customer") return customerClarity(order, work, t, locale);
  if (role === "admin") return adminClarity(order, work, readiness, t, locale);
  return work
    ? boosterClarity(work, readiness, t, locale)
    : {
        chip: "Closed",
        headline: t("orders:clarity.thisJobIsClosed", {
          defaultValue: "This job is closed.",
        }),
        reason: t("orders:clarity.noActionIsNeeded", {
          defaultValue: "No action is needed.",
        }),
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
  t: Translator = createTranslator(),
  locale: Locale = "en",
): StartBlock | null {
  const first =
    role === "booster"
      ? boosterPrimaryBlocker(blockers)
      : adminPrimaryBlocker(blockers);
  if (!first) return null;
  const clarity =
    role === "booster"
      ? boosterBlocker(first, work, t, locale)
      : adminBlocker(first, work, { id: work.order_id }, t, locale);
  const sentence = [clarity.headline, clarity.reason].filter(Boolean).join(" ");
  const line =
    role === "booster" && first.requirement === "details"
      ? sentence
      : work.state === "on_hold"
        ? t("orders:clarity.cannotResume", {
            defaultValue: "Can't resume yet. {{explanation}}",
            explanation: sentence,
          })
        : t("orders:clarity.cannotStart", {
            defaultValue: "Can't start yet. {{explanation}}",
            explanation: sentence,
          });
  // Sessions are the place to fix a session, wherever the banner points.
  const fix =
    first.requirement === "confirmed_session"
      ? {
          label: t("orders:clarity.openSessions", {
            defaultValue: "Open sessions",
          }),
          section: role === "booster" ? "sessions" : "fulfillment",
        }
      : clarity.action;
  return { line, fix };
}

/** What Resume re-checks, in the action review before putting work on hold. */
export function resumeNeeds(
  work: Pick<Work, "mode">,
  t: Translator = createTranslator(),
) {
  return work.mode === "account"
    ? t("orders:clarity.resumeNeedsAccess", {
        defaultValue:
          "Resuming needs accepted pay, the customer's details, no open help request and current game sign-in.",
      })
    : t("orders:clarity.resumeNeedsSession", {
        defaultValue:
          "Resuming needs accepted pay, the customer's details, no open help request and a confirmed play time.",
      });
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
