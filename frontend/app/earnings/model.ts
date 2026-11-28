import { z } from "../validation";
import { money } from "../ui/money";
import { rankRouteSchema } from "../fulfillment/model";
const minor = z.string().regex(/^\d+$/);
export const payAgreementSchema = z.object({
  id: z.string(),
  revision: z.number().int(),
  state: z.string(),
  net_minor: minor,
  terms: z.string(),
  reason: z.string(),
  created_at: z.string(),
  accepted_at: z.string().nullable(),
  replaces_id: z.string(),
});
export const payAgreementsPageSchema = z.object({
  agreements: z.array(payAgreementSchema),
  next: z.number().int(),
});
export type PayAgreement = z.infer<typeof payAgreementSchema>;
export const earningsSchema = z.object({
  id: z.string(),
  order_id: z.string(),
  booster_id: z.string().optional(),
  booster_name: z.string().optional(),
  game: z.string(),
  service: z.string(),
  // H3: the public service name and the climb.
  // J1 (round 11): a malformed optional field is dropped, never fatal.
  service_name: z.string().optional().catch(undefined),
  rank_route: rankRouteSchema.optional().catch(undefined),
  order_state: z.string(),
  version: z.number().int(),
  current: z.boolean(),
  agreement: payAgreementSchema,
  accepted_agreement: payAgreementSchema.nullable().default(null),
  agreements: z.array(payAgreementSchema).default([]),
  agreements_next: z.number().int().default(0),
  released: z
    .object({ net_minor: minor, released_at: z.string(), reason: z.string() })
    .nullable(),
  settlement_required: z.boolean(),
  refunds_digest: z.string().optional(),
  release_eligible: z.boolean(),
  release_blocks: z.array(z.string()),
  work_approved: z.boolean().optional(),
  final: z.boolean().default(false),
  final_from_minor: minor.optional(),
  history: z.array(
    z.object({
      id: z.string(),
      agreement_id: z.string(),
      action: z.string(),
      detail: z.string(),
      created_at: z.string(),
    }),
  ),
  created_at: z.string(),
});
export const earningsPageSchema = z.object({
  totals: z
    .object({
      order_id: z.string(),
      assignments: z.number().int(),
      agreed_minor: minor,
      released_minor: minor,
      pending_minor: minor,
    })
    .optional(),
  earnings: z.array(earningsSchema),
  next: z.string(),
});
export type Earnings = z.infer<typeof earningsSchema>;
export function releaseBlockLabel(block: string, admin = false) {
  const labels: Record<string, string> = {
    already_released: "Already paid out.",
    agreement_not_accepted: admin
      ? "Waiting for the booster to accept the pay."
      : "Waiting for you to accept the pay.",
    work_not_approved: "Pay is released after the work is approved.",
    service_review_open: "A case on this order is open.",
    settlement_review_required: admin
      ? "Decide the final pay for this order."
      : "Waiting for staff to decide the final pay.",
    financial_review_pending: "The customer's refund is still processing.",
  };
  return (
    new Map(Object.entries(labels)).get(block) ??
    "Waiting for a staff review before pay."
  );
}
const historyLabels = new Map([
  ["proposed", "Offer sent"],
  ["accepted", "Accepted"],
  ["declined", "Declined"],
  ["cancelled", "Offer withdrawn"],
  ["final_set", "Final pay set"],
  ["released", "Paid out"],
  ["reassigned", "Booster changed"],
  ["settlement_reviewed", "Pay kept after review"],
  ["work_approved", "Work approved"],
]);
/** Plain names for pay history events; never raw action keys. */
export function historyLabel(action: string, admin: boolean) {
  if (action === "final_set" && !admin)
    return "Final pay set by PLAYORA support";
  return historyLabels.get(action) ?? "Pay updated";
}
/** Stored when a booster declines without giving a reason. */
const declinedWithoutReason = "The named booster declined this pay revision.";
/** Why the latest offer was declined, when the booster said. */
export function declineReason(value: Earnings) {
  const detail = value.history.find(
    (event) =>
      event.action === "declined" && event.agreement_id === value.agreement.id,
  )?.detail;
  return detail && detail !== declinedWithoutReason ? detail : "";
}
export function declinedLine(value: Earnings, admin: boolean) {
  const reason = declineReason(value).replace(/\.+$/, "");
  if (!admin) return "You declined this pay. We'll follow up.";
  return `${reason ? `Declined: ${reason}.` : "Declined."} Propose again or reassign.`;
}
export function earningsStatus(value: Earnings) {
  if (value.final)
    return `Final pay · ${money("USD", value.agreement.net_minor)}`;
  if (value.released)
    return value.released.net_minor === "0"
      ? "Agreement closed"
      : "Credited to wallet";
  if (value.agreement.state === "proposed")
    return value.accepted_agreement
      ? "Amendment awaiting acceptance · work paused"
      : "Awaiting agreement acceptance";
  if (value.agreement.state === "declined") return "Agreement declined";
  if (value.agreement.state === "cancelled") return "Proposal cancelled";
  if (value.settlement_required) return "Settlement review";
  if (value.release_eligible) return "Awaiting staff release";
  return "Agreed · awaiting work review";
}
