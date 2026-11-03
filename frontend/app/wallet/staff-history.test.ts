import { expect, it } from "vitest";
import { staffActivitySchema } from "./staff-history";
it("accepts a mixed ledger whose historical and ordinary entries omit staff metadata", () => {
  const entry = {
    id: "old",
    kind: "topup",
    amount_minor: "1000",
    cash_delta: "1000",
    promo_delta: "0",
    held_delta: "0",
    created_at: "2026-11-03T12:00:00Z",
    balance_after: null,
    source: {
      kind: "topup",
      id: "topup",
      title: "Wallet deposit",
      href: "/admin/finance?view=deposits&topup=topup",
    },
    description: "Confirmed wallet deposit",
    person: {
      id: "customer",
      portal: "customer",
      display_name: "Customer",
      email: "customer@example.invalid",
    },
  };
  const page = staffActivitySchema.parse({
    entries: [
      entry,
      {
        ...entry,
        id: "new",
        kind: "grant",
        actor_id: "owner",
        reason: "Reviewed goodwill spending credit.",
      },
    ],
    next: "",
  });
  expect(page.entries[0]?.actor_id).toBe("");
  expect(page.entries[0]?.reason).toBe("");
  expect(page.entries[1]?.actor_id).toBe("owner");
});
