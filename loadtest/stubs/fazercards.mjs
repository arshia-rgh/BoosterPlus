// Only the private, pinned provider server can call this implementation.
import { createHash, createHmac } from "node:crypto";

export const fazerAccount = Object.freeze({
  login: "loadtest-merchant@fixtures.invalid",
  createdAt: "2026-01-01T00:00:00.000Z",
  plan: "trial",
  planExpiresAt: "2099-01-01T00:00:00Z",
  subscriptionActive: true,
});
export const accountPin = createHash("sha256")
  .update(
    JSON.stringify(["fazercards-account-pin-v1", "https://api.fzr.cards", fazerAccount.login, fazerAccount.createdAt]),
  )
  .digest("hex");
const category = {
  category_id: "loadtest-topups",
  name: "Synthetic load-test top-ups",
  note: "Synthetic player ID only",
  imageurl: null,
};
const offer = { offer_id: "synthetic-86", name: "Synthetic 86 diamonds", price_usd: "2.00" };
const fields = [{ key: "player_id", label: "Player ID", type: "text", required: true }];

const mlbbCategory = {
  category_id: "mobile_legends_indonesia",
  name: "Synthetic MLBB Indonesia",
  note: "Region: ID\nMobile Legends top-up.\nEnter your Player ID and Server ID before placing the order.\nDiamonds are delivered directly to your account after the order is placed.",
  imageurl: null,
};
const secondMLBB = { offer_id: "156_16_diamonds", name: "156 + 16 Diamonds", price_usd: "2.00" };
const catalog = new Map([
  [category.category_id, { category, offer, fields }],
  [
    mlbbCategory.category_id,
    {
      category: mlbbCategory,
      offer: { offer_id: "78_8_diamonds", name: "78 + 8 Diamonds", price_usd: "2.00" },
      fields: [...fields, { key: "server_id", label: "Server ID", type: "text", required: true }],
    },
  ],
]);
function update(row, status) {
  if (!["created", "processing"].includes(row.status) || !["processing", "completed", "failed"].includes(status))
    throw new Error("Invalid synthetic order transition");
  const at = new Date().toISOString();
  return {
    ...row,
    status,
    fail_reason: status === "failed" ? "Synthetic delivery failed" : null,
    completed_at: status === "completed" ? at : null,
    status_history: [...row.status_history, { status, at }],
  };
}
export function fazerProvider({ state, persistence, env, json, bad, same, body, id, count, save }) {
  function order(providerID) {
    return state.orders[providerID]?.native;
  }
  return {
    async control(req, res, url) {
      const match = /^\/__control\/orders\/(ord-\d+)(\/signal)?$/.exec(url.pathname);
      if (!match || req.method !== "POST") return bad(res, 404);
      const row = order(match[1]);
      if (!row) return bad(res, 404);
      const b = await body(req);
      if (match[2]) {
        if (Object.keys(b).some((k) => k !== "bad_signature") || typeof b.bad_signature !== "boolean") return bad(res);
        // The timestamp and event ID are stable for the same transition, so a replay is exact.
        const raw_body = JSON.stringify({
          event: "order.status_changed",
          event_id: "event-" + row.id + "-" + row.status,
          timestamp: row.status_history.at(-1).at,
          data: { order_id: row.id, type: "topup", status: row.status },
        });
        const signature =
          "sha256=" +
          (b.bad_signature
            ? "0".repeat(64)
            : createHmac("sha256", env.LT_FAZERCARDS_WEBHOOK_SECRET).update(raw_body).digest("hex"));
        return json(res, 200, { marker: state.marker, raw_body, signature });
      }
      if (Object.keys(b).length !== 1 || !["completed", "failed"].includes(b.status)) return bad(res);
      persistence.put("orders", row.id, { ...state.orders[row.id], native: update(row, b.status) });
      save();
      return json(res, 200, { marker: state.marker, id: row.id, status: b.status });
    },
    async provider(req, res, url) {
      if (!same(req.headers["x-api-key"], env.LT_FAZERCARDS_API_KEY)) return bad(res, 401);
      const route = url.pathname.replace(/^\/api\/v2(?=\/)/, "");
      if (route === url.pathname) return bad(res, 404);
      const ok = (v) => json(res, 200, { ok: true, ...v });
      if (req.method === "GET") {
        if (route === "/me") return ok(fazerAccount);
        if (route === "/subscription") return ok({ ...fazerAccount, planAutoRenew: false, currency: "USD" });
        if (route === "/balance") return ok({ currency: "USD", balance: "1000000.00" });
        if (route === "/topups" || route === "/giftcards") {
          const items = route === "/topups" ? [category, mlbbCategory] : [];
          return ok({
            kind: items.length ? "topup" : "gift_card",
            items,
            meta: { total: items.length, limit: 500, next_cursor: null, has_more: false },
          });
        }
        if (route === "/topups/offers") {
          const item = catalog.get(url.searchParams.get("category_id"));
          if (!item) return bad(res, 404);
          if (state.config.catalog_unavailable) return bad(res, 503);
          return ok({
            ...item.category,
            kind: "topup",
            fields: item.fields,
            offers: item.category === mlbbCategory ? [item.offer, secondMLBB] : [item.offer],
          });
        }
        if (route === "/orders") {
          const page = Number(url.searchParams.get("page")),
            limit = Number(url.searchParams.get("limit"));
          if (
            !Number.isInteger(page) ||
            page < 1 ||
            page > 10000 ||
            !Number.isInteger(limit) ||
            limit < 1 ||
            limit > 100
          )
            return bad(res);
          return ok({
            items: persistence
              .orderPage((page - 1) * limit)
              .slice(0, limit)
              .map((r) => r.native),
            page,
            limit,
            total: persistence.stats().orders,
          });
        }
        const found = /^\/orders\/(ord-\d+)$/.exec(route);
        if (found && order(found[1])) {
          const stored = state.orders[found[1]];
          count("read:" + stored.externalId);
          save();
          return ok({ order: stored.native });
        }
        return bad(res, 404);
      }
      if (req.method !== "POST" || route !== "/topups/order") return bad(res, 404);
      const reference = req.headers["idempotency-key"];
      if (!/^[a-f0-9-]{36}$/.test(reference ?? "")) return bad(res);
      // Record even rejected creates. Order counts alone conceal funding errors or duplicate requests.
      count("create:" + reference);
      save();
      if (state.counters["create:" + reference] !== 1) return bad(res, 409);
      const b = await body(req);
      const item = catalog.get(b?.category_id);
      const selected = item?.category === mlbbCategory && b.offer_id === secondMLBB.offer_id ? secondMLBB : item?.offer;
      if (
        !item ||
        Object.keys(b).sort().join(",") !== "category_id,fields,offer_id" ||
        b.offer_id !== selected.offer_id ||
        !b.fields ||
        Object.keys(b.fields).sort().join(",") !==
          item.fields
            .map((f) => f.key)
            .sort()
            .join(",") ||
        !Object.values(b.fields).every((v) => typeof v === "string" && /^synthetic-[A-Za-z0-9-]{1,100}$/.test(v))
      )
        return bad(res);
      if (state.config.order_failure === "funding") return bad(res, 402);
      if (state.config.order_failure === "unavailable") return bad(res, 503);
      const orderID = "ord-" + id(),
        at = new Date().toISOString();
      const status =
        state.config.order_status === "pending" ? "processing" : (state.config.order_status ?? "completed");
      const row = update(
        {
          id: orderID,
          kind: "topup",
          category_id: item.category.category_id,
          offer_id: selected.offer_id,
          fields: b.fields,
          price_usd: selected.price_usd,
          total_usd: selected.price_usd,
          status: "created",
          created_at: at,
          status_history: [{ status: "created", at }],
        },
        status,
      );
      persistence.put("orders", orderID, { externalId: reference, native: row });
      count("order:" + reference);
      save();
      if (state.config.order_failure === "timeout_after_create") {
        req.socket.destroy();
        return;
      }
      return ok({ order: row });
    },
  };
}
