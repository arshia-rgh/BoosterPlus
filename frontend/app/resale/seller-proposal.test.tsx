import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import SellerOffers from "./offers";
import {
  fixtureDefaults,
  fixturePolicy,
  fixtureSession,
} from "../../tests/fixtures/seller-offer/data";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());

function setup() {
  const policy = {
    data: fixturePolicy,
    error: null as unknown,
    loading: false,
    reload: vi.fn(),
  };
  const responses = new Map<string, ReturnType<typeof useResource>>();
  vi.mocked(useResource).mockImplementation((path) => {
    if (path === "/admin/finance/policy") return policy;
    const old = responses.get(path);
    if (old) return old;
    const result = {
      data: path.endsWith("/offers")
        ? { offers: [] }
        : path === "/auth/session"
          ? fixtureSession
          : fixtureDefaults,
      error: null,
      loading: false,
      reload: vi.fn(),
    };
    responses.set(path, result);
    return result;
  });
  const component = (
    <MemoryRouter>
      <SellerOffers
        id="synthetic-submission"
        version={2}
        state="approved_pending_terms"
        admin
        view="agreement"
        changed={vi.fn()}
      />
    </MemoryRouter>
  );
  return { policy, ...render(component), component };
}
function fill() {
  fireEvent.click(
    screen.getByRole("button", { name: "Use approved consignment terms" }),
  );
  // A seller offer credits USD proceeds and never asks for an address.
  expect(
    screen.queryByLabelText("Payout asset and network"),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Agreed account base price (USD)"), {
    target: { value: "100" },
  });
}
const submit = () =>
  fireEvent.click(
    screen.getByRole("button", { name: "Propose exact seller terms" }),
  );

it("shows and focuses repeated bare 422 failures next to submit without losing the draft", async () => {
  setup();
  fill();
  vi.mocked(post).mockImplementation(() =>
    Promise.reject(
      Object.assign(
        new APIError(
          "Review the highlighted account details before continuing.",
        ),
        { code: "resale_invalid", status: 422 },
      ),
    ),
  );
  for (let i = 1; i <= 2; i++) {
    submit();
    await waitFor(() => {
      expect(post).toHaveBeenCalledTimes(i);
    });
    await waitFor(() =>
      expect(screen.getByRole("alert").parentElement).toHaveFocus(),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The seller offer was not sent",
    );
    expect(
      screen.getByLabelText("Agreed account base price (USD)"),
    ).toHaveValue("100");
    expect(screen.getByLabelText("Seller proceeds basis")).toHaveValue(
      fixtureDefaults.seller_consignment.proceeds_basis,
    );
  }
  expect(vi.mocked(post).mock.calls[0]?.[1]).toEqual(
    vi.mocked(post).mock.calls[1]?.[1],
  );
});

it("submits exact USD net proceeds without reading seller payout routes", async () => {
  setup();
  fill();
  vi.mocked(post).mockResolvedValue({});
  submit();
  await waitFor(() => {
    expect(post).toHaveBeenCalledOnce();
  });
  expect(vi.mocked(post).mock.calls[0]?.[1]).toMatchObject({
    terms: {
      currency: "usd",
      network: "wallet",
      amount: "90.000000",
      commission: { net_minor: "9000" },
    },
  });
  expect(useResource).not.toHaveBeenCalledWith(
    "/admin/finance/policy",
    expect.anything(),
  );
});
