// Supplemental business lifecycles. These are ordinary application API writes,
// called only by the isolated seed runner; no DB edits or time-travel hooks.
import { randomUUID } from "node:crypto";
import { createWalletFixture } from "./wallet-fixtures.mjs";
import { prepareShopRouting } from "./shop-routing.mjs";
import { pause } from "./client.mjs";
import { fixtureText } from "./definitions.mjs";

export const lifecyclePoolNames = [
  "lifecycle_identity",
  "lifecycle_controls",
  "lifecycle_preferences",
  "lifecycle_reviews",
  "lifecycle_calendar",
  "lifecycle_booking",
  "lifecycle_cases",
  "lifecycle_privacy",
  "lifecycle_privacy_aged",
  "lifecycle_booking_aged",
  "lifecycle_case_aged",
  "lifecycle_refund",
  "lifecycle_payout",
  "lifecycle_seller_settlement",
  "lifecycle_manual_payout",
  "lifecycle_media",
  "lifecycle_video",
  "lifecycle_alerts",
  "lifecycle_shop_routing",
  "lifecycle_wallet",
  "lifecycle_booster_pay",
];
const extraIdentities = {
  lifecycle_identity: 4,
  lifecycle_video: 1,
  lifecycle_controls: 1,
  lifecycle_reviews: 1,
  lifecycle_calendar: 1,
  lifecycle_booking: 1,
  lifecycle_cases: 1,
  lifecycle_booking_aged: 4,
  lifecycle_case_aged: 1,
  lifecycle_refund: 1,
  lifecycle_seller_settlement: 1,
  lifecycle_wallet: 1,
  lifecycle_booster_pay: 2,
};
export function lifecycleIdentityBudget(name) {
  if (!lifecyclePoolNames.includes(name)) throw new Error(`Unknown lifecycle pool ${name}`);
  return extraIdentities[name] ?? 0;
}
async function waitFor(operation, predicate, label) {
  const deadline = Date.now() + 120000;
  do {
    const value = await operation();
    if (predicate(value)) return value;
    await pause(1000);
  } while (Date.now() < deadline);
  throw new Error(`Lifecycle fixture not ready: ${label}`);
}
export async function createLifecycleFixture(factory, name, customer, _booster, createIdentity) {
  lifecycleIdentityBudget(name);
  const base = { customer: customer.identity.email, user_id: customer.identity.user_id };
  const owner = factory.owner;
  if (["lifecycle_wallet", "lifecycle_booster_pay"].includes(name))
    return createWalletFixture(factory, name, customer, createIdentity);
  if (name === "lifecycle_shop_routing") return prepareShopRouting(factory);
  if (name === "lifecycle_video") {
    const submission = await factory.submission(customer, "submissions_draft");
    const other = await createIdentity("customer");
    return { ...base, submission_id: submission.id, other: other.identity.email };
  }
  if (name === "lifecycle_identity") {
    const changed = await createIdentity("customer");
    const recovery = await createIdentity("customer");
    const revoked = await createIdentity("customer");
    const unlinked = await createIdentity("customer");
    return {
      ...base,
      changed_email: changed.identity.email,
      changed_user: changed.identity.user_id,
      recovery_email: recovery.identity.email,
      recovery_user: recovery.identity.user_id,
      revoked_email: revoked.identity.email,
      revoked_user: revoked.identity.user_id,
      unlinked_email: unlinked.identity.email,
      unlinked_user: unlinked.identity.user_id,
    };
  }
  if (name === "lifecycle_controls") {
    const target = await createIdentity("admin");
    return { ...base, staff_id: target.identity.user_id, staff_email: target.identity.email };
  }
  if (name === "lifecycle_preferences") {
    const conversation = await factory.conversation(customer);
    await owner.call("POST", `/api/v1/admin/conversations/${conversation.id}/messages`, {
      request_key: randomUUID(),
      body: fixtureText,
      visibility: "public",
      attachments: [],
    });
    const notices = await waitFor(
      () => customer.call("GET", "/api/v1/me/notifications"),
      (v) => v.notifications?.length > 0,
      "real notification from staff reply",
    );
    return { ...base, notification_id: notices.notifications[0].id, conversation_id: conversation.id };
  }
  if (name === "lifecycle_alerts") {
    const alertSince = Date.now();
    const subscription = await customer.call("POST", "/api/v1/availability", {
      slug: factory.catalog.games[0].slug,
      package: "",
      variant: "",
      consent_version: "availability-v1",
      accept: true,
      account: { listing_id: "", region: "", rank: "", currency: "", max_amount_minor: 0 },
    });
    // A newly published isolated listing advances the actual inventory marker;
    // the real availability worker composes and delivers the signed sink link.
    await factory.listing(factory.catalog.games[0]);
    await waitFor(
      () => owner.call("GET", `/api/v1/admin/availability?customer=${base.user_id}`),
      (v) => v.subscriptions.some((row) => row.subscription.id === subscription.id && row.last_sent_at),
      "availability worker delivery",
    );
    return { ...base, subscription_id: subscription.id, alert_since: alertSince };
  }
  if (
    ["lifecycle_reviews", "lifecycle_booking", "lifecycle_cases", "lifecycle_case_aged", "lifecycle_refund"].includes(
      name,
    )
  ) {
    const booster = await createIdentity("booster");
    const target = name === "lifecycle_reviews" ? "completed" : name === "lifecycle_booking" ? "bookable" : "open_case";
    const work = await factory.order(customer, booster, target);
    if (name === "lifecycle_case_aged") {
      const view = await customer.call("GET", `/api/v1/cases/${work.case_id}`);
      await owner.recent();
      const decided = await owner.call("POST", `/api/v1/admin/cases/${work.case_id}/decide`, {
        version: view.case.version,
        note: fixtureText,
        message_id: "",
        outcome: "continue",
      });
      return { ...base, ...work, eligible_at: decided.appeal_until };
    }
    if (name === "lifecycle_refund") {
      const payments = await customer.call("GET", `/api/v1/orders/${work.id}/payments`);
      const receipt = payments.receipts.find((v) => v.state === "confirmed");
      if (!receipt) throw new Error("Lifecycle refund needs a verified synthetic receipt");
      return { ...base, ...work, receipt_id: receipt.id };
    }
    return { ...base, ...work };
  }
  if (name === "lifecycle_calendar") {
    const booster = await createIdentity("booster");
    return { ...base, booster: booster.identity.email, booster_id: booster.identity.user_id };
  }
  if (name === "lifecycle_booking_aged") {
    const bookings = [];
    for (let slot = 0; slot < 4; slot++) {
      const booster = await createIdentity("booster");
      const work = await factory.order(customer, booster, "bookable");
      // Customer collision checks span staff: four adjacent, non-overlapping
      // half-hour appointments fit each independently created two-hour window.
      const starts = Date.parse(work.starts_at) + slot * 30 * 60000;
      work.starts_at = new Date(starts).toISOString();
      work.ends_at = new Date(starts + 30 * 60000).toISOString();
      work.booking_input.start.local = work.starts_at.slice(0, 16);
      work.booking_input.end.local = work.ends_at.slice(0, 16);
      let booking = await customer.call("POST", `/api/v1/fulfillment/${work.id}/bookings`, work.booking_input);
      booking = await booster.call("POST", `/api/v1/booster/fulfillment/${work.id}/bookings/${booking.id}/confirm`, {
        version: booking.version,
        note: fixtureText,
      });
      if (booking.state !== "confirmed") throw new Error("Aged booking did not confirm");
      bookings.push({
        ...work,
        booking_id: booking.id,
        booking_version: booking.version,
        actor: slot < 2 ? "booster" : "owner",
        action: slot % 2 === 0 ? "attended" : "no_show",
      });
    }
    return {
      ...base,
      bookings,
      eligible_at: new Date(Math.max(...bookings.map((v) => Date.parse(v.ends_at)))).toISOString(),
    };
  }
  if (name === "lifecycle_privacy_aged") {
    await customer.recent();
    let privacy = await customer.call("POST", "/api/v1/privacy/requests", {
      policy_id: factory.catalog.privacy_policy.id,
      accept: true,
    });
    await owner.recent();
    privacy = await owner.call("POST", `/api/v1/admin/privacy/requests/${privacy.id}`, {
      version: privacy.version,
      action: "review",
      reason: fixtureText,
      policy_id: factory.catalog.privacy_policy.id,
    });
    if (privacy.state !== "reviewed" || !privacy.eligible_at)
      throw new Error("Privacy subject has an unresolved retention hold");
    // Never log this customer in again: doing so advances its audit-retention clock.
    customer.identity.freeze_for_privacy = true;
    return { ...base, request_id: privacy.id, eligible_at: privacy.eligible_at, dormant: true };
  }
  if (name === "lifecycle_seller_settlement") {
    const seller = customer,
      buyer = await createIdentity("customer");
    const sale = await factory.submission(seller, "submissions_published");
    const listing = await buyer.call("GET", `/api/v1/accounts/${sale.listing_id}`);
    const reserved = await buyer.call("POST", `/api/v1/accounts/${sale.listing_id}/reserve`, {
      request_key: randomUUID(),
      release_id: listing.release_id,
      expected_amount: listing.product.amount_minor,
      currency: "USD",
      accept_terms: true,
      terms_version: factory.cfg.marker,
    });
    await factory.checkout(buyer, reserved, true);
    const opened = await buyer.call("POST", `/api/v1/orders/${reserved.order.id}/cases`, {
      request_key: randomUUID(),
      kind: "cancellation",
      note: fixtureText,
      message_id: "",
    });
    const history = await buyer.call("GET", `/api/v1/orders/${reserved.order.id}/payments`);
    const receipt = history.receipts.find((r) => r.state === "confirmed");
    if (!receipt) throw new Error("Seller settlement requires an actual paid buyer receipt");
    await owner.recent();
    const refund = await owner.call("POST", `/api/v1/admin/cases/${opened.id}/refunds`, {
      request_key: randomUUID(),
      receipt_id: receipt.id,
      amount: receipt.amount,
      terms: fixtureText,
    });
    const decided = await owner.call("POST", `/api/v1/admin/cases/${opened.id}/decide`, {
      version: opened.version,
      outcome: "cancel",
      note: fixtureText,
      message_id: "",
    });
    const review = await owner.call("GET", `/api/v1/admin/refunds/${refund.id}/wallet-review`);
    await owner.call("POST", `/api/v1/admin/refunds/${refund.id}/approve`, {
      version: review.version,
      reason: fixtureText,
      code: "",
      refund_review_token: review.review_token,
      refund_beneficiary_id: review.beneficiary.id,
      refund_amount_minor: review.amount_minor,
      refund_cash_minor: review.cash_minor,
      refund_promo_minor: review.promo_minor,
    });
    await buyer.call("POST", `/api/v1/cases/${opened.id}/accept`, {
      version: decided.version,
      note: fixtureText,
      message_id: "",
      outcome: "",
    });
    const payouts = await waitFor(
      () => seller.call("GET", `/api/v1/submissions/${sale.id}/payouts`),
      (v) => v.transfers.length === 1,
      "refunded consignment obligation",
    );
    const transfer = payouts.transfers[0];
    const settlement = await owner.call("GET", `/api/v1/admin/finance/seller-settlements/${transfer.id}`);
    if (!settlement.may_decide) throw new Error("Buyer refund did not require seller settlement review");
    return { ...base, submission_id: sale.id, payout_id: transfer.id };
  }
  if (name === "lifecycle_payout") return { ...base, ...(await factory.submission(customer, "payouts_payable")) };
  if (name === "lifecycle_manual_payout") {
    const wallet = await customer.call("GET", "/api/v1/wallet");
    await factory.fundWallet(customer, wallet.settings.min_withdraw_minor);
    return base;
  }
  if (name === "lifecycle_media") {
    const conversation = await factory.conversation(customer);
    const media = await factory.media(customer, conversation.id);
    const pending = [];
    for (let i = 0; i < 2; i++)
      pending.push(
        await customer.call("POST", "/api/v1/media", {
          request_key: randomUUID(),
          conversation_id: conversation.id,
          visibility: "public",
          checksum: "0".repeat(64),
          size: 128,
          content_type: "image/png",
        }),
      );
    return {
      ...base,
      media_id: media.id,
      conversation_id: conversation.id,
      customer_discard_id: pending[0].id,
      admin_discard_id: pending[1].id,
    };
  }
  return base;
}
