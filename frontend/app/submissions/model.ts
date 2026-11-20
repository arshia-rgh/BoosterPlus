import type { Translator } from "../i18n/runtime";
import { z } from "../validation";
import { answersSchema, releaseSchema } from "../catalog/model";
import { slotMediaSchema } from "../media/video-model";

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
  state: stateSchema,
  created_at: z.string(),
  updated_at: z.string(),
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
  note: z.string(),
  conversation_id: z.string(),
  /** MEDIA202 seller slot files (current only for sellers; all bound for staff). */
  media: z.array(slotMediaSchema).default([]),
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
