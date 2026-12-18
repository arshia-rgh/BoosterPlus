import { expect, it } from "vitest";
import { deliveryStateLabel } from "./labels";

it("names delivery states as sentence-case status labels", () => {
  for (const state of ["claimed", "processing", "held", "awaiting_payment"])
    expect(deliveryStateLabel(state)).toMatch(/^\p{Lu}/u);
  expect(deliveryStateLabel("awaiting_payment")).toBe("Awaiting payment");
});
