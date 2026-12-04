import { describe, expect, it } from "vitest";
import { eventsSchema, type Detail } from "./model";
import { historySchema } from "../payments/model";
import { summarizeReceipts } from "./moment-slot";
import { momentInput } from "./moment-signals";
import { momentFor } from "../scenes/moment-state";

/*
 * Serialized responses copied in shape from the backend serializers
 * (read-only): orders/model.go `Event` (from_state/to_state are omitempty and
 * only set when orderstate.Replay settles a custom/package change — never for
 * payment_verified, never for shop orders) and payments/model.go `History` /
 * `Receipt` (a wallet payment is receipted "confirmed" on network "wallet",
 * payments/wallet_checkout.go). Every fixture is parsed by the real client
 * schema before use.
 */
const now = Date.parse("2026-11-13T12:00:00Z");

const packageEvents = eventsSchema.parse({
  events: [
    {
      id: "evt-1",
      version: 1,
      action: "created",
      message: "Order created.",
      actor_role: "customer",
      actor_kind: "customer",
      actor_label: "Customer",
      created_at: "2026-11-13T10:58:12.418Z",
    },
    {
      id: "evt-2",
      version: 2,
      action: "payment_verified",
      message: "Your PLAYORA wallet paid for this order.",
      actor_role: "system",
      actor_kind: "system",
      actor_label: "PLAYORA",
      created_at: "2026-11-13T11:00:03.902Z",
    },
  ],
});

const assignedEvent = {
  id: "evt-3",
  version: 3,
  action: "assigned",
  message: "A booster was assigned.",
  actor_role: "admin",
  actor_kind: "support",
  actor_label: "PLAYORA support",
  created_at: "2026-11-13T11:20:00.000Z",
};

const shopEvents = eventsSchema.parse({
  events: [
    {
      id: "evt-s1",
      version: 1,
      action: "created",
      message: "Order created.",
      actor_role: "customer",
      actor_kind: "customer",
      actor_label: "Customer",
      created_at: "2026-11-13T10:40:00.000Z",
    },
    {
      id: "evt-s2",
      version: 2,
      action: "payment_verified",
      message: "Your PLAYORA wallet paid for this order.",
      actor_role: "system",
      actor_kind: "system",
      actor_label: "PLAYORA",
      created_at: "2026-11-13T10:41:10.000Z",
    },
    {
      id: "evt-s3",
      version: 3,
      action: "shop_delivery_processing",
      message:
        "Your delivery is processing. You don’t need to pay or order again.",
      actor_role: "system",
      actor_kind: "system",
      actor_label: "PLAYORA",
      created_at: "2026-11-13T10:44:00.000Z",
    },
    {
      // The customer view keeps the action and rewords the message
      // (orders/store.go Events); shop events never carry to_state.
      id: "evt-s4",
      version: 4,
      action: "approve_completion",
      message: "Your delivery is complete.",
      actor_role: "system",
      actor_kind: "system",
      actor_label: "PLAYORA",
      created_at: "2026-11-13T11:30:00.000Z",
    },
  ],
});

const walletAttempt = {
  native_checkout: false,
  instruction_status: "not_applicable",
  deposit: null,
  id: "pay-1",
  order_id: "order-1",
  state: "settled",
  issue: "",
  currency: "USD",
  amount_minor: "2500",
  route: {
    selection: "wallet",
    label: "PLAYORA wallet",
    code: "usd",
    network: "wallet",
  },
  policy: {
    id: "policy-3",
    data: {
      method: "wallet",
      remedies: null,
      label: "Payment policy",
      text: "Payments are made from your PLAYORA wallet.",
      currencies: ["USD"],
      routes: [],
      fee_mode: "customer",
      rate_mode: "fixed",
      window_minutes: 30,
    },
  },
  checkout_url: "",
  created_at: "2026-11-13T11:00:02.000Z",
  expires_at: "2026-11-13T11:30:02.000Z",
};

