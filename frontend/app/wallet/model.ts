import type { Translator } from "../i18n/runtime";
const copy = (t: Translator | undefined, key: string, value: string) =>
  t ? t(key, { defaultValue: value }) : value;
import { z } from "../validation";
import { safeCheckout } from "../payments/model";
import type { Locale } from "../i18n/locale";
import { createFormatters } from "../i18n/format";

const minor = z.string().regex(/^\d+$/);
const signed = z.string().regex(/^-?\d+$/);
export const balanceSchema = z.object({
  available_minor: minor,
  held_minor: minor,
  frozen: z.boolean(),
  promo_available_minor: minor.default("0"),
  pending_earnings_minor: minor.default("0"),
  version: z.number().int().default(1),
  eligible_promo_by_category: z
    .object({ shop: minor, accounts: minor, boosting: minor })
    .default({ shop: "0", accounts: "0", boosting: "0" }),
});
/** Staff only (#1076): how an order that used spending credit was paid. */
export const creditFundingSchema = z.object({
  credit_minor: minor,
  cash_minor: minor,
  total_minor: minor,
  approval: z
    .object({ name: z.string(), reason: z.string(), at: z.string() })
    .optional(),
});
export type CreditFunding = z.infer<typeof creditFundingSchema>;
export const walletSourceSchema = z.object({
  kind: z.string(),
  id: z.string(),
  title: z.string(),
  href: z.string(),
});
export const walletEntrySchema = z.object({
  sources: z
    .array(
      z.object({
        grant_id: z.string(),
        amount_minor: signed,
        categories: z.array(z.enum(["shop", "accounts", "boosting"])),
        customer_message: z.string(),
        href: z.string(),
      }),
    )
    .optional(),
  id: z.string(),
  kind: z.string(),
  amount_minor: signed,
  cash_delta: signed,
  promo_delta: signed,
  held_delta: signed,
  created_at: z.string(),
  balance_after: z
    .object({ cash_minor: minor, promo_minor: minor, held_minor: minor })
    .nullable(),
  source: walletSourceSchema,
  description: z.string(),
});
export const walletActivitySchema = z.object({
  entries: z.array(walletEntrySchema),
  next: z.string(),
});
export const walletFundingSchema = z.object({
  shortfall_minor: minor,
  frozen: z.boolean(),
  contract_id: z.string(),
  policy_id: z.string(),
  category: z.enum(["shop", "accounts", "boosting"]),
  total_minor: minor,
  cash_minor: minor,
  promo_minor: minor,
  eligible_promo_minor: minor,
  wallet_version: z.number().int(),
  funding_token: z.string(),
  expires_at: z.string(),
  sufficient: z.boolean(),
});
export type WalletEntry = z.infer<typeof walletEntrySchema>;
export type WalletBalance = z.infer<typeof balanceSchema>;
export const grantSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  amount_minor: minor,
  remaining_minor: minor,
  categories: z.array(z.enum(["shop", "accounts", "boosting"])),
  customer_message: z.string(),
  created_at: z.string(),
  expires_at: z.null(),
});
export const walletPersonSchema = z.object({
  id: z.string(),
  portal: z.enum(["customer", "booster"]),
  display_name: z.string(),
  email: z.string(),
});
export const walletSettings = z.object({
  version: z.number().int(),
  rate_mode: z.enum(["fixed", "floating"]),
  fee_mode: z.enum(["customer", "merchant"]),
  min_topup_minor: minor,
  min_withdraw_minor: minor,
  // The owner's last save (#570); null until the first save after migration 66.
  updated_at: z.iso.datetime({ offset: true }).nullable().default(null),
});
export const topupKind = z.enum([
  "partial",
  "late",
  "overpaid",
  "extra_partial",
  "extra_full",
  "full",
  "unknown",
  "refunded",
  "refunded_unpaid",
  "taken_back",
  "too_small",
]);
export const topupSchema = z.object({
  policy_id: z.string(),
  settings_version: z.number().int(),
  rate_mode: z.enum(["fixed", "floating"]),
  fee_mode: z.enum(["merchant", "customer"]),
  request_key: z.string(),
  id: z.string(),
  amount_minor: minor,
  state: z.string(),
  checkout_url: z.string().refine(safeCheckout).optional(),
  created_at: z.string(),
  notice: z
    .object({
      kind: topupKind,
      amount_minor: z.union([minor, z.literal("")]),
      credited: z.boolean(),
      short: z.boolean().default(false),
    })
    .optional(),
});
const staffDecision = z.object({
  amount_minor: minor,
  staff: z.string(),
  reason: z.string(),
  created_at: z.string(),
});
const topupPaymentSchema = z.object({
  record_id: z.string(),
  payment_id: z.string(),
  kind: topupKind,
  status: z.string(),
  received: z.string(),
  expected: z.string(),
  currency: z.string(),
  network: z.string(),
  value_minor: z.union([minor, z.literal("")]),
  creditable: z.boolean(),
  arrived_at: z.string().nullable(),
  checked_at: z.string(),
  unanswered: z.boolean(),
  credit: staffDecision.nullable(),
  missing_minor: z.union([minor, z.literal("")]).default(""),
  taken_back: staffDecision.nullable().default(null),
});
export const depositsSchema = z.object({
  topups: z.array(
    topupSchema.omit({ checkout_url: true, notice: true }).extend({
      user_id: z.string(),
      person: walletPersonSchema,
      credited_minor: minor.default("0"),
      payments: z.array(topupPaymentSchema).default([]),
    }),
  ),
  next: z.string(),
});
export type TopupPayment = z.infer<typeof topupPaymentSchema>;
export type Deposit = z.infer<typeof depositsSchema>["topups"][number];
export const withdrawalSchema = z.object({
  person: walletPersonSchema.optional(),
  request_key: z.string(),
  id: z.string(),
  user_id: z.string(),
  claimed_by: z.string().optional(),
  claimed_by_name: z.string().optional(),
  amount_minor: minor,
  state: z.string(),
  currency: z.string(),
  network: z.string(),
  address: z.string(),
  memo: z.string().optional(),
  transaction_hash: z.string().optional(),
  sent_at: z.string().nullish(),
  reason: z.string().optional(),
  created_at: z.string(),
  paused: z
    .object({ refunds: z.number().int(), amount_minor: minor })
    .optional(),
  paused_record: z
    .object({ reason: z.string(), staff: z.string(), created_at: z.string() })
    .optional(),
});
/** A credited top-up payment that was refunded and is still to be taken back. */
export const staffRefundSchema = z.object({
  record_id: z.string(),
  topup_id: z.string(),
  amount_minor: minor,
  missing_minor: minor,
  paused_at: z.string().nullable(),
  other_pause: z.boolean(),
});
export type StaffRefund = z.infer<typeof staffRefundSchema>;
export const walletSchema = balanceSchema.extend({
  refunds: z
    .object({ amounts_minor: z.array(minor).min(1), missing_minor: minor })
    .nullable()
    .default(null),
  grants: z.array(grantSchema).default([]),
  activity_next: z.string().default(""),
  funding_available: z.boolean().default(false),
  funding_policy: z
    .object({ id: z.string(), label: z.string(), text: z.string() })
    .nullable()
    .default(null),
  settings: walletSettings,
  routes: z.array(
    z.object({ code: z.string(), network: z.string(), label: z.string() }),
  ),
  entries: z.array(
    z.object({
      kind: z.string(),
      reference_id: z.string(),
      available_delta: signed,
      held_delta: signed,
      created_at: z.string(),
    }),
  ),
  withdrawals: z.array(withdrawalSchema),
  topups: z.array(topupSchema),
});
export type Wallet = z.infer<typeof walletSchema>;
export type Topup = z.infer<typeof topupSchema>;
export type Withdrawal = z.infer<typeof withdrawalSchema>;
export type WalletSettings = z.infer<typeof walletSettings>;
export const usd = (value: string, locale: Locale = "en") =>
  createFormatters(locale).formatMoney(value, "USD");
export const walletChanged = "playora:wallet-changed";
export function creditCategoryLabel(category: string, t?: Translator) {
  switch (category) {
    case "shop":
      return copy(t, "wallet:model.shop", "Shop");
    case "accounts":
      return copy(t, "wallet:model.accounts", "Accounts");
    case "boosting":
      return copy(t, "wallet:model.boosting", "Boosting");
    default:
      return copy(t, "wallet:model.unknownCategory", "Unknown category");
  }
}
export function refreshWallet() {
  window.dispatchEvent(new Event(walletChanged));
}
export const uuid =
  /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
