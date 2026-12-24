import { createTranslator, type Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { z } from "../validation";
import {
  answersSchema,
  referenceSchema,
  reviewPolicySchema,
  answerSchema,
  answerText,
} from "../catalog/model";
export const stateSchema = z.enum([
  "pending",
  "published",
  "hidden",
  "rejected",
  "withdrawn",
]);
export const policySchema = z.object({
  release_id: z.string(),
  policy: reviewPolicySchema,
  references: z.array(referenceSchema),
});
export const summarySchema = z.object({
  id: z.string(),
  order_id: z.string(),
  version: z.number().int(),
  game: z.string(),
  slug: z.string(),
  state: stateSchema,
  rating: z.number().int().min(1).max(5),
  created_at: z.string(),
  updated_at: z.string(),
  /** The customer's own purchase; only in the customer's list. */
  title: z.string().optional(),
  /** Not public, and the purchase no longer takes an edit. */
  closed: z.boolean().optional(),
});
export const reviewSchema = z.object({
  review: summarySchema,
  body: z.string(),
  answers: answersSchema,
  policy: policySchema,
  response: z.string(),
  reason_code: z.string().optional(),
  internal_reason: z.string().optional(),
  /** Staff only. */
  customer_name: z.string().optional(),
  /** Staff only: a response changes updated_at, not the decision's date. */
  published_at: z.string().optional(),
});
export const orderReviewSchema = z.object({
  order_id: z.string(),
  game: z.string(),
  title: z.string(),
  eligible: z.boolean(),
  policy: policySchema.nullable(),
  review: reviewSchema.nullable(),
});
export const listingSchema = z.object({
  items: z.array(summarySchema),
  next: z.string(),
});
export const historySchema = z.object({
  revisions: z.array(
    z.object({
      version: z.number().int(),
      action: z.string(),
      state: stateSchema,
      rating: z.number().int(),
      body: z.string(),
      answers: answersSchema,
      policy: policySchema,
      response: z.string(),
      actor_role: z.string(),
      created_at: z.string(),
      reason_code: z.string().optional(),
      internal_reason: z.string().optional(),
    }),
  ),
});
export const publicReviewSchema = z.object({
  id: z.string(),
  rating: z.number().int().min(1).max(5),
  body: z.string(),
  feedback: z.array(z.object({ label: z.string(), value: answerSchema })),
  response: z.string(),
  policy_content: z.string(),
  purchase_status: z.enum([
    "verified_purchase",
    "purchase_status_updated",
    "refund_recorded",
    "dispute_in_progress",
    "fulfillment_status_updated",
  ]),
  /** What sort of purchase; an account sale is never named. */
  purchase_kind: z.enum(["", "boost", "account", "shop"]),
  purchase_name: z.string(),
  published_at: z.string(),
  updated_at: z.string(),
});
/** The public feed's `rating` filter; 1 and 2 stars go together. */
export const ratingFilters = ["5", "4", "3", "1-2"] as const;
export const feedSchema = z.object({
  game: z.object({
    slug: z.string(),
    name: z.string(),
    review_policy: reviewPolicySchema.optional(),
  }),
  items: z.array(publicReviewSchema),
  next: z.string(),
  count: z.number().int().nonnegative(),
  rating_sum: z.number().int().nonnegative(),
  histogram: z.array(
    z.object({
      rating: z.number().int(),
      count: z.number().int().nonnegative(),
    }),
  ),
});
export type Revision = z.infer<typeof historySchema>["revisions"][number];
export type Review = z.infer<typeof reviewSchema>;
export type OrderReview = z.infer<typeof orderReviewSchema>;
export type Policy = z.infer<typeof policySchema>;
export type Feed = z.infer<typeof feedSchema>;
/** A buyer's answer in words; the shared text says "true" for a yes. */
export function reviewAnswer(
  value: Parameters<typeof answerText>[0],
  t: Translator,
  locale: Locale,
) {
  if (typeof value !== "boolean") return answerText(value, t, locale);
  return value
    ? t("reviews:answers.yes", { defaultValue: "Yes" })
    : t("reviews:answers.no", { defaultValue: "No" });
}
export function stateLabel(
  state: z.infer<typeof stateSchema>,
  t: Translator = createTranslator(),
) {
  switch (state) {
    case "pending":
      return t("reviews:states.pending", {
        defaultValue: "Pending moderation",
      });
    case "published":
      return t("reviews:states.published", { defaultValue: "Published" });
    case "hidden":
      return t("reviews:states.hidden", {
        defaultValue: "Hidden",
      });
    case "rejected":
      return t("reviews:states.rejected", {
        defaultValue: "Rejected",
      });
    case "withdrawn":
      return t("reviews:states.withdrawn", { defaultValue: "Withdrawn" });
  }
}
export function actionLabel(
  action: string,
  t: Translator = createTranslator(),
) {
  switch (action) {
    case "submitted":
      return t("reviews:actions.submitted", {
        defaultValue: "Feedback submitted",
      });
    case "edited":
      return t("reviews:actions.edited", { defaultValue: "Feedback edited" });
    case "publish":
      return t("reviews:actions.publish", { defaultValue: "Review published" });
    case "hide":
      return t("reviews:actions.hide", { defaultValue: "Review hidden" });
    case "reject":
      return t("reviews:actions.reject", { defaultValue: "Review rejected" });
    case "respond":
      return t("reviews:actions.respond", {
        defaultValue: "Staff response updated",
      });
    case "withdrawn":
      return t("reviews:actions.withdrawn", {
        defaultValue: "Review withdrawn",
      });
    default:
      return t("reviews:actions.updated", { defaultValue: "Review updated" });
  }
}

const actorRoles = new Map<string, string>(
  Object.entries({
    customer: "Customer",
    staff: "Staff member",
    admin: "Administrator",
    owner: "Owner",
    booster: "Booster",
    system: "System",
  }),
);
/** Unknown audit actors remain literal evidence. */
export function actorRole(role: string, t: Translator = createTranslator()) {
  const label = actorRoles.get(role);
  return label ? t(`reviews:roles.${role}`, { defaultValue: label }) : role;
}
