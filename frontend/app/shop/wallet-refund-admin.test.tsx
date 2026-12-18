import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { LaterShopRefund } from "./wallet-refund-admin";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));

// Card #636: the refund review's entry is the section's one main action.
it("draws Review remaining as the primary action", () => {
  vi.mocked(useResource).mockReturnValue({
    data: {
      order_id: "order",
      order_version: 1,
      delivery_version: 1,
      active_case_id: "",
      eligible: true,
      blocked_reason: "",
      quote: { remaining_minor: "1500", review_token: "token" },
    },
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter>
      <LaterShopRefund order="order" changed={vi.fn()} />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("button", { name: /^Review remaining/ }),
  ).not.toHaveClass("secondary");
});
