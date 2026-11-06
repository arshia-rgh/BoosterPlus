import { z } from "../validation";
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
    already_released: "This agreement has already been released.",
    agreement_not_accepted: admin
      ? "The latest pay proposal has not been accepted by the booster."
      : "The latest pay proposal has not been accepted.",
    work_not_approved: "Staff need to approve the completed work.",
    service_review_open: "A service review is still open.",
    settlement_review_required: "Staff need to review the agreed settlement.",
    financial_review_pending: "A financial review is still pending.",
  };
  return (
    new Map(Object.entries(labels)).get(block) ??
    "Staff need to review this agreement before release."
  );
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
