import { buyerCommissionSchema } from "../resale/commissions";
import type { Translator } from "../i18n/runtime";
import { z } from "../validation";
import { priceAdjustmentSchema } from "../discounts/price-model";
import {
  releaseSchema,
  estimateSchema,
  answersSchema,
  issueSchema,
} from "../catalog/model";
export const states = [
  "submitted",
  "needs_information",
  "quoted",
  "awaiting_payment",
  "queued",
  "in_progress",
  "on_hold",
  "completed",
  "rejected",
  "cancelled",
  "expired",
] as const;
export const summarySchema = z.object({
  /**
   * H3 (round 10): the product's name from the order's own immutable
   * snapshot (backend-fields.md). Optional: old snapshots have none, and the
   * kind and game stand in then.
   */
  title: z.string().max(200).optional().catch(undefined),
  shop_resolution: z.enum(["", "processing", "completed", "failed"]).optional(),
  shop_failure_reason: z.string().optional(),
  shop_refund: z
    .object({
      status: z.enum(["none", "partial", "full"]),
      refunded_minor: z.string().regex(/^\d+$/),
      cash_minor: z.string().regex(/^\d+$/),
      promo_minor: z.string().regex(/^\d+$/),
    })
    .optional(),
  staff: z
    .object({
      customer_id: z.string(),
      assigned_id: z.string(),
      // H3: names for the R-090 identity columns (admin reads only).
      customer_name: z.string().max(100).optional().catch(undefined),
      assigned_name: z.string().max(100).optional().catch(undefined),
      payment_state: z.string(),
      delivery_state: z.string().optional(),
      supplier_delivery: z.boolean().optional(),
      supplier_attention: z.boolean().optional(),
      // Card #150: when the order entered its current state.
      state_changed_at: z.string().optional(),
    })
    .optional(),
  accepted_price: z
    .object({
      currency: z.string(),
      amount_minor: z.string(),
      original_minor: z.string().optional(),
      discount_percent_off: z.number().int().optional(),
    })
    .optional(),
  unread: z.boolean().optional(),
  /** Card #566: unread incoming messages across the order's threads. */
  unread_count: z.number().int().min(0).optional(),
  /** Card #649: the part of unread_count in the shared chat (record only). */
  unread_shared_count: z.number().int().min(0).optional(),
  id: z.string(),
  version: z.number().int(),
  kind: z.enum(["custom", "package", "account", "shop"]),
  state: z.enum(states),
  slug: z.string(),
  service: z.string(),
  package: z.string(),
  variant: z.string(),
  game_name: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});
