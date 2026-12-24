import { z } from "../validation";
import { priceViewSchema } from "../discounts/price-model";
import { buyerCommissionSchema, sellerCommissionSchema } from "./commissions";
import { cosmeticsSchema } from "../catalog/model";
import { publicVideoSchema } from "../media/video-model";

export const sellerTermsSchema = z.object({
  commission: sellerCommissionSchema.optional(),
  model: z.enum(["consignment", "buy_first"]),
  currency: z.string(),
  network: z.string(),
  amount: z.string(),
  proceeds_basis: z.string(),
  fees: z.string(),
  transfer_requirements: z.string(),
  dispute_terms: z.string(),
  withdrawal_terms: z.string(),
  payout_delay_hours: z.number().int(),
  payout_deadline_hours: z.number().int(),
});
export const offerSchema = z.object({
  id: z.string(),
  submission_id: z.string(),
  version: z.number().int(),
  terms: sellerTermsSchema,
  state: z.string(),
  expires_at: z.string(),
  accepted_at: z.string().nullable(),
  control_verified_at: z.string().nullable(),
  created_at: z.string(),
  /** When, and why, it was declined or withdrawn. */
  ended_at: z.string().optional(),
  ended_note: z.string().optional(),
});
export const offersSchema = z.object({ offers: z.array(offerSchema) });
export const productSchema = z.object({
  hero_count: z.number().int().optional(),
  skin_count: z.number().int().optional(),
  skin_collection: cosmeticsSchema.optional(),
  selling_point: z.string().optional(),
  commission: buyerCommissionSchema.optional(),
  title: z.string(),
  description: z.string(),
  region: z.string(),
  rank: z.string(),
  attributes: z.array(z.object({ label: z.string(), value: z.string() })),
  media_ids: z.array(z.string()),
  cover_media_id: z.string().optional(),
  /** Staff-built listing media (MEDIA202); exclusive with media_ids/cover_media_id. */
  thumbnail_id: z.string().optional(),
  picture_ids: z.array(z.string()).optional(),
  video_id: z.string().optional(),
  currency: z.string(),
  amount_minor: z.string(),
  sale_terms: z.string(),
  transfer_requirements: z.string(),
  dispute_terms: z.string(),
  acknowledgement_terms: z.string(),
  dispute_hours: z.number().int(),
  delivery_min_hours: z.number().int(),
  delivery_max_hours: z.number().int(),
});
export const publicListingSchema = z.object({
  id: z.string(),
  release_id: z.string(),
  game: z.string(),
  slug: z.string(),
  state: z.string(),
  product: productSchema,
  /** Server customer price; product.amount_minor stays the release fact. */
  price: priceViewSchema.optional(),
  price_breakdown: z
    .object({
      base_minor: z.string(),
      fee_minor: z.string(),
      total_minor: z.string(),
      discount_minor: z.string().optional(),
      discounted_base_minor: z.string().optional(),
      discounted_fee_minor: z.string().optional(),
      original_total_minor: z.string().optional(),
      saving_minor: z.string().optional(),
    })
    .optional(),
  images: z.array(
    z
      .string()
      .regex(
        /^\/api\/v1\/accounts\/[a-f0-9-]+\/images\/[0-7]\?release=[a-f0-9-]{36}$/,
      ),
  ),
  /** images[0] is the card-only thumbnail; the rest are the detail pictures. */
  thumbnail: z.boolean().optional(),
  video: publicVideoSchema.optional(),
});
export const publicListingsSchema = z.object({
  items: z.array(publicListingSchema),
  next: z.string(),
});
export const ownershipSchema = z.enum(["playora", "seller"]);
export const originSchema = z.enum(["playora", "buy_first", "consignment"]);
export const listingSchema = z.object({
  id: z.string(),
  submission_id: z.string(),
  offer_id: z.string(),
  origin: originSchema,
  ownership: ownershipSchema,
  seller_payout_confirmed: z.boolean().optional(),
  blockers: z.array(z.string()).optional(),
  /** A published row's saved draft differs from what buyers see. */
  unpublished_changes: z.boolean().optional(),
  /** Processing state of the draft's listing video (single reads and changes). */
  video: z
    .object({
      id: z.string(),
      state: z.enum([
        "pending",
        "queued",
        "ready",
        "rejected",
        "deleted",
        "missing",
      ]),
      duration_ms: z.number().int().nonnegative().default(0),
      width: z.number().int().nonnegative().default(0),
      height: z.number().int().nonnegative().default(0),
      video_codec: z.string().default(""),
      size: z.number().int().nonnegative().default(0),
    })
    .optional(),
  version: z.number().int(),
  state: z.string(),
  game: z.string(),
  slug: z.string(),
  draft: productSchema,
  release_id: z.string(),
});
export const inventorySchema = z.object({
  items: z.array(listingSchema),
  next: z.string(),
  counts: z.object({ playora: z.number().int(), seller: z.number().int() }),
});
export const secretSchema = z.object({
  version: z.number().int(),
  state: z.string(),
  expires_at: z.string().nullable(),
});
export const deliverySchema = z.object({
  active_case: z.boolean().optional(),
  form_id: z.string().optional(),
  order_id: z.string(),
  listing: publicListingSchema,
  version: z.number().int(),
  state: z.string(),
  instructions: z.string(),
  secret: secretSchema,
  delivered_at: z.string().nullable(),
  acknowledged_at: z.string().nullable(),
  dispute_until: z.string().nullable(),
});
export type SellerTerms = z.infer<typeof sellerTermsSchema>;
export type Offer = z.infer<typeof offerSchema>;
export type Product = z.infer<typeof productSchema>;
export type Listing = z.infer<typeof listingSchema>;
export type Origin = z.infer<typeof originSchema>;
export type PublicListing = z.infer<typeof publicListingSchema>;

export const agreementDefaultsSchema = z.object({
  seller_consignment: sellerTermsSchema,
  seller_buy_first: sellerTermsSchema,
  buyer: productSchema,
  shop: z.record(z.string(), z.string()),
  review_policy: z.string(),
  boost_terms: z.string(),
});
