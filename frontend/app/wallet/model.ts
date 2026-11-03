import { z } from "../validation";
import { safeCheckout } from "../payments/model";
import { money } from "../ui/price";

const minor = z.string().regex(/^\d+$/);
const signed = z.string().regex(/^-?\d+$/);
export const balanceSchema = z.object({
  available_minor: minor,
  held_minor: minor,
  frozen: z.boolean(),
});
export const walletSettings = z.object({
  version: z.number().int(),
  rate_mode: z.enum(["fixed", "floating"]),
  fee_mode: z.enum(["customer", "merchant"]),
  min_topup_minor: minor,
  min_withdraw_minor: minor,
});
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
});
export const withdrawalSchema = z.object({
  request_key: z.string(),
  id: z.string(),
  user_id: z.string(),
  claimed_by: z.string().optional(),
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
});
export const walletSchema = balanceSchema.extend({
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
export const usd = (value: string) => money("USD", value);
export const walletChanged = "playora:wallet-changed";
export function refreshWallet() {
  window.dispatchEvent(new Event(walletChanged));
}
export const uuid =
  /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
