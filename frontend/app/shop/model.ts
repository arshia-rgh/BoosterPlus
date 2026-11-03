import { z } from "../validation";
import { priceViewSchema } from "../discounts/price-model";
import {
  supplierProductSchema,
  supplierStatusSchema,
} from "../suppliers/contracts";

export const variantSchema = z.object({
  key: z.string(),
  label: z.string(),
  region: z.string(),
  platform: z.string(),
  server: z.string(),
  currency: z.string(),
  unit_amount_minor: z.string(),
  min_quantity: z.number().int(),
  max_quantity: z.number().int(),
  enabled: z.boolean(),
});
export const recipientFieldSchema = z.object({
  key: z.enum(["player_id", "server_id", "character_name", "delivery_note"]),
  label: z.string(),
  help: z.string(),
  required: z.boolean(),
  max_length: z.number().int(),
});
export const policySchema = z.object({
  delivery_min_hours: z.number().int(),
  delivery_max_hours: z.number().int(),
  reservation_minutes: z.number().int(),
  delivery_terms: z.string(),
  cancellation_terms: z.string(),
  refund_terms: z.string(),
  fees: z.string(),
  evidence_required: z.boolean(),
  review_enabled: z.boolean(),
  review_terms: z.string(),
});
export const definitionSchema = z.object({
  supplier: supplierProductSchema.optional(),
  title: z.string(),
  description: z.string(),
  category: z.string(),
  asset: z.string(),
  asset_alt: z.string(),
  asset_source: z.string(),
  reviewed: z.boolean(),
  variants: z.array(variantSchema),
  recipient: z.array(recipientFieldSchema),
  policy: policySchema,
});
export const stockSchema = z.object({
  variant_key: z.string(),
  version: z.number().int(),
  total: z.number().int(),
  reserved: z.number().int(),
  committed: z.number().int(),
  available: z.number().int(),
});
export const priceStatuses = [
  "current",
  "repriced",
  "override_changed",
  "unavailable",
  "requirements_changed",
  "check_failed",
  "needs_refresh",
  "unreleased",
] as const;
export const automationSchema = z.object({
  hold: z.string(),
  availability: z.enum(["unknown", "available", "unavailable"]),
  issue: z.string(),
  last_success_at: z.string().nullable(),
  next_check_at: z.string().nullable(),
  recoveries: z.number().int(),
  publish_when_ready: z.boolean(),
  last_action: z.string(),
  last_action_at: z.string().nullable(),
});
export const queuedSyncSchema = z.object({ queued: z.boolean() });
export const priceReviewSchema = z.object({
  automation: automationSchema.optional(),
  product_id: z.string(),
  title: z.string(),
  game: z.string(),
  state: z.string(),
  supplier_product_id: z.string(),
  status: z.enum(priceStatuses),
  attention: z.enum(["", "open", "acknowledged"]),
  version: z.number().int(),
  quantity: z.string(),
  baseline_total: z.string(),
  supplier_total: z.string(),
  selling_minor: z.string(),
  failures: z.number().int(),
  checked_at: z.string(),
  detected_at: z.string().nullable(),
  repriced_at: z.string().nullable(),
  repriced_from_minor: z.string(),
  repriced_to_minor: z.string(),
  repriced_from_total: z.string(),
  repriced_to_total: z.string(),
});
export type PriceReview = z.infer<typeof priceReviewSchema>;
export const priceSyncSchema = z.object({
  automatic: z.array(priceReviewSchema).default([]),
  automatic_count: z.number().int().default(0),
  last_success_at: z.string().nullable().default(null),
  interval_minutes: z.number().int(),
  configured: z.boolean(),
  last_run: z
    .object({
      state: z.enum(["running", "complete", "failed"]),
      started_at: z.string(),
      finished_at: z.string().nullable(),
      checked: z.number().int(),
      repriced: z.number().int(),
      flagged: z.number().int(),
      deferred: z.number().int(),
      failed: z.number().int(),
      issue: z.string(),
    })
    .nullable(),
  next_check_at: z.string().nullable(),
  attention_count: z.number().int(),
  attention: z.array(priceReviewSchema),
  repriced: z.array(priceReviewSchema),
});
export type PriceSync = z.infer<typeof priceSyncSchema>;
export const draftSchema = z.object({
  notices: z.array(z.string()).optional(),
  id: z.string(),
  game_id: z.string(),
  slug: z.string(),
  game: z.string(),
  version: z.number().int(),
  state: z.enum(["draft", "published", "paused", "archived"]),
  draft: definitionSchema,
  current_release: z.string(),
  stocks: z.array(stockSchema),
  updated_at: z.string(),
  price_review: priceReviewSchema.optional(),
});
export const productsSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      supplier: z.boolean().optional(),
      game_id: z.string(),
      game: z.string(),
      slug: z.string(),
      title: z.string(),
      version: z.number().int(),
      state: z.string(),
      updated_at: z.string(),
      price_status: z.enum(priceStatuses).optional(),
      supplier_hold: z
        .enum([
          "unavailable",
          "unreleased",
          "availability_pending",
          "recovering",
          "requirements_changed",
          "needs_refresh",
        ])
        .optional(),
      price_attention: z.enum(["", "open", "acknowledged"]).optional(),
      repriced_at: z.string().optional(),
    }),
  ),
  next: z.string(),
});
export const previewSchema = z.object({
  draft: draftSchema,
  issues: z.array(z.object({ path: z.string(), message: z.string() })),
});
export const historySchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      product_id: z.string(),
      version: z.number().int(),
      definition: definitionSchema,
      created_at: z.string(),
    }),
  ),
  next: z.number().int(),
});
export type Definition = z.infer<typeof definitionSchema>;
export type Variant = z.infer<typeof variantSchema>;
export type RecipientField = z.infer<typeof recipientFieldSchema>;
export type Draft = z.infer<typeof draftSchema>;
export type Stock = z.infer<typeof stockSchema>;
export type Preview = z.infer<typeof previewSchema>;
export function emptyDefinition(): Definition {
  return {
    title: "",
    description: "",
    category: "",
    asset: "",
    asset_alt: "",
    asset_source: "",
    reviewed: false,
    variants: [],
    recipient: [],
    policy: {
      delivery_min_hours: 0,
      delivery_max_hours: 0,
      reservation_minutes: 0,
      delivery_terms: "",
      cancellation_terms: "",
      refund_terms: "",
      fees: "",
      evidence_required: true,
      review_enabled: false,
      review_terms: "",
    },
  };
}
export const productStates = [
  ["", "All states"],
  ["draft", "Draft"],
  ["published", "Published"],
  ["paused", "Paused"],
  ["archived", "Archived"],
] satisfies [string, string][];

