import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import type { Detail } from "../orders/model";
import Checkout from "./checkout";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
afterEach(() => vi.clearAllMocks());
const policy = {
  id: "policy",
  data: {
    method: "wallet",
    label: "Wallet terms",
    text: "Synthetic wallet policy",
    remedies: null,
  },
};
const detail = {
  order: { id: "order", state: "awaiting_payment" },
  contract: {
    id: "contract",
    payment_state: "unissued",
    data: { currency: "USD", amount_minor: "1234", lines: [] },
  },
} as unknown as Detail;
function setup(balance: string, method = "wallet") {
  const reload = vi.fn();
  vi.mocked(useResource).mockImplementation((path) => ({
    data:
      path === "/wallet/balance"
        ? { available_minor: balance, frozen: false, held_minor: "0" }
        : {
            enabled: true,
            policy: { ...policy, data: { ...policy.data, method } },
            attempts: [],
            receipts: [],
          },
    error: null,
    loading: false,
    reload,
  }));
  return reload;
}
it("shows the exact shortfall and links to top-up without initiating either operation", () => {
  setup("200");
  render(<Checkout detail={detail} admin={false} changed={vi.fn()} />);
  expect(
    screen.getByText("You need USD 10.34 more to pay for this order."),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "Top up wallet" })).toHaveAttribute(
    "href",
    "/account/wallet?action=topup&order=order",
  );
  expect(screen.getByRole("button", { name: /Pay USD/ })).toBeDisabled();
  expect(post).not.toHaveBeenCalled();
});
it("binds explicit consent to the current contract, price and policy and locks duplicate clicks", async () => {
  const changed = vi.fn();
  setup("2000");
  vi.mocked(post).mockResolvedValue({});
  render(<Checkout detail={detail} admin={false} changed={changed} />);
  expect(screen.getByText("USD 7.66")).toBeVisible();
  const pay = screen.getByRole("button", { name: "Pay USD 12.34 from wallet" });
  expect(pay).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(pay);
  fireEvent.click(pay);
  await waitFor(() => {
    expect(changed).toHaveBeenCalledOnce();
  });
  expect(post).toHaveBeenCalledOnce();
  expect(post).toHaveBeenCalledWith(
    "/orders/order/checkout",
    {
      contract_id: "contract",
      policy_id: "policy",
      accept_policy: true,
      wallet: true,
    },
    expect.anything(),
  );
});
it("keeps an order unpaid under a legacy agreement and denies staff a purchase control", () => {
  setup("2000", "");
  const v = render(
    <Checkout detail={detail} admin={false} changed={vi.fn()} />,
  );
  expect(screen.getByText(/Checkout is currently unavailable/)).toBeVisible();
  setup("2000");
  v.rerender(<Checkout detail={detail} admin changed={vi.fn()} />);
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
});
