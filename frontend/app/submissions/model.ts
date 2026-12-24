import type { Translator } from "../i18n/runtime";
import { z } from "../validation";
import { answersSchema, releaseSchema } from "../catalog/model";
import { slotMediaSchema } from "../media/video-model";
import type { ListTone } from "../ui/list-rows";

export const stateSchema = z.enum([
  "draft",
  "submitted",
  "needs_information",
  "approved_pending_terms",
  "accepted",
  "rejected",
  "withdrawn",
]);
export const summarySchema = z.object({
  id: z.string(),
  version: z.number().int(),
  title: z.string(),
  game: z.string(),
  slug: z.string(),
  state: stateSchema,
  created_at: z.string(),
  updated_at: z.string(),
  /** Only in the seller's own list: a waiting proposal and the listing. */
  offer_state: z.enum(["offered", "expired"]).optional(),
  listing_state: z.string().optional(),
});
export const listingSchema = z.object({
  items: z.array(summarySchema),
  next: z.string(),
});
export const submissionSchema = z.object({
  submission: summarySchema,
  offer: releaseSchema,
  answers: answersSchema,
  ownership_notes: z.string(),
  ownership_declared: z.boolean(),
  ownership_statement: z.enum(["authority", "transfer"]).default("authority"),
  note: z.string(),
  conversation_id: z.string(),
  /** MEDIA202 seller slot files (current only for sellers; all bound for staff). */
  media: z.array(slotMediaSchema).default([]),
  /** Administrators only. */
  seller: z.object({ id: z.string(), name: z.string() }).optional(),
  submitted_at: z.string().optional(),
});
export const historySchema = z.object({
  events: z.array(
    z.object({
      version: z.number().int(),
      action: z.string(),
      state: stateSchema,
      message: z.string(),
      actor_role: z.string(),
      created_at: z.string(),
    }),
  ),
});
export type Submission = z.infer<typeof submissionSchema>;

/** The seller's filter; the server decides which sales each one holds. */
export const stages = [
  "draft",
  "review",
  "proposal",
  "listed",
  "sold",
] as const;
export function stageLabel(stage: (typeof stages)[number], t: Translator) {
  switch (stage) {
    case "draft":
      return t("submissions:sale.draft", { defaultValue: "Draft" });
    case "review":
      return t("submissions:sale.inReview", { defaultValue: "In review" });
    case "proposal":
      return t("submissions:sale.proposal", { defaultValue: "Proposal" });
    case "listed":
      return t("submissions:sale.listed", { defaultValue: "Listed" });
    case "sold":
      return t("submissions:sale.sold", { defaultValue: "Sold" });
  }
}

