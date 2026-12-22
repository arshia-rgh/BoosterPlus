import { expect, it } from "vitest";
import {
  financeDocumentTitle,
  financeTitle,
  financeViewLink,
} from "./finance-views";

it("names the h1 by the view and adds Finance only to the document title", () => {
  expect(financeTitle(undefined)).toBe("Finance");
  expect(financeTitle("withdrawals")).toBe("Withdrawals");
  expect(financeDocumentTitle("withdrawals")).toBe("Withdrawals · Finance");
  // Refunds has its own sidebar module, so it stands alone.
  expect(financeTitle("cases")).toBe("Refunds");
  expect(financeDocumentTitle("cases")).toBe("Refunds");
  expect(financeTitle("unknown")).toBe("Finance");
  expect(financeDocumentTitle(undefined)).toBe("Finance");
});

it("keeps the payout page, and only that, in links between views", () => {
  const params = new URLSearchParams({ payoutAfter: "p50", after: "a1" });
  expect(financeViewLink("reconcile", params)).toBe(
    "/admin/finance/reconcile?payoutAfter=p50",
  );
  expect(
    financeViewLink("reconcile", params, {
      direction: "outgoing",
      reference: "62",
    }),
  ).toBe(
    "/admin/finance/reconcile?payoutAfter=p50&direction=outgoing&reference=62",
  );
  expect(financeViewLink("deposits", new URLSearchParams())).toBe(
    "/admin/finance/deposits",
  );
});