export const commercialSchema = z.object({
  account_price: buyerCommissionSchema.optional(),
  quote_id: z.string(),
  revision: z.number().int(),
  currency: z.string(),
  subtotal_minor: z.string(),
  amount_minor: z.string(),
  discount: estimateSchema.shape.discount,
  /** Discount captured when the agreement was made; never re-read live. */
  price_adjustment: priceAdjustmentSchema.optional(),
  account_discounted: buyerCommissionSchema.optional(),
  lines: z.array(
    z.object({ key: z.string(), label: z.string(), amount_minor: z.string() }),
  ),
  scope: z.string(),
  reason: z.string(),
  delivery_min_hours: z.number(),
  delivery_max_hours: z.number(),
  delivery_basis: z.string().optional(),
  expires_at: z.string(),
  terms_version: z.string(),
});
export const quoteSchema = z.object({
  id: z.string(),
  state: z.string(),
  data: commercialSchema,
});
export const detailSchema = z.object({
  order: summarySchema,
  offer: releaseSchema,
  answers: answersSchema,
  estimate: estimateSchema,
  coupon_code: z.string(),
  quote: quoteSchema.optional(),
  contract: z
    .object({
      id: z.string(),
      payment_state: z.string(),
      data: commercialSchema,
    })
    .optional(),
  /** Staff records only (#527): the customer, for the profile link. */
  customer: z.object({ id: z.string(), name: z.string() }).optional(),
});
export const listingSchema = z.object({
  orders: z.array(summarySchema),
  next: z.string(),
});
export const eventsSchema = z.object({
  events: z.array(
    z.object({
      id: z.string(),
      version: z.number(),
      action: z.string(),
      message: z.string(),
      actor_role: z.string(),
      actor_kind: z
        .enum(["customer", "booster", "support", "system"])
        .default("system"),
      actor_label: z.string().default("PLAYORA"),
      from_state: z.string().optional(),
      to_state: z.string().optional(),
      created_at: z.string(),
    }),
  ),
});
export type OrderEvent = z.infer<typeof eventsSchema>["events"][number];
export const quotesSchema = z.object({ quotes: z.array(quoteSchema) });
export const reorderSchema = z.object({
  offer: releaseSchema,
  service: z.string(),
  package: z.string(),
  variant: z.string(),
  kind: z.string(),
  answers: answersSchema,
  issues: z.array(issueSchema),
});
export const favoriteSchema = z.object({
  id: z.string(),
  kind: z.string(),
  slug: z.string(),
  service: z.string(),
  package: z.string(),
  name: z.string(),
  available: z.boolean(),
});
export const favoritesSchema = z.object({
  favorites: z.array(favoriteSchema),
  next: z.string(),
});
export type Detail = z.infer<typeof detailSchema>;
export type Commercial = z.infer<typeof commercialSchema>;
export type Favorite = z.infer<typeof favoriteSchema>;
export type Reorder = z.infer<typeof reorderSchema>;
/** The one label map for order status. Raw states never reach a screen. */
const deliveryLabels = new Map([
  ["supplier_delivery_started", "Delivery started"],
  ["supplier_delivery_delayed", "Delivery processing"],
  ["supplier_delivery_review", "Delivery processing"],
]);
const stateNames = new Map<string, string>([
  ["submitted", "Submitted"],
  ["needs_information", "Needs information"],
  ["quoted", "Quoted"],
  ["awaiting_payment", "Awaiting payment"],
  ["queued", "In queue"],
  ["in_progress", "In progress"],
  ["on_hold", "On hold"],
  ["completed", "Completed"],
  ["rejected", "Rejected"],
  ["cancelled", "Cancelled"],
  ["expired", "Expired"],
  ["issued", "Issued"],
  ["accepted", "Accepted"],
  ["superseded", "Superseded"],
  ["declined", "Declined"],
]);
/** Sentence case, for chips and option lists where the label starts the line. */
export const stateOption = (state: string, t?: Translator) => {
  const name = stateNames.get(state) ?? deliveryLabels.get(state);
  if (name) return t?.(`orders:state.${state}`, { defaultValue: name }) ?? name;
  const text = state.replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};
/** Lower case, for labels that follow other text on a line. */
export const stateLabel = (state: string, t?: Translator) => {
  const fallback =
    deliveryLabels.get(state) ?? stateOption(state).toLowerCase();
  return t && (stateNames.has(state) || deliveryLabels.has(state))
    ? t(`orders:state.${state}`, { defaultValue: fallback })
    : fallback;
};

const paymentNames = new Map<string, string>([
  ["no_agreement", "No agreement"],
  ["unissued", "Not paid yet"],
  ["invoice_pending", "Waiting for payment"],
  ["awaiting_payment", "Waiting for payment"],
  ["funds_detected", "Payment received, being checked"],
  ["settled", "Paid"],
  ["retired", "Closed without payment"],
]);
export const paymentStateName = (state: string | undefined, t?: Translator) => {
  const fallback =
    state === undefined
      ? "No accepted price yet"
      : (paymentNames.get(state) ?? "Being checked");
  const key =
    state === undefined
      ? "no_price"
      : paymentNames.has(state)
        ? state
        : "checking";
  return (
    t?.(`orders:paymentState.${key}`, { defaultValue: fallback }) ?? fallback
  );
};

/** Status at the start of a label, such as the record's status pill. */
export function orderStatusName(
  order: Parameters<typeof orderStatus>[0],
  t?: Translator,
) {
  const text = orderStatus(order, t);
  if (t) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Staff resolution is separate from payment/refund eligibility in order state. */
export function orderStatus(
  order: {
    state: string;
    kind: string;
    shop_resolution?: string | undefined;
  },
  t?: Translator,
) {
  if (order.kind === "shop" && order.shop_resolution === "failed")
    return (
      t?.("orders:state.delivery_failed", {
        defaultValue: "Delivery failed",
      }) ?? "Delivery failed"
    );
  if (order.kind === "shop" && order.shop_resolution === "processing")
    return (
      t?.("orders:state.delivery_processing", {
        defaultValue: "Delivery processing",
      }) ?? "Delivery processing"
    );
  return stateLabel(order.state, t);
}
