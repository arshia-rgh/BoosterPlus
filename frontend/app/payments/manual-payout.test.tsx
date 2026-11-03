import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router";
import { post } from "../identity/api";
import { TransferRecord } from "./refunds";
import type { Transfer } from "./cases-model";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
afterEach(() => vi.clearAllMocks());
const hash = `0x${"ab".repeat(32)}`;
const base: Transfer = {
  id: "payout",
  order_id: "",
  case_id: "",
  receipt_id: "",
  kind: "seller_payout",
  currency: "usdtbsc",
  network: "bsc",
  amount: "90.000000",
  terms: "Agreed fixed net seller proceeds.",
  state: "verified",
  issue: "",
  version: 3,
  recipient: { address: "synthetic-confirmed-destination", memo: "" },
  recipient_at: "2026-01-01T00:00:00Z",
  approved_at: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  manual_recording: { available: true, reason: "" },
};
const completed: Transfer = {
  ...base,
  state: "confirmed",
  version: 4,
  manual_receipt: {
    id: "receipt",
    transaction_hash: hash,
    completed_at: "2026-01-02T00:00:00Z",
    recorded_at: "2026-01-02T01:00:00Z",
  },
};
it("keeps an unfinished historical payout read-only in the order", () => {
  render(
    <MemoryRouter>
      <TransferRecord
        record={base}
        admin
        owner
        reload={vi.fn()}
        refreshing={false}
      />
    </MemoryRouter>,
  );
  expect(
    screen.getByText(/Staff review this historical obligation/),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Record completed payout" }),
  ).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});
it("has no owner controls for a seller and identifies staff completion accurately", () => {
  render(
    <MemoryRouter>
      <TransferRecord
        record={completed}
        admin={false}
        owner={false}
        reload={vi.fn()}
        refreshing={false}
      />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("region", { name: /Manual payout receipt/ }),
  ).toBeVisible();
  expect(
    screen.getByText(/not automatically verified by NOWPayments/),
  ).toBeVisible();
  expect(
    screen.queryByText(/provider confirmed this outgoing/),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Record completed payout" }),
  ).not.toBeInTheDocument();
});
