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
function setup(balance: string, method = "wallet", fundingLoaded = true) {
  const reload = vi.fn();
  vi.mocked(useResource).mockImplementation((path) => ({
    data:
      !fundingLoaded && path.includes("/wallet-funding?")
        ? null
        : path === "/wallet/balance"
          ? {
              available_minor: balance,
              frozen: false,
              held_minor: "0",
              version: 1,
              promo_available_minor: "0",
            }
          : path.includes("/wallet-funding?")
            ? {
                contract_id: "contract",
                policy_id: "policy",
                category: "shop",
                total_minor: "1234",
                cash_minor: "1234",
                promo_minor: "0",
                eligible_promo_minor: "0",
                wallet_version: 1,
                funding_token: "reviewed-funding",
                expires_at: "2099-01-01T00:00:00Z",
                sufficient: BigInt(balance) >= 1234n,
                frozen: false,
                shortfall_minor: (BigInt(balance) < 1234n
                  ? 1234n - BigInt(balance)
                  : 0n
                ).toString(),
              }
            : {
                enabled: true,
                policy: { ...policy, data: { ...policy.data, method } },
                attempts: [],
                receipts: [],
              },
    error: null,
    loading: !fundingLoaded && path.includes("/wallet-funding?"),
    reload,
  }));
  return reload;
}
it("shows insufficient reviewed funds and links to top-up without initiating either operation", () => {
  setup("200");
  render(<Checkout detail={detail} admin={false} changed={vi.fn()} />);
  expect(
    screen.getByText(
      "Your available cash and eligible spending credit do not cover this order.",
    ),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "Top up wallet" })).toHaveAttribute(
    "href",
    "/account/wallet?action=topup&order=order",
  );
  expect(screen.getByRole("button", { name: /Pay USD/ })).toBeDisabled();
  expect(screen.getByText(/Additional cash needed: USD 10.34/)).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});
it("binds explicit consent to the current contract, price and policy and locks duplicate clicks", async () => {
  const changed = vi.fn();
  setup("2000");
  vi.mocked(post).mockResolvedValue({});
  render(<Checkout detail={detail} admin={false} changed={changed} />);
  expect(
    screen.getByRole("heading", { name: "How you will pay" }),
  ).toBeVisible();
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
      funding_token: "reviewed-funding",
    },
    expect.anything(),
  );
});
it("keeps consent unavailable until the funding review has loaded", () => {
  setup("2000", "wallet", false);
  const view = render(
    <Checkout detail={detail} admin={false} changed={vi.fn()} />,
  );
  expect(screen.getByText("Checking wallet funding…")).toBeVisible();
  expect(screen.getByRole("checkbox")).toBeDisabled();
  expect(screen.getByRole("button", { name: /Pay USD/ })).toBeDisabled();
  setup("2000");
  view.rerender(<Checkout detail={detail} admin={false} changed={vi.fn()} />);
  const consent = screen.getByRole("checkbox");
  expect(consent).toBeEnabled();
  fireEvent.click(consent);
  expect(consent).toBeChecked();
  expect(screen.getByRole("button", { name: /Pay USD/ })).toBeEnabled();
});
it("requires new consent when the reviewed funding split changes", () => {
  setup("2000");
  const original = vi.mocked(useResource).getMockImplementation();
  let token = "original";
  vi.mocked(useResource).mockImplementation((path, ...args) => {
    const result = original?.(path, ...args);
    if (path.includes("/wallet-funding?"))
      return {
        ...result,
        data: {
          contract_id: "contract",
          policy_id: "policy",
          category: "shop",
          total_minor: "1234",
          cash_minor: token === "original" ? "734" : "1234",
          promo_minor: token === "original" ? "500" : "0",
          eligible_promo_minor: token === "original" ? "500" : "0",
          wallet_version: 1,
          funding_token: token,
          expires_at: "2099-01-01T00:00:00Z",
          sufficient: true,
          shortfall_minor: "0",
          frozen: false,
        },
        error: null,
        loading: false,
        reload: vi.fn(),
      };
    return result as ReturnType<typeof useResource>;
  });
  const view = render(
    <Checkout detail={detail} admin={false} changed={vi.fn()} />,
  );
  fireEvent.click(screen.getByRole("checkbox"));
  expect(
    screen.getByRole("button", { name: "Pay USD 12.34 from wallet" }),
  ).toBeEnabled();
  token = "changed";
  view.rerender(<Checkout detail={detail} admin={false} changed={vi.fn()} />);
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  expect(
    screen.getByRole("button", { name: "Pay USD 12.34 from wallet" }),
  ).toBeDisabled();
  expect(post).not.toHaveBeenCalled();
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

it("explains a frozen funding snapshot without suggesting a top-up when cash is sufficient", () => {
  setup("8000");
  const original = vi.mocked(useResource).getMockImplementation();
  vi.mocked(useResource).mockImplementation((path, ...args) => {
    const result = original?.(path, ...args);
    if (path.includes("/wallet-funding?"))
      return {
        ...result,
        data: {
          contract_id: "contract",
          policy_id: "policy",
          category: "shop",
          total_minor: "1234",
          cash_minor: "1234",
          promo_minor: "0",
          eligible_promo_minor: "0",
          wallet_version: 2,
          funding_token: "frozen-token",
          expires_at: "2099-01-01T00:00:00Z",
          sufficient: false,
          shortfall_minor: "0",
          frozen: true,
        },
        error: null,
        loading: false,
        reload: vi.fn(),
      };
    return result as ReturnType<typeof useResource>;
  });
  render(<Checkout detail={detail} admin={false} changed={vi.fn()} />);
  expect(
    screen.getByText(
      "Your wallet is under review. Contact support before paying.",
    ),
  ).toBeVisible();
  expect(
    screen.queryByRole("link", { name: "Top up wallet" }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Pay USD/ })).toBeDisabled();
});
