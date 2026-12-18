import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { RefundDecision } from "./refund-decision";

// Card #636: clearing the refund is not the delivery form's main action;
// its "Confirm" button is.
it("keeps Continue without a refund secondary", () => {
  const noop = () => undefined;
  render(<RefundDecision selected="500" change={noop} refresh={noop} />);
  expect(
    screen.getByRole("button", { name: "Continue without a refund" }),
  ).toHaveClass("secondary");
});