export const publicProductSchema = z.object({
  notices: z.array(z.string()).optional(),
  supplier_available: z.boolean().default(false),
  id: z.string(),
  game_id: z.string(),
  game_slug: z.string(),
  release_id: z.string(),
  version: z.number().int(),
  definition: definitionSchema,
  available: z.record(z.string(), z.number().int().nonnegative()),
  /** Server price per variant at its minimum quantity, with any discount. */
  prices: z.record(z.string(), priceViewSchema).optional(),
  from: priceViewSchema.optional(),
  max_percent_off: z.number().int().optional(),
});
/** Exact server price of one variant and quantity. */
export const quantityPriceSchema = z.object({
  variant: z.string(),
  quantity: z.number().int(),
  price: priceViewSchema,
  lines: z.array(
    z.object({ key: z.string(), label: z.string(), amount_minor: z.string() }),
  ),
});
export const publicPageSchema = z.object({
  items: z.array(publicProductSchema),
  next: z.string(),
});
export const purchaseSchema = z.object({
  supplier_quantity: z.string().optional(),
  product_id: z.string(),
  release_id: z.string(),
  product: definitionSchema,
  variant: variantSchema,
  quantity: z.number().int(),
  amount_minor: z.string(),
  /** The discounted total actually agreed; amount_minor stays the list total. */
  payable_minor: z.string().optional(),
});
export const shopRefundSchema = z.object({
  user_id: z.string(),
  remaining_minor: z.string().regex(/^\d+$/),
  credited_minor: z.string().regex(/^\d+$/),
  total_refunded_minor: z.string().regex(/^\d+$/).optional(),
  refunded_cash_minor: z.string().regex(/^\d+$/).optional(),
  refunded_promo_minor: z.string().regex(/^\d+$/).optional(),
  remaining_cash_minor: z.string().regex(/^\d+$/).optional(),
  remaining_promo_minor: z.string().regex(/^\d+$/).optional(),
  financial_status: z.enum(["none", "partial", "full"]).optional(),
  review_token: z.string().optional(),
  last_refund_at: z.string().nullable().optional(),
  last_refund_entry_id: z.string().optional(),
});
export type ShopRefund = z.infer<typeof shopRefundSchema>;
export const deliverySchema = z.object({
  wallet_refund: shopRefundSchema.optional(),
  supplier: supplierStatusSchema.optional(),
  order_id: z.string(),
  order_state: z.string(),
  order_version: z.number().int(),
  version: z.number().int(),
  state: z.string(),
  assigned_id: z.string().optional(),
  note: z.string(),
  proof_message_id: z.string(),
  updated_at: z.string(),
  recipient_provided: z.boolean(),
  purchase: purchaseSchema,
});
export const recipientSchema = z.object({
  order_id: z.string(),
  version: z.number().int(),
  values: z.record(z.string(), z.string()),
});
export type PublicProduct = z.infer<typeof publicProductSchema>;
export type ShopDelivery = z.infer<typeof deliverySchema>;
