// One-use native USD wallet and pay-agreement correctness journeys.
import { authenticated, recent, request, requireValue } from "./engine.js";
import { poolMember } from "../lib/data.js";
import { assertIsolated } from "../lib/guard.js";
import { uuid } from "../lib/ids.js";

const note = "Synthetic isolated wallet review; no real payment or work exists.";
const privateReason = "Synthetic staff-only financial evidence marker.";
function op(flow, method, path, body = null, portal = "customer", options = {}) {
  return request(flow, method, path, body, {
    portal,
    name: path.split("?")[0].replace(/\/[a-f0-9-]{36}(?=\/|$)/gu, "/{id}"),
    ...options,
  });
}
function owner() {
  authenticated("owner");
  recent();
}
function decision(pay) {
  return {
    version: pay.version,
    agreement_id: pay.agreement.id,
    refunds_digest: pay.refunds_digest ?? "",
    reason: note,
    evidence: note,
  };
}
function take(flow) {
  assertIsolated("Native wallet lifecycle");
  return requireValue(poolMember(flow, flow), "dedicated wallet fixture exists");
}
const amount = (value) => {
  requireValue(typeof value === "string" && /^\d+$/.test(value), "wallet amount is an integer string");
  const parsed = Number(value);
  requireValue(Number.isSafeInteger(parsed), "fixture wallet amount fits exact arithmetic");
  return parsed;
};

export function walletLifecycle() {
  const flow = "lifecycle_wallet",
    f = take(flow);
  authenticated("customer", f.customer);
  const before = op(flow, "GET", "/api/v1/wallet/balance");
  owner();
  const grantInput = {
    request_key: uuid(),
    amount_minor: "100",
    categories: ["boosting"],
    reason: privateReason,
    customer_message: note,
  };
  const grantPath = `/api/v1/admin/finance/wallets/${f.user_id}/grants`;
  const granted = op(flow, "POST", grantPath, grantInput, "admin");
  const repeated = op(flow, "POST", grantPath, grantInput, "admin");
  requireValue(repeated.grant.id === granted.grant.id, "grant replay preserves one grant");
  requireValue(
    amount(repeated.balance.promo_available_minor) === amount(before.promo_available_minor) + 100 &&
      repeated.balance.available_minor === before.available_minor,
    "grant adds restricted credit once without cash",
  );
  op(flow, "POST", grantPath, { ...grantInput, amount_minor: "101" }, "admin", { expect: [409] });
  authenticated("customer", f.customer);
  const receipt = op(flow, "GET", `/api/v1/wallet/grants/${granted.grant.id}`);
  requireValue(
    receipt.categories.join(",") === "boosting" && receipt.customer_message === note,
    "customer grant preserves category and public message",
  );
  const wallet = op(flow, "GET", "/api/v1/wallet");
  requireValue(
    amount(wallet.eligible_promo_by_category.boosting) === amount(before.eligible_promo_by_category.boosting) + 100 &&
      wallet.eligible_promo_by_category.shop === before.eligible_promo_by_category.shop &&
      wallet.eligible_promo_by_category.accounts === before.eligible_promo_by_category.accounts,
    "credit is eligible only for the chosen service",
  );
  const entries = op(flow, "GET", "/api/v1/wallet/activity").entries;
  const entry = requireValue(
    entries.find((row) => row.reference_id === receipt.id),
    "grant has a wallet entry",
  );
  const detail = op(flow, "GET", `/api/v1/wallet/activity/${entry.id}`);
  requireValue(!JSON.stringify(detail).includes(privateReason), "customer ledger omits private staff reason");
  recent();
  const withdrawalInput = {
    request_key: uuid(),
    amount_minor: f.withdrawal_minor,
    settings_version: wallet.settings.version,
    currency: "usdtbsc",
    network: "bsc",
    address: "0x1111111111111111111111111111111111111111",
    memo: "",
  };
  const withdrawal = op(flow, "POST", "/api/v1/wallet/withdrawals", withdrawalInput);
  requireValue(
    op(flow, "POST", "/api/v1/wallet/withdrawals", withdrawalInput).id === withdrawal.id,
    "withdrawal replay preserves one hold",
  );
  const held = op(flow, "GET", "/api/v1/wallet/balance");
  requireValue(
    amount(held.available_minor) === amount(before.available_minor) - amount(f.withdrawal_minor) &&
      amount(held.held_minor) === amount(before.held_minor) + amount(f.withdrawal_minor) &&
      held.promo_available_minor === repeated.balance.promo_available_minor,
    "withdrawal holds cash without withdrawing restricted credit",
  );
  authenticated("admin", f.staff);
  recent();
  const base = `/api/v1/admin/finance/withdrawals/${withdrawal.id}`;
  requireValue(op(flow, "POST", `${base}/claim`, {}, "admin").state === "processing", "staff claims withdrawal");
  owner();
  op(flow, "POST", `${base}/takeover`, { reason: note, reviewed: true }, "admin", { expect: [409] });
  op(flow, "POST", `/api/v1/admin/users/${f.staff_id}/suspension`, { suspended: true }, "admin", {
    expect: [204],
    parse: false,
  });
  const taken = op(flow, "POST", `${base}/takeover`, { reason: note, reviewed: true }, "admin");
  requireValue(taken.state === "processing", "owner takes over reviewed withdrawal");
  const reject = { state: "failed", transaction_hash: "", reason: note, confirm: true };
  requireValue(op(flow, "POST", `${base}/decision`, reject, "admin").state === "failed", "withdrawal rejected");
  op(flow, "POST", `${base}/decision`, reject, "admin");
  authenticated("customer", f.customer);
  const after = op(flow, "GET", "/api/v1/wallet/balance");
  requireValue(
    after.available_minor === before.available_minor &&
      after.held_minor === before.held_minor &&
      after.promo_available_minor === repeated.balance.promo_available_minor,
    "rejected withdrawal restores cash exactly once",
  );
  return true;
}