const confirmedReceipt = {
  wallet_funding: { cash_minor: "2500", promo_minor: "0", entry_id: "w-9" },
  id: "rcpt-1",
  state: "confirmed",
  currency: "USD",
  network: "wallet",
  amount: "25.00",
  allocated_currency: "USD",
  allocated_minor: "2500",
  created_at: "2026-11-13T11:00:03.877Z",
};

const history = (receipts: unknown[], attempts: unknown[] = [walletAttempt]) =>
  historySchema.parse({
    server_time: "2026-11-13T12:00:00.000Z",
    enabled: true,
    policy: null,
    attempts,
    receipts,
  });

function detail(
  kind: "package" | "shop",
  state: string,
  extra: Record<string, unknown> = {},
): Detail {
  // momentInput reads only order and contract; the rest of Detail is unused.
  return {
    order: {
      id: "order-1",
      version: 4,
      kind,
      state,
      created_at: "2026-11-13T10:40:00.000Z",
      ...extra,
    },
    contract: { id: "contract-1", payment_state: "settled" },
  } as unknown as Detail;
}

describe("moments from serialized responses", () => {
  it("payment: real events (no to_state) plus the loaded, confirmed receipt", () => {
    const receipts = summarizeReceipts({
      data: history([confirmedReceipt]),
      error: null,
    });
    expect(receipts).toEqual({
      status: "ready",
      paid: [confirmedReceipt.created_at],
      uncertain: false,
    });
    expect(
      momentFor(
        momentInput(
          detail("package", "queued"),
          packageEvents.events,
          false,
          receipts,
        ),
        now,
      ),
    ).toEqual({ kind: "payment", recordTime: confirmedReceipt.created_at });
  });
  it("payment: an assignment event ends it", () => {
    const events = eventsSchema.parse({
      events: [...packageEvents.events, assignedEvent],
    }).events;
    const receipts = summarizeReceipts({
      data: history([confirmedReceipt]),
      error: null,
    });
    expect(
      momentFor(
        momentInput(detail("package", "queued"), events, false, receipts),
        now,
      ),
    ).toBeNull();
  });
  it("receipts loading, failed, being checked or not yet receipted keep it off", () => {
    expect(summarizeReceipts(null)).toEqual({ status: "loading" });
    expect(summarizeReceipts({ data: null, error: null })).toEqual({
      status: "loading",
    });
    expect(summarizeReceipts({ data: null, error: new Error("x") })).toEqual({
      status: "error",
    });
    const checking = summarizeReceipts({
      data: history([{ ...confirmedReceipt, state: "detected" }]),
      error: null,
    });
    expect(checking).toMatchObject({
      status: "ready",
      uncertain: true,
      paid: [],
    });
    const unreceipted = summarizeReceipts({ data: history([]), error: null });
    expect(unreceipted).toMatchObject({ status: "ready", uncertain: true });
    for (const receipts of [
      checking,
      unreceipted,
      { status: "loading" as const },
    ])
      expect(
        momentFor(
          momentInput(
            detail("package", "queued"),
            packageEvents.events,
            false,
            receipts,
          ),
          now,
        ),
      ).toBeNull();
  });
  it("shop completion: approve_completion with no to_state", () => {
    expect(
      momentFor(
        momentInput(
          detail("shop", "completed", {
            shop_resolution: "completed",
            shop_refund: {
              status: "none",
              refunded_minor: "0",
              cash_minor: "0",
              promo_minor: "0",
            },
          }),
          shopEvents.events,
          false,
        ),
        now,
      ),
    ).toEqual({ kind: "completed", recordTime: "2026-11-13T11:30:00.000Z" });
  });
  it("the projection keeps only action and created_at", () => {
    const input = momentInput(
      detail("package", "queued"),
      packageEvents.events,
      false,
    );
    expect(Object.keys(input.events?.[0] ?? {}).sort()).toEqual([
      "action",
      "created_at",
    ]);
  });
});
