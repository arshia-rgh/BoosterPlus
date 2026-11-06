import { expect, it } from "vitest";
import { declinedLine, declineReason, type Earnings } from "./model";

const item = (detail: string, agreementID = "offer") =>
  ({
    agreement: { id: "offer", state: "declined" },
    history: [
      { id: "1", agreement_id: agreementID, action: "declined", detail },
    ],
  }) as unknown as Earnings;

it("shows the booster's reason and what to do, instead of saying they must accept", () => {
  expect(declinedLine(item("Too low for this rank."), true)).toBe(
    "Declined: Too low for this rank. Propose again or reassign.",
  );
});
it("reads naturally when the booster gave no reason", () => {
  const fixed = item("The named booster declined this pay revision.");
  expect(declineReason(fixed)).toBe("");
  expect(declinedLine(fixed, true)).toBe(
    "Declined. Propose again or reassign.",
  );
});
it("ignores a decline of an earlier offer", () => {
  expect(declineReason(item("Old reason", "earlier"))).toBe("");
});
it("tells the booster what happens next", () => {
  expect(declinedLine(item("Too low"), false)).toBe(
    "You declined this pay. We'll follow up.",
  );
});