export function boosterPayLifecycle() {
  const flow = "lifecycle_booster_pay",
    f = take(flow);
  const adminPath = (id) => `/api/v1/admin/finance/booster-earnings/${id}`;
  owner();
  let pay = op(flow, "GET", adminPath(f.completed_earnings_id), null, "admin");
  const acceptedID = pay.agreement.id;
  const proposed = op(
    flow,
    "POST",
    `${adminPath(pay.id)}/proposals`,
    {
      version: pay.version,
      request_key: uuid(),
      net_minor: "400",
      terms: note,
      reason: note,
      evidence: note,
    },
    "admin",
  );
  authenticated("booster", f.booster);
  recent();
  pay = op(flow, "POST", `/api/v1/booster/earnings/${pay.id}/decline`, decision(proposed), "booster");
  requireValue(
    pay.agreement.id === acceptedID && pay.agreement.state === "accepted",
    "declined amendment restores agreed pay",
  );
  const cashBefore = op(flow, "GET", "/api/v1/booster/wallet/balance", null, "booster");
  owner();
  pay = op(flow, "GET", adminPath(pay.id), null, "admin");
  pay = op(flow, "POST", `${adminPath(pay.id)}/settlement`, decision(pay), "admin");
  pay = op(flow, "POST", `${adminPath(pay.id)}/verify-work`, decision(pay), "admin");
  requireValue(pay.release_eligible, "reviewed completed share is releasable");
  const release = decision(pay);
  pay = op(flow, "POST", `${adminPath(pay.id)}/release`, release, "admin");
  op(flow, "POST", `${adminPath(pay.id)}/release`, release, "admin");
  requireValue(pay.released?.net_minor === pay.agreement.net_minor, "released amount equals accepted net");
  authenticated("booster", f.booster);
  const cashAfter = op(flow, "GET", "/api/v1/booster/wallet/balance", null, "booster");
  requireValue(
    amount(cashAfter.available_minor) === amount(cashBefore.available_minor) + amount(pay.agreement.net_minor),
    "repeated release credits booster once",
  );

  // An accepted running order cannot have its pay replaced unilaterally.
  owner();
  let active = op(flow, "GET", adminPath(f.active_earnings_id), null, "admin");
  const finalInput = () => ({ ...decision(active), request_key: uuid(), net_minor: "200", release: true });
  const refused = op(flow, "POST", `${adminPath(active.id)}/final`, finalInput(), "admin", { expect: [409] });
  requireValue(refused.code === "pay_final_not_allowed", "running order final pay is refused");
  let work = op(flow, "GET", `/api/v1/admin/fulfillment/${f.active_id}`, null, "admin");
  op(
    flow,
    "POST",
    `/api/v1/admin/fulfillment/${f.active_id}/assign`,
    {
      version: work.version,
      order_version: work.order_version,
      assigned_id: f.replacement_id,
      reason: note,
      pay_net_minor: "500",
      pay_terms: note,
      pay_request_key: uuid(),
    },
    "admin",
  );
  active = op(flow, "GET", adminPath(active.id), null, "admin");
  requireValue(!active.current && active.agreement.state === "accepted", "former booster retains accepted agreement");
  op(flow, "POST", `${adminPath(active.id)}/final`, { ...finalInput(), net_minor: "501" }, "admin", { expect: [422] });
  const stale = op(
    flow,
    "POST",
    `${adminPath(active.id)}/final`,
    { ...finalInput(), refunds_digest: "stale" },
    "admin",
    { expect: [409] },
  );
  requireValue(stale.code === "pay_offer_changed", "stale refund review is refused");
  const final = finalInput();
  active = op(flow, "POST", `${adminPath(active.id)}/final`, final, "admin");
  const finalID = active.agreement.id;
  const again = op(flow, "POST", `${adminPath(active.id)}/final`, final, "admin");
  requireValue(
    active.final && active.released?.net_minor === "200" && again.agreement.id === finalID,
    "staff final pay is released with one immutable decision",
  );
  authenticated("booster", f.booster);
  const own = op(flow, "GET", `/api/v1/booster/earnings/${active.id}`, null, "booster");
  requireValue(
    own.final && own.agreement.reason === note && own.agreement.net_minor === "200",
    "former booster sees final pay and reason without acceptance",
  );
  requireValue(
    amount(op(flow, "GET", "/api/v1/booster/wallet/balance", null, "booster").available_minor) ===
      amount(cashAfter.available_minor) + 200,
    "final replay credits cash exactly once",
  );
  const activity = op(flow, "GET", "/api/v1/booster/wallet/activity", null, "booster").entries;
  requireValue(
    activity.filter((row) => row.reference_id === active.id && row.kind === "booster_earnings").length === 1,
    "one ledger credit exists for the final share",
  );

  const boosterWallet = op(flow, "GET", "/api/v1/booster/wallet", null, "booster");
  recent();
  const withdrawalInput = {
    request_key: uuid(),
    amount_minor: boosterWallet.settings.min_withdraw_minor,
    settings_version: boosterWallet.settings.version,
    currency: "usdtbsc",
    network: "bsc",
    address: "0x1111111111111111111111111111111111111111",
    memo: "",
  };
  requireValue(
    amount(boosterWallet.available_minor) >= amount(withdrawalInput.amount_minor),
    "earned cash covers the isolated withdrawal minimum",
  );
  const withdrawal = op(flow, "POST", "/api/v1/booster/wallet/withdrawals", withdrawalInput, "booster");
  requireValue(
    op(flow, "POST", "/api/v1/booster/wallet/withdrawals", withdrawalInput, "booster").id === withdrawal.id,
    "booster withdrawal replay keeps one hold",
  );
  const held = op(flow, "GET", "/api/v1/booster/wallet/balance", null, "booster");
  requireValue(
    amount(held.available_minor) === amount(boosterWallet.available_minor) - amount(withdrawalInput.amount_minor) &&
      amount(held.held_minor) === amount(boosterWallet.held_minor) + amount(withdrawalInput.amount_minor),
    "booster withdrawal holds only the requested cash",
  );
  owner();
  op(
    flow,
    "POST",
    `/api/v1/admin/finance/withdrawals/${withdrawal.id}/decision`,
    {
      state: "failed",
      transaction_hash: "",
      reason: note,
      confirm: true,
    },
    "admin",
  );
  authenticated("booster", f.booster);
  requireValue(
    op(flow, "GET", "/api/v1/booster/wallet/balance", null, "booster").available_minor ===
      boosterWallet.available_minor,
    "rejected booster withdrawal restores earned cash",
  );
  recent();
  for (const section of [
    "wallet_entries",
    "wallet_withdrawals",
    "booster_agreements",
    "booster_releases",
    "booster_pay_events",
  ]) {
    const exported = op(flow, "POST", "/api/v1/booster/privacy/export", { section, after: "" }, "booster");
    requireValue(
      exported.section === section &&
        exported.audit_id &&
        exported.records.length > 0 &&
        exported.records.length <= 100,
      "booster owns bounded audited wallet and pay exports",
    );
  }

  // Cancellation here is of an unaccepted offer, never an accepted obligation.
  owner();
  const order = op(flow, "GET", `/api/v1/admin/orders/${f.unassigned_id}`, null, "admin").order;
  op(
    flow,
    "POST",
    `/api/v1/admin/fulfillment/${f.unassigned_id}/assign`,
    {
      version: 0,
      order_version: order.version,
      assigned_id: f.replacement_id,
      reason: note,
      pay_net_minor: "500",
      pay_terms: note,
      pay_request_key: uuid(),
    },
    "admin",
  );
  const pending = requireValue(
    op(flow, "GET", `/api/v1/admin/finance/booster-earnings?order_id=${f.unassigned_id}`, null, "admin").earnings.find(
      (row) => row.current && row.order_id === f.unassigned_id,
    ),
    "new assignment has an offer",
  );
  const cancelled = op(flow, "POST", `${adminPath(pending.id)}/cancel`, decision(pending), "admin");
  requireValue(
    cancelled.agreement.state === "cancelled" && cancelled.released === null,
    "unaccepted offer cancels without payout",
  );
  return true;
}
