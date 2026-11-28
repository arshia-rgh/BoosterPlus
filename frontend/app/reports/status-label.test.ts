import { expect, it } from "vitest";
import { statusLabel } from "./pages";

it("shows report statuses in words, not keys (round 9 note)", () => {
  expect(statusLabel("needs_information")).toBe("Needs information");
  expect(statusLabel("awaiting_payment")).toBe("Awaiting payment");
  expect(statusLabel("published")).toBe("Published");
});
