import { describe, expect, it } from "vitest";
import { claimMoment, momentFor, type MomentInput } from "./moment-state";

const now = Date.parse("2026-11-13T12:00:00Z");
const hour = 60 * 60 * 1000;
const at = (offset: number) => new Date(now - offset).toISOString();

// Only `action` and `created_at`: serialized events carry no `to_state` for
// payment_verified, and none at all for shop orders (orders/model.go Event).
const paidEvent = { action: "payment_verified", created_at: at(hour) };
const completedEvent = {
  action: "approve_completion",
  created_at: at(hour / 2),
};
const paidAt = at(hour - 1000);
const receipts = { status: "ready" as const, paid: [paidAt], uncertain: false };

function input(overrides: Partial<MomentInput>): MomentInput {
  return {
    kind: "package",
    state: "queued",
    createdAt: at(2 * hour),
    hasContract: true,
    paymentState: "settled",
    shopRefund: "none",
    events: [paidEvent],
    receipts,
    ...overrides,
  };
}

describe("§10.2 state mapping", () => {
  it("request received: custom, no contract, submitted", () => {
    expect(
      momentFor(
        input({
          kind: "custom",
          hasContract: false,
          state: "submitted",
          paymentState: undefined,
          events: [],
        }),
        now,
      ),
    ).toEqual({ kind: "request", recordTime: at(2 * hour) });
  });
  it.each(["needs_information", "rejected", "quoted"])(
    "no request moment while %s",
    (state) => {
      expect(
        momentFor(
          input({ kind: "custom", hasContract: false, state, events: [] }),
          now,
        ),
      ).toBeNull();
    },
  );
  it("no request moment once a contract exists", () => {
    expect(
      momentFor(
        input({ kind: "custom", state: "submitted", paymentState: "unissued" }),
        now,
      ),
    ).toBeNull();
  });
  it.each([
    "unissued",
    "invoice_pending",
    "awaiting_payment",
    "funds_detected",
  ])("order created / being checked (%s): no moment", (paymentState) => {
    expect(
      momentFor(
        input({ state: "awaiting_payment", paymentState, events: [] }),
        now,
      ),
    ).toBeNull();
  });
  it.each(["custom", "package", "account"] as const)(
    "payment confirmed for %s while queued and unassigned",
    (kind) => {
      expect(momentFor(input({ kind }), now)).toEqual({
        kind: "payment",
        // The latest paid receipt's time (§10.4), not the event's.
        recordTime: paidAt,
      });
    },
  );
  it("payment confirmed for shop only while processing and unrefunded", () => {
    expect(
      momentFor(input({ kind: "shop", shopResolution: "" }), now)?.kind,
    ).toBe("payment");
    expect(
      momentFor(input({ kind: "shop", shopResolution: "processing" }), now)
        ?.kind,
    ).toBe("payment");
    expect(
      momentFor(input({ kind: "shop", shopRefund: undefined }), now),
    ).toBeNull();
    expect(
      momentFor(input({ kind: "shop", shopRefund: "partial" }), now),
    ).toBeNull();
    expect(
      momentFor(input({ kind: "shop", shopResolution: "failed" }), now),
    ).toBeNull();
  });
  it.each(["assigned", "reassigned"])(
    "booster %s: no payment moment",
    (action) => {
      expect(
        momentFor(
          input({ events: [paidEvent, { action, created_at: at(10) }] }),
          now,
        ),
      ).toBeNull();
    },
  );
  it("no payment moment off queued (on hold for a case, in progress)", () => {
    expect(momentFor(input({ state: "on_hold" }), now)).toBeNull();
    expect(momentFor(input({ state: "in_progress" }), now)).toBeNull();
  });
  it("no payment moment before the activity has loaded or after its read fails", () => {
    expect(momentFor(input({ events: null }), now)).toBeNull();
    expect(momentFor(input({ events: [] }), now)).toBeNull();
  });
  it("completed shop: completed resolution, no refund", () => {
    const shop = input({
      kind: "shop",
      state: "completed",
      shopResolution: "completed",
      events: [paidEvent, completedEvent],
    });
    expect(momentFor(shop, now)).toEqual({
      kind: "completed",
      recordTime: completedEvent.created_at,
    });
    expect(momentFor({ ...shop, shopRefund: "full" }, now)).toBeNull();
    expect(
      momentFor({ ...shop, shopResolution: "processing" }, now),
    ).toBeNull();
  });
  it("completed boost only with the refunds-and-cases signal (D-3D-4)", () => {
    const boost = input({
      state: "completed",
      events: [paidEvent, completedEvent],
    });
    expect(momentFor(boost, now)).toBeNull();
    expect(momentFor({ ...boost, boostClear: false }, now)).toBeNull();
    expect(momentFor({ ...boost, boostClear: true }, now)?.kind).toBe(
      "completed",
    );
  });
  it("accounts never get a completed moment", () => {
    expect(
      momentFor(
        input({
          kind: "account",
          state: "completed",
          boostClear: true,
          events: [paidEvent, completedEvent],
        }),
        now,
      ),
    ).toBeNull();
  });
  it.each(["rejected", "cancelled", "expired"])(
    "ended orders (%s) get none",
    (state) => {
      expect(momentFor(input({ state }), now)).toBeNull();
    },
  );
  it("only within 24 h of the record time, and the most advanced state never falls back", () => {
    expect(
      momentFor(
        input({
          receipts: {
            status: "ready",
            paid: [at(25 * hour)],
            uncertain: false,
          },
        }),
        now,
      ),
    ).toBeNull();
    // Completed but too old: no fall-back to an older payment moment.
    expect(
      momentFor(
        input({
          kind: "shop",
          state: "completed",
          shopResolution: "completed",
          events: [paidEvent, { ...completedEvent, created_at: at(30 * hour) }],
        }),
        now,
      ),
    ).toBeNull();
  });
  it("uses the latest paid receipt and the latest completion event", () => {
    const later = at(hour / 4);
    expect(
      momentFor(
        input({
          receipts: {
            status: "ready",
            paid: [paidAt, later],
            uncertain: false,
          },
        }),
        now,
      )?.recordTime,
    ).toBe(later);
    const recompleted = { ...completedEvent, created_at: at(hour / 8) };
    expect(
      momentFor(
        input({
          kind: "shop",
          state: "completed",
          shopResolution: "completed",
          events: [paidEvent, completedEvent, recompleted],
        }),
        now,
      )?.recordTime,
    ).toBe(recompleted.created_at);
  });
  it.each([
    ["loading", { status: "loading" as const }],
    ["failed", { status: "error" as const }],
    [
      "uncertain",
      { status: "ready" as const, paid: [paidAt], uncertain: true },
    ],
    ["unpaid", { status: "ready" as const, paid: [], uncertain: false }],
    ["absent", undefined],
  ])("no payment moment while receipts are %s (§10.1)", (_label, state) => {
    expect(momentFor(input({ receipts: state }), now)).toBeNull();
  });
  it("no payment moment without the payment_verified event", () => {
    expect(
      momentFor(
        input({ events: [{ action: "created", created_at: at(3 * hour) }] }),
        now,
      ),
    ).toBeNull();
  });
});