/** One sale's status in the seller's words, and whose move it is. */
export function saleStatus(
  sale: Pick<
    z.infer<typeof summarySchema>,
    "state" | "offer_state" | "listing_state"
  >,
  t: Translator,
): { label: string; tone: ListTone } {
  switch (sale.state) {
    case "draft":
      return { label: stageLabel("draft", t), tone: "closed" };
    case "submitted":
      return { label: stageLabel("review", t), tone: "working" };
    case "needs_information":
      return {
        label: t("submissions:sale.changesRequested", {
          defaultValue: "Changes requested",
        }),
        tone: "action",
      };
    case "approved_pending_terms":
      switch (sale.offer_state) {
        case "offered":
          return {
            label: t("submissions:sale.reviewYourProposal", {
              defaultValue: "Review your proposal",
            }),
            tone: "done",
          };
        case "expired":
          return {
            label: t("submissions:sale.proposalExpired", {
              defaultValue: "Proposal expired",
            }),
            tone: "closed",
          };
        default:
          return { label: stageLabel("review", t), tone: "working" };
      }
    case "accepted":
      switch (sale.listing_state) {
        case "published":
          return { label: stageLabel("listed", t), tone: "done" };
        case "reserved":
          return {
            label: t("submissions:sale.reserved", { defaultValue: "Reserved" }),
            tone: "working",
          };
        case "withdrawn":
        case "unavailable":
          return {
            label: t("submissions:sale.paused", { defaultValue: "Paused" }),
            tone: "closed",
          };
        case "sold":
          return { label: stageLabel("sold", t), tone: "closed" };
        default:
          return {
            label: t("submissions:sale.preparing", {
              defaultValue: "Preparing your listing",
            }),
            tone: "working",
          };
      }
    case "rejected":
      return {
        label: t("submissions:sale.notAccepted", {
          defaultValue: "Not accepted",
        }),
        tone: "closed",
      };
    case "withdrawn":
      return {
        label: t("submissions:sale.withdrawn", { defaultValue: "Withdrawn" }),
        tone: "closed",
      };
  }
}
export function stateLabel(state: z.infer<typeof stateSchema>, t?: Translator) {
  switch (state) {
    case "draft":
      return (
        t?.("submissions:state.privateDraft", {
          defaultValue: "Private draft",
        }) ?? "Private draft"
      );
    case "submitted":
      return (
        t?.("submissions:state.awaitingReview", {
          defaultValue: "Awaiting review",
        }) ?? "Awaiting review"
      );
    case "needs_information":
      return (
        t?.("submissions:state.moreInformationRequested", {
          defaultValue: "More information requested",
        }) ?? "More information requested"
      );
    case "approved_pending_terms":
      return (
        t?.("submissions:state.reviewApprovedAgreementPending", {
          defaultValue: "Review approved · agreement pending",
        }) ?? "Review approved · agreement pending"
      );
    case "accepted":
      return (
        t?.("submissions:state.sellerAgreementAccepted", {
          defaultValue: "Seller agreement accepted",
        }) ?? "Seller agreement accepted"
      );
    case "rejected":
      return (
        t?.("submissions:state.rejected", { defaultValue: "Rejected" }) ??
        "Rejected"
      );
    case "withdrawn":
      return (
        t?.("submissions:state.withdrawn", { defaultValue: "Withdrawn" }) ??
        "Withdrawn"
      );
  }
}

export function actionLabel(action: string, t?: Translator) {
  switch (action) {
    case "created":
      return (
        t?.("submissions:action.draftCreated", {
          defaultValue: "Draft created",
        }) ?? "Draft created"
      );
    case "edited":
      return (
        t?.("submissions:action.informationSaved", {
          defaultValue: "Information saved",
        }) ?? "Information saved"
      );
    case "submit":
      return (
        t?.("submissions:action.submittedForReview", {
          defaultValue: "Submitted for review",
        }) ?? "Submitted for review"
      );
    case "clarify":
      return (
        t?.("submissions:action.moreInformationRequested", {
          defaultValue: "More information requested",
        }) ?? "More information requested"
      );
    case "approve_review":
      return (
        t?.("submissions:action.reviewApprovedPendingTerms", {
          defaultValue: "Review approved pending terms",
        }) ?? "Review approved pending terms"
      );
    case "reject":
      return (
        t?.("submissions:action.submissionRejected", {
          defaultValue: "Submission rejected",
        }) ?? "Submission rejected"
      );
    case "withdraw":
      return (
        t?.("submissions:action.submissionWithdrawn", {
          defaultValue: "Submission withdrawn",
        }) ?? "Submission withdrawn"
      );
    default:
      return (
        t?.("submissions:action.submissionUpdated", {
          defaultValue: "Submission updated",
        }) ?? "Submission updated"
      );
  }
}

/** The sentence this seller ticks; earlier submissions keep the one they declared. */
export function ownershipStatement(
  statement: Submission["ownership_statement"],
  t: Translator,
) {
  return statement === "transfer"
    ? t("submissions:sellDialog.ownershipTransfer", {
        defaultValue: "I own this account and can transfer it.",
      })
    : t("submissions:sellDialog.ownershipPermission", {
        defaultValue:
          "I control this account and have authority to submit it for review",
      });
}

export function ownershipRecord(value: Submission, t: Translator) {
  return value.ownership_declared
    ? t("submissions:workspace.sellerDeclared", {
        defaultValue: "Seller declared: “{{statement}}”",
        statement: ownershipStatement(value.ownership_statement, t),
      })
    : t("submissions:workspace.authorityHasNotBeenDeclared", {
        defaultValue: "Authority has not been declared.",
      });
}
