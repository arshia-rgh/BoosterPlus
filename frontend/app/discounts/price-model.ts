import { z } from "../validation";

/** Customer-safe discount facts; every amount is computed by the server. */
export const publicDiscountSchema = z.object({
  percent_off: z.number().int().min(0).max(99),
  amount_off_minor: z.string().regex(/^[1-9][0-9]{0,11}$/),
  ends_at: z.string().optional(),
  token: z.string().max(120),
});
export const priceViewSchema = z.object({
  currency: z.string(),
  amount_minor: z.string().regex(/^[1-9][0-9]{0,11}$/),
  original_minor: z
    .string()
    .regex(/^[1-9][0-9]{0,11}$/)
    .optional(),
  discount: publicDiscountSchema.optional(),
});
/** Discount captured in a contract; staff-only fields are absent for customers. */
export const priceAdjustmentSchema = z.object({
  source: z.enum(["staff", "seller"]).optional(),
  discount_id: z.string().optional(),
  discount_version: z.number().int().optional(),
  percent_off: z.number().int(),
  original_minor: z.string(),
  amount_off_minor: z.string(),
  floor_reason: z.string().optional(),
});
export const discountLockSchema = z.object({
  discount_id: z.string(),
  version: z.number().int(),
  percent: z.number().int(),
  recorded_at: z.string(),
  until: z.string(),
});
export const serviceSaleSchema = z.object({
  percent_off: z.number().int(),
  ends_at: z.string().optional(),
});
export type PriceAdjustment = z.infer<typeof priceAdjustmentSchema>;
export type DiscountLock = z.infer<typeof discountLockSchema>;
export type ServiceSale = z.infer<typeof serviceSaleSchema>;
