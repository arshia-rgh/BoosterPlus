// Dedicated one-use fixtures for supplemental business branches. No direct
// database writes, synthetic timestamps, app test hooks or external providers.
import { randomUUID, createHash } from "node:crypto";
import { pause, request, stub } from "./client.mjs";
import { makePNG } from "./gen-images.mjs";
import { fixtureText } from "./definitions.mjs";

export const extendedPoolNames = [
  "extended_fulfillment",
  "extended_submissions",
  "extended_manual_shop",
  "extended_supplier_access",
  "extended_chat_forms",
  "extended_admin_case",
];
export function extendedIdentityBudget(name) {
  if (!extendedPoolNames.includes(name)) throw new Error("Unknown extended fixture pool");
  return ["extended_fulfillment", "extended_manual_shop", "extended_admin_case"].includes(name) ? 1 : 0;
}
const future = (hours) => new Date(Date.now() + hours * 3600000).toISOString();
async function wait(operation, predicate) {
  const until = Date.now() + 120000;
  do {
    const value = await operation();
    if (predicate(value)) return value;
    await pause(1000);
  } while (Date.now() < until);
  throw new Error("Extended fixture worker deadline exceeded");
}
async function unboundProof(factory, conversation) {
  const owner = factory.owner,
    bytes = makePNG(128, 128),
    base = "/api/v1/admin/media";
  const file = await owner.call("POST", base, {
    request_key: randomUUID(),
    conversation_id: conversation,
    visibility: "public",
    checksum: createHash("sha256").update(bytes).digest("hex"),
    size: bytes.length,
    content_type: "image/png",
  });
  await request(factory.cfg, owner.origin + base + "/" + file.id + "/bytes", {
    method: "PUT",
    body: bytes,
    expect: [204],
    localAddress: owner.identity.client_ip,
    headers: {
      "content-type": "application/octet-stream",
      origin: owner.origin,
      "x-csrf-token": owner.csrf,
      cookie: [...owner.cookies].map(([key, value]) => key + "=" + value).join("; "),
    },
  });
  await owner.call("POST", base + "/" + file.id + "/finalize");
  await wait(
    () => owner.call("GET", base + "/" + file.id),
    (row) => row.state === "ready",
  );
  return file.id;
}
async function supplierOrder(factory, customer, product, pending = false) {
  const base = "/api/v1/games/" + product.game + "/shop/" + product.id;
  const quote = await customer.call("POST", base + "/quote", { release_id: product.release_id, quantity: "1" });
  const reserved = await customer.call("POST", base + "/supplier-reserve", {
    request_key: randomUUID(),
    quote_id: quote.id,
    expected_amount: quote.amount_minor,
    terms_version: factory.cfg.marker,
    accept_terms: true,
    recipient: product.recipient,
  });
  if (pending) await stub(factory.cfg, "nexus", "/__control/config", { order_status: "pending" });
  try {
    await factory.checkout(customer, await customer.call("GET", "/api/v1/orders/" + reserved.order_id), true);
    await wait(
      () => factory.owner.call("GET", "/api/v1/admin/orders/" + reserved.order_id + "/shop/supplier"),
      (row) => row.state === (pending ? "pending" : "completed"),
    );
  } finally {
    if (pending) await stub(factory.cfg, "nexus", "/__control/config", { order_status: "completed" });
  }
  return reserved.order_id;
}
export async function createExtendedFixture(factory, name, customer, createIdentity) {
  extendedIdentityBudget(name);
  if (process.env.LT_MODE !== "isolated" || process.env.LT_ALLOW_ISOLATED_WRITES !== "1")
    throw new Error("Extended fixture preparation requires explicit isolated writes");
  const owner = factory.owner;
  const base = { customer: customer.identity.email, operator: owner.identity.email };
  if (name === "extended_fulfillment" || name === "extended_admin_case") {
    const booster = await createIdentity("booster");
    return {
      ...base,
      ...(await factory.order(customer, booster, name === "extended_fulfillment" ? "assigned" : "case_eligible")),
    };
  }
  if (name === "extended_submissions") {
    const withdraw = await factory.submission(customer, "submissions_submitted");
    const review = await factory.submission(customer, "submissions_submitted");
    const sale = await factory.submission(customer, "submissions_offered");
    await customer.recent();
    await customer.call("POST", "/api/v1/seller-offers/" + sale.offer_id + "/accept", {
      version: sale.offer_version,
      accept: true,
      note: fixtureText,
    });
    await customer.call("POST", "/api/v1/seller-offers/" + sale.offer_id + "/secret", {
      version: 0,
      request_key: randomUUID(),
      value: Buffer.from("Synthetic extended seller access; not a real account").toString("base64"),
      expires_at: future(72),
    });
    return { ...base, withdraw_id: withdraw.id, review_id: review.id, offer_id: sale.offer_id };
  }
  if (name === "extended_manual_shop") {
    const staff = await createIdentity("admin");
    const order = await factory.pool("shop_recipient_pending", customer, null);
    await factory.checkout(customer, await customer.call("GET", "/api/v1/orders/" + order.id), true);
    const conversation = await customer.call("POST", "/api/v1/conversations", {
      request_key: randomUUID(),
      kind: "order",
      order_id: order.id,
      subject: "Synthetic manual delivery",
      slug: factory.catalog.games[0].slug,
    });
    const conversationID = conversation.id;
    if (!conversationID) throw new Error("Order conversation identity missing");
    return {
      ...base,
      id: order.id,
      claimant: staff.identity.email,
      claimant_id: staff.identity.user_id,
      conversation_id: conversationID,
      proof_media_id: await unboundProof(factory, conversationID),
    };
  }
  if (name === "extended_supplier_access") {
    if (process.env.LT_ISOLATED_EXCLUSIVE_WORKERS !== "1")
      throw new Error("Supplier fixture fault window needs LT_ISOLATED_EXCLUSIVE_WORKERS=1");
    const product = await factory.supplierProduct(false, "code");
    const completed = await supplierOrder(factory, customer, product);
    const pending = await supplierOrder(factory, customer, factory.catalog.supplier_price, true);
    return { ...base, completed_id: completed, pending_id: pending };
  }
  if (name === "extended_chat_forms") {
    const conversation = await factory.conversation(customer);
    await owner.recent();
    const form = await owner.call("POST", "/api/v1/admin/conversations/" + conversation.id + "/forms", {
      request_key: randomUUID(),
      mode: "request",
      purpose: "information",
      recipient: "customer",
      share_with_booster: false,
      title: "Synthetic protected information",
      description: fixtureText,
      fields: [{ key: "fixture_secret", label: "Synthetic fixture value", kind: "text", required: true, secure: true }],
      expires_at: future(72),
    });
    return { ...base, conversation_id: conversation.id, form_id: form.id };
  }
  throw new Error("Extended fixture implementation missing");
}
