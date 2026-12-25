import type { Session } from "../../../app/identity/api";
import { earningsSchema } from "../../../app/earnings/model";
import { transferSchema } from "../../../app/payments/cases-model";

export const ids = {
  customer: "22200000-0000-4000-8000-000000000001",
  booster: "22200000-0000-4000-8000-000000000002",
  entry: "22200000-0000-4000-8000-000000000003",
  grant: "22200000-0000-4000-8000-000000000004",
  earning: "22200000-0000-4000-8000-000000000005",
  withdrawal: "22200000-0000-4000-8000-000000000006",
};
export const date = "2026-11-03T12:00:00Z";
export function session(portal: Session["portal"]): Session {
  const role = portal === "admin" ? "owner" : portal;
  return {
    portal,
    user: {
      id:
        portal === "admin"
          ? "synthetic-owner"
          : portal === "booster"
            ? ids.booster
            : ids.customer,
      portal,
      role,
      email: portal + "@example.invalid",
      display_name:
        portal === "booster"
          ? "Mina · Booster"
          : portal === "customer"
            ? "Aria · Customer"
            : "Review owner",
      staff_alias: "Review owner",
      suspended: false,
      mfa_enabled: portal === "admin",
      notify_updates: false,
    },
    csrf_token: "x".repeat(48),
    capabilities:
      portal === "admin"
        ? ["admin", "owner"]
        : [portal === "booster" ? "booster" : "account"],
    mfa_required: false,
    google_enabled: false,
    google_linked: false,
    terms_version: "1",
    terms_url: "/terms",
  };
}
export const person = {
  id: ids.customer,
  portal: "customer",
  display_name: "Aria · Customer",
  email: "customer@example.invalid",
};
export const proPerson = {
  id: ids.booster,
  portal: "booster",
  display_name: "Mina · Booster",
  email: "booster@example.invalid",
};
export const balance = {
  available_minor: "8000",
  held_minor: "1500",
  promo_available_minor: "500",
  pending_earnings_minor: "0",
  version: 3,
  frozen: false,
  eligible_promo_by_category: { shop: "500", accounts: "500", boosting: "0" },
};
export const grant = {
  id: ids.grant,
  user_id: ids.customer,
  amount_minor: "2500",
  remaining_minor: "0",
  categories: ["shop", "accounts"],
  customer_message: "A thank-you credit for your detailed feedback.",
  created_at: date,
  expires_at: null,
};
export const activeGrant = {
  ...grant,
  id: "22200000-0000-4000-8000-000000000014",
  amount_minor: "500",
  remaining_minor: "500",
};
export const entry = {
  id: ids.entry,
  kind: "refund",
  amount_minor: "1234",
  cash_delta: "734",
  promo_delta: "500",
  held_delta: "0",
  created_at: date,
  balance_after: { cash_minor: "8000", promo_minor: "500", held_minor: "1500" },
  source: {
    kind: "order",
    id: "synthetic-order",
    title: "MLBB · Diamonds · order SYN-123",
    href: "/orders/synthetic-order?section=delivery",
  },
  description: "Staff-approved refund for failed delivery",
};
export const activity = {
  entries: [
    entry,
    {
      ...entry,
      id: "older-purchase",
      kind: "purchase",
      amount_minor: "-1234",
      cash_delta: "-734",
      promo_delta: "-500",
      description: "Shop purchase using cash and eligible credit",
      balance_after: null,
    },
  ],
  next: "older-page",
};
export const settings = {
  version: 1,
  fee_mode: "customer",
  rate_mode: "fixed",
  min_topup_minor: "1000",
  min_withdraw_minor: "1000",
};
export const topup = {
  id: "22200000-0000-4000-8000-000000000009",
  user_id: ids.customer,
  request_key: "request",
  policy_id: "wallet-policy",
  settings_version: 1,
  fee_mode: "customer",
  rate_mode: "fixed",
  amount_minor: "2000",
  state: "settled",
  checkout_url: "",
  created_at: date,
};
/** What staff decide on for a partly paid top-up (card #17). */
export const partialPayment = {
  record_id: "record-17",
  payment_id: "5000001111",
  kind: "partial",
  status: "partially_paid",
  received: "12.4",
  expected: "20",
  currency: "usdtbsc",
  network: "bsc",
  value_minor: "1240",
  creditable: true,
  arrived_at: date,
  unanswered: false,
  checked_at: date,
  credit: null,
};
export const withdrawal = {
  id: ids.withdrawal,
  user_id: ids.customer,
  request_key: "withdraw-request",
  amount_minor: "1500",
  state: "pending",
  currency: "usdtbsc",
  network: "bsc",
  address: "0x" + "ab".repeat(20),
  memo: "",
  claimed_by: "",
  transaction_hash: "",
  reason: "",
  created_at: date,
};
export const wallet = {
  ...balance,
  funding_available: true,
  funding_policy: {
    id: "wallet-policy",
    label: "Wallet funding terms",
    text: "Synthetic reviewed wallet funding agreement. Deposits fund wallet cash; purchases require a separate review.",
  },
  settings,
  routes: [
    { code: "usdtbsc", network: "bsc", label: "USDT on BNB Smart Chain" },
  ],
  entries: [],
  activity_next: "",
  grants: [activeGrant],
  topups: [
    topup,
    {
      ...topup,
      id: "22200000-0000-4000-8000-000000000017",
      state: "review",
      notice: { kind: "partial", amount_minor: "1240", credited: false },
    },
  ],
  withdrawals: [withdrawal],
};
export const accepted = {
  id: "accepted",
  revision: 1,
  state: "accepted",
  net_minor: "2500",
  terms:
    "Complete twenty ranked wins. Net pay is USD 25.00 for this work share, after staff approval and separate release.",
  reason: "Initial reviewed assignment",
  created_at: date,
  accepted_at: date,
  replaces_id: "",
};
export const proposed = {
  ...accepted,
  id: "proposal",
  revision: 3,
  state: "proposed",
  net_minor: "1000",
  terms:
    "Proposed revised scope: complete the remaining eight ranked wins for net USD 10.00.",
  reason: "Customer requested a shorter scope; review before accepting.",
  accepted_at: null,
  replaces_id: "accepted",
};
export const earnings = earningsSchema.parse({
  id: ids.earning,
  order_id: "synthetic-order",
  booster_id: ids.booster,
  booster_name: proPerson.display_name,
  game: "Mobile Legends",
  service: "Ranked wins",
  order_state: "in_progress",
  version: 4,
  current: true,
  work_approved: false,
  agreement: proposed,
  accepted_agreement: accepted,
  agreements: [proposed],
  agreements_next: 3,
  released: null,
  settlement_required: false,
  refunds_digest: "digest",
  release_eligible: false,
  release_blocks: ["agreement_not_accepted", "work_not_approved"],
  history: [],
  created_at: date,
});
export const transfer = transferSchema.parse({
  id: "synthetic-refund",
  beneficiary_id: ids.customer,
  order_id: "synthetic-order",
  case_id: "case",
  receipt_id: "receipt",
  kind: "refund",
  currency: "USD",
  network: "wallet",
  amount: "12.34",
  terms: "Approved refund restores original cash and restricted credit.",
  state: "recipient_pending",
  issue: "",
  version: 3,
  recipient: { address: "", memo: "" },
  recipient_at: null,
  approved_at: null,
  created_at: date,
  updated_at: date,
});
export const refundQuote = {
  user_id: ids.customer,
  remaining_minor: "1234",
  credited_minor: "0",
  total_refunded_minor: "0",
  refunded_cash_minor: "0",
  refunded_promo_minor: "0",
  remaining_cash_minor: "734",
  remaining_promo_minor: "500",
  financial_status: "none",
  review_token: "refund-token",
  last_refund_at: null,
};
