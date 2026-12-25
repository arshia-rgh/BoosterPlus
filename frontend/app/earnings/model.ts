import { createFormatters } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { createTranslator, type Translator } from "../i18n/runtime";
import { z } from "../validation";
import { rankRouteSchema } from "../fulfillment/model";
import { creditFundingSchema } from "../wallet/model";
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
  final_refund_at: z.string().optional(),
  credit_funding: creditFundingSchema.optional(),
  history: z.array(
    z.object({
      id: z.string(),
      agreement_id: z.string(),
      action: z.string(),
      detail: z.string(),
      created_at: z.string(),
      final: z
        .object({
          net_minor: minor,
          from_minor: minor.optional(),
          reason: z.string(),
          name: z.string(),
          refund_at: z.string().optional(),
        })
        .optional(),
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
/** Spending credit paid for the order, so only the owner turns it into cash (#1076). */
export const ownerApproves = (item: Earnings) =>
  !!item.credit_funding && item.agreement.net_minor !== "0";
export const refundPending = (item: Earnings) =>
  item.release_blocks.includes("financial_review_pending");
/** A new refund after staff set the final pay: it must be decided again. */
export const finalAgain = (item: Earnings) =>
  item.final && item.settlement_required && !item.released;
export function releaseBlockLabel(
  block: string,
  admin = false,
  t: Translator = createTranslator("en"),
) {
  const labels: Record<string, string> = {
    already_released: t("earnings:copy.alreadyPaidOut", {
      defaultValue: "Already paid out.",
    }),
    agreement_not_accepted: admin
      ? t("earnings:copy.waitingForTheBoosterToAcceptThePay", {
          defaultValue: "Waiting for the booster to accept the pay.",
        })
      : t("earnings:copy.waitingForYouToAcceptThePay", {
          defaultValue: "Waiting for you to accept the pay.",
        }),
    work_not_approved: t("earnings:copy.payIsReleasedAfterTheWorkIsApproved", {
      defaultValue: "Pay is released after the work is approved.",
    }),
    service_review_open: t("earnings:model.caseOpen", {
      defaultValue: "A case on this order is open.",
    }),
    settlement_review_required: admin
      ? t("earnings:copy.decideTheFinalPayForThisOrder", {
          defaultValue: "Decide the final pay for this order.",
        })
      : t("earnings:copy.waitingForStaffToDecideTheFinalPay", {
          defaultValue: "Waiting for staff to decide the final pay.",
        }),
    financial_review_pending: t(
      "earnings:copy.theCustomerSRefundIsStillProcessing",
      { defaultValue: "The customer's refund is still processing." },
    ),
  };
  return (
    new Map(Object.entries(labels)).get(block) ??
    t("earnings:copy.waitingForAStaffReviewBeforePay", {
      defaultValue: "Waiting for a staff review before pay.",
    })
  );
}
function historyLabels(t: Translator) {
  return new Map([
    ["proposed", t("earnings:copy.offerSent", { defaultValue: "Offer sent" })],
    ["accepted", t("earnings:copy.accepted", { defaultValue: "Accepted" })],
    ["declined", t("earnings:copy.declined", { defaultValue: "Declined" })],
    [
      "cancelled",
      t("earnings:copy.offerWithdrawn", { defaultValue: "Offer withdrawn" }),
    ],
    [
      "final_set",
      t("earnings:copy.finalPaySet", { defaultValue: "Final pay set" }),
    ],
    ["released", t("earnings:copy.paidOut", { defaultValue: "Paid out" })],
    [
      "reassigned",
      t("earnings:copy.boosterChanged", { defaultValue: "Booster changed" }),
    ],
    [
      "settlement_reviewed",
      t("earnings:copy.payKeptAfterReview", {
        defaultValue: "Pay kept after review",
      }),
    ],
    [
      "work_approved",
      t("earnings:copy.workApproved", { defaultValue: "Work approved" }),
    ],
  ]);
}
/** Plain names for pay history events; never raw action keys. */
export function historyLabel(
  action: string,
  admin: boolean,
  t: Translator = createTranslator("en"),
) {
  if (action === "final_set" && !admin)
    return t("earnings:copy.finalPaySetByPLAYORASupport", {
      defaultValue: "Final pay set by PLAYORA support",
    });
  return (
    historyLabels(t).get(action) ??
    t("earnings:copy.payUpdated", { defaultValue: "Pay updated" })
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
export function declinedLine(
  value: Earnings,
  admin: boolean,
  t: Translator = createTranslator("en"),
) {
  const reason = declineReason(value).replace(/\.+$/, "");
  if (!admin)
    return t("earnings:copy.youDeclinedThisPayWeLlFollowUp", {
      defaultValue: "You declined this pay. We'll follow up.",
    });
  return reason
    ? t("earnings:model.declinedReason", {
        defaultValue: "Declined: {{reason}}. Propose again or reassign.",
        reason: reason,
      })
    : t("earnings:model.declined", {
        defaultValue: "Declined. Propose again or reassign.",
      });
}
export function earningsStatus(
  value: Earnings,
  t: Translator = createTranslator("en"),
  locale: Locale = "en",
) {
  if (value.final)
    return t("earnings:sentences.finalPay", {
      defaultValue: "Final pay · {{value}}",
      value: createFormatters(locale).formatMoney(
        value.agreement.net_minor,
        "USD",
      ),
    });
  if (value.released)
    return value.released.net_minor === "0"
      ? t("earnings:copy.agreementClosed", { defaultValue: "Agreement closed" })
      : t("earnings:copy.creditedToWallet", {
          defaultValue: "Credited to wallet",
        });
  if (value.agreement.state === "proposed")
    return value.accepted_agreement
      ? t("earnings:copy.amendmentAwaitingAcceptanceWorkPaused", {
          defaultValue: "Amendment awaiting acceptance · work paused",
        })
      : t("earnings:copy.awaitingAgreementAcceptance", {
          defaultValue: "Awaiting agreement acceptance",
        });
  if (value.agreement.state === "declined")
    return t("earnings:copy.agreementDeclined", {
      defaultValue: "Agreement declined",
    });
  if (value.agreement.state === "cancelled")
    return t("earnings:copy.proposalCancelled", {
      defaultValue: "Proposal cancelled",
    });
  if (value.settlement_required)
    return t("earnings:copy.settlementReview", {
      defaultValue: "Settlement review",
    });
  if (value.release_eligible)
    return t("earnings:copy.awaitingStaffRelease", {
      defaultValue: "Awaiting staff release",
    });
  return t("earnings:copy.agreedAwaitingWorkReview", {
    defaultValue: "Agreed · awaiting work review",
  });
}

export function agreementState(
  state: string,
  t: Translator = createTranslator("en"),
): string {
  const labels = new Map([
    [
      "proposed",
      t("earnings:agreementState.proposed", { defaultValue: "Proposed" }),
    ],
    [
      "accepted",
      t("earnings:agreementState.accepted", { defaultValue: "Accepted" }),
    ],
    [
      "declined",
      t("earnings:agreementState.declined", { defaultValue: "Declined" }),
    ],
    [
      "cancelled",
      t("earnings:agreementState.cancelled", { defaultValue: "Cancelled" }),
    ],
  ]);
  return (
    labels.get(state) ??
    t("earnings:agreementState.updated", { defaultValue: "Updated" })
  );
}
