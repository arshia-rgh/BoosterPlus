import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import type { Transfer } from "./cases-model";
import { ManualPayoutEvidence } from "./manual-payout";

// AB2 (D1): only the amount and currency take the money style; the network
// reads as its name, not the raw code.
it("styles the received amount, not the network", () => {
  const record = {
    id: "payout",
    amount: "89.99",
    currency: "usd",
    network: "bsc",
    recipient: { address: "0xabc", memo: "" },
    manual_receipt: {
      transaction_hash: "0xhash",
      completed_at: "2026-11-23T11:51:00Z",
      recorded_at: "2026-11-23T11:52:00Z",
    },
  } as unknown as Transfer;
  render(<ManualPayoutEvidence record={record} />);
  const received = screen.getByText("Seller received").nextElementSibling;
  expect(received?.querySelector(".money")?.textContent).toBe("89.99 USD");
  expect(received?.textContent).toBe("89.99 USD · BNB Smart Chain (BEP20)");
});