function memory(fail?: "read" | "write" | "lost") {
  const values = new Map<string, string>();
  return {
    values,
    getItem(key: string) {
      if (fail === "read") throw new Error("blocked");
      return values.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (fail === "write") throw new Error("quota");
      if (fail !== "lost") values.set(key, value);
    },
  };
}

describe("played flag (§10.4), fail closed", () => {
  it("the first observation wins; refresh and Back find the flag", async () => {
    const store = memory();
    expect(await claimMoment("order-1", "payment", store)).toBe(true);
    expect(await claimMoment("order-1", "payment", store)).toBe(false);
    expect(await claimMoment("order-1", "completed", store)).toBe(true);
    expect(await claimMoment("order-2", "payment", store)).toBe(true);
  });
  it("stores no order id in clear", async () => {
    const store = memory();
    await claimMoment("order-secret-42", "payment", store);
    const [key] = [...store.values.keys()];
    expect(key).toMatch(/^playora\.moment\.[0-9a-f]{24}$/);
    expect(key).not.toContain("secret");
  });
  it.each(["read", "write", "lost"] as const)(
    "storage that fails on %s never plays",
    async (fail) => {
      expect(await claimMoment("order-1", "payment", memory(fail))).toBe(false);
    },
  );
  it("no storage never plays", async () => {
    expect(await claimMoment("order-1", "payment", null)).toBe(false);
  });
});
