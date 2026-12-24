import "../../tests/dialog";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { APIError, get, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { GameShop } from "./public";
import { emptyDefinition, type PublicProduct } from "./model";
import { anotherPersonSignedIn } from "../../tests/another-person";
import { customerSession } from "../../tests/fixtures/supplier-shop/data";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
const reload = vi.fn();
const reloadPrice = vi.fn();
let token = "";
let priceLoading = false;
let product: PublicProduct;
let signedIn = true;
let failure: unknown = null;
beforeEach(() => {
  signedIn = true;
  token = "";
  priceLoading = false;
  failure = null;
  product = {
    id: "product",
    game_id: "game",
    game_slug: "fixture",
    release_id: "release",
    version: 1,
    supplier_available: false,
    available: { fixture: 4 },
    definition: {
      ...emptyDefinition(),
      title: "Fixture item",
      description: "Synthetic purchase",
      variants: [
        {
          key: "fixture",
          label: "Fixture variant",
          region: "Test region",
          platform: "Test platform",
          server: "Test server",
          currency: "USD",
          unit_amount_minor: "1234",
          min_quantity: 1,
          max_quantity: 2,
          enabled: true,
        },
      ],
      recipient: [
        {
          key: "player_id",
          label: "Player ID",
          help: "Game identifier only",
          required: true,
          max_length: 32,
        },
      ],
    },
  };
  // A refused confirmation looks for a saved order first (#858): none here.
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path === "/auth/session"
        ? {
            ...customerSession,
            user: { ...customerSession.user, id: "customer" },
          }
        : { order_id: "" },
    ),
  );
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("/price?")
      ? quantityPrice(path)
      : path === "/auth/session"
        ? {
            user: signedIn ? { id: "customer", role: "customer" } : null,
            mfa_required: false,
            terms_version: "terms",
          }
        : failure
          ? null
          : product,
    error:
      path === "/auth/session" || path.includes("/price?") ? null : failure,
    loading: path.includes("/price?") && priceLoading,
    reload: path.includes("/price?") ? reloadPrice : reload,
  }));
});
afterEach(() => vi.resetAllMocks());
/** The server's quantity price for the fixture: no discount, unit × quantity. */
function quantityPrice(path: string) {
  const query = new URLSearchParams(path.split("?")[1]);
  const quantity = Number(query.get("quantity"));
  const unit = BigInt(product.definition.variants[0]?.unit_amount_minor ?? "0");
  return {
    variant: query.get("variant") ?? "",
    quantity,
    price: {
      currency: "USD",
      amount_minor: (unit * BigInt(quantity) - (token ? 100n : 0n)).toString(),
      ...(token && {
        original_minor: (unit * BigInt(quantity)).toString(),
        discount: { token, percent_off: 8, amount_off_minor: "100" },
      }),
    },
    lines: [],
  };
}
function mount(search = "") {
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/shop/:id",
        loader: () => ({
          slug: "fixture",
          configuration: {
            discovery: { capabilities: [{ service: "shop", state: "active" }] },
          },
          paused: false,
        }),
        element: <GameShop detail />,
      },
      {
        path: "/orders/:id/:section?",
        element: <h1>Owned payment destination</h1>,
      },
      { path: "/games/:slug/shop", element: <h1>Shop destination</h1> },
    ],
    {
      initialEntries: [
        {
          pathname: "/games/fixture/shop/product",
          search,
          state: { shopSearch: "q=fixture&region=Test" },
        },
      ],
    },
  );
  return { ...render(<RouterProvider router={router} />), router };
}
async function review() {
  await screen.findByRole("heading", { level: 1, name: "Fixture item" });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(
    screen.getByRole("heading", { name: "Where should we deliver?" }),
  ).toHaveFocus();
  fireEvent.change(screen.getByLabelText("Player ID"), {
    target: { value: "private-recipient" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Review order" }));
  expect(
    screen.getByRole("heading", { name: "Review your purchase" }),
  ).toHaveFocus();
  fireEvent.click(screen.getByRole("checkbox"));
}
it("keeps private fields out of browsing, signs in first and preserves safe intent", async () => {
  signedIn = false;
  mount();
  expect(
    await screen.findByRole("link", { name: "Sign in to continue" }),
  ).toHaveAttribute(
    "href",
    "/login?returnTo=%2Fgames%2Ffixture%2Fshop%2Fproduct",
  );
  expect(screen.queryByLabelText("Player ID")).not.toBeInTheDocument();
  expect(
    within(screen.getByRole("navigation", { name: "Breadcrumb" })).getByRole(
      "link",
      { name: "Shop" },
    ),
  ).toHaveAttribute("href", "/games/fixture/shop?q=fixture&region=Test");
});
it("locks an uncertain reservation and retries exactly once with its original key", async () => {
  vi.mocked(post)
    .mockRejectedValueOnce(new Error("Network interrupted"))
    .mockResolvedValueOnce({ order_id: "purchased" });
  const { router } = mount();
  await review();
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  // #636: retrying is the uncertain state's one main action.
  expect(
    await screen.findByRole("button", { name: "Retry reservation" }),
  ).not.toHaveClass("secondary");
  expect(post).toHaveBeenCalledTimes(1);
  // The selection is locked: no way back to change it while uncertain.
  expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  expect(screen.queryByText("private-recipient")).not.toBeInTheDocument();
  const initial = vi.mocked(post).mock.calls[0]?.[1];
  fireEvent.click(screen.getByRole("button", { name: "Retry reservation" }));
  await screen.findByText("Owned payment destination");
  expect(post).toHaveBeenCalledTimes(2);
  expect(vi.mocked(post).mock.calls[1]?.[1]).toEqual(initial);
  // 03 §3.1: the Payment path, with the focus state for its heading.
  expect(router.state.location.pathname).toMatch(/^\/orders\/[^/]+\/payment$/);
  expect(router.state.location.search).toBe("");
  expect(router.state.location.state).toEqual({ focusPayment: true });
});
it("retains a draft across transport refresh and requires fresh acceptance after publication changes", async () => {
  const { router } = mount();
  await review();
  failure = Object.assign(new APIError("Unavailable"), { status: 503 });
  await act(async () => {
    await router.navigate("?variant=fixture&quantity=1");
  });
  // The page's product error and retry need the top layer, so the review is
  // suspended without losing its state.
  expect(screen.getByRole("button", { name: "Retry product" })).toBeVisible();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", {
      name: "Continue to payment",
      hidden: true,
    }),
  ).toBeDisabled();
  failure = null;
  product = { ...product, release_id: "next" };
  await act(async () => {
    await router.navigate("?variant=fixture&quantity=2");
  });
  await screen.findByText(/This product changed while you were ordering/);
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByLabelText("Player ID")).toHaveValue("private-recipient");
  fireEvent.click(screen.getByRole("button", { name: "Review order" }));
  expect(screen.getByRole("checkbox")).not.toBeChecked();
});
it("holds the changed-product line back until a lost order's choices are open again", async () => {
  const changed = /This product changed while you were ordering/;
  const lost = /We don’t know yet whether your reservation went through/;
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("Unavailable"), { status: 503 }),
  );
  const { router } = mount();
  await review();
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  await screen.findByRole("button", { name: "Retry reservation" });
  product = { ...product, release_id: "next" };
  // Reads the page again; the address keeps the order's reference.
  await act(async () => {
    await router.navigate(router.state.location.search, {
      state: router.state.location.state,
    });
  });
  // The new version is here: the flow is back at the options, still locked.
  await waitFor(() => {
    expect(
      screen.queryByRole("region", { name: "Review your purchase" }),
    ).not.toBeInTheDocument();
  });
  expect(screen.getByText(lost)).toBeVisible();
  expect(screen.queryByText(changed)).not.toBeInTheDocument();
  // Refused at last: no order, so the customer can choose again.
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("Changed"), { status: 409 }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Retry reservation" }));
  // A fresh alert, so a screen reader hears it, once no saved order is found.
  await waitFor(() => {
    expect(screen.getByText(changed)).toBeVisible();
  });
  expect(screen.getByText(changed)).toHaveAttribute("role", "alert");
  expect(screen.queryByText(lost)).not.toBeInTheDocument();
  // The new version is accepted, so another refusal doesn't bring it back.
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("Sold out"), { status: 409 }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.click(screen.getByRole("button", { name: "Review order" }));
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  await waitFor(() => {
    expect(
      screen.getByRole("region", { name: "Reservation recovery" }),
    ).toBeVisible();
  });
  expect(post).toHaveBeenCalledTimes(3);
  expect(screen.queryByText(changed)).not.toBeInTheDocument();
});
it("clears private drafts on customer session loss and fences a late reservation result", async () => {
  let resolve: (value: unknown) => void = () => {};
  vi.mocked(post).mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  const { router } = mount();
  await review();
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  signedIn = false;
  act(() => {
    window.dispatchEvent(
      new CustomEvent("boosterplus:session-changed", {
        detail: { portal: "customer" },
      }),
    );
  });
  await act(async () => {
    resolve({ order_id: "old-customer" });
    await Promise.resolve();
  });
  expect(router.state.location.pathname).toBe("/games/fixture/shop/product");
  await waitFor(() =>
    expect(
      screen.queryByDisplayValue("private-recipient"),
    ).not.toBeInTheDocument(),
  );
});
it("removes obsolete recipient fields after publication changes before another reservation", async () => {
  vi.mocked(post).mockResolvedValue({ order_id: "purchased" });
  const { router } = mount();
  await review();
  product = {
    ...product,
    release_id: "new-schema",
    definition: {
      ...product.definition,
      recipient: [
        {
          key: "server_id",
          label: "Server ID",
          help: "Destination only",
          required: true,
          max_length: 32,
        },
      ],
    },
  };
  await act(async () => {
    await router.navigate("?variant=fixture&quantity=1");
  });
  await screen.findByText(/This product changed while you were ordering/);
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.queryByLabelText("Player ID")).toBeNull();
  fireEvent.change(screen.getByLabelText("Server ID"), {
    target: { value: "new-server" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Review order" }));
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  await screen.findByText("Owned payment destination");
  expect(post).toHaveBeenCalledWith(
    expect.any(String),
    expect.objectContaining({
      release_id: "new-schema",
      recipient: { server_id: "new-server" },
    }),
    expect.anything(),
  );
});

it("reviews a purchase inline with masked details, the accepted terms in view and a working way back", async () => {
  product.definition.policy.delivery_terms = "Exact delivery terms";
  product.definition.policy.reservation_minutes = 30;
  mount();
  await review();
  const card = screen.getByRole("region", { name: "Review your purchase" });
  const table = within(card).getByRole("table");
  expect(
    within(table).getByRole("row", { name: /^Player ID/ }),
  ).toHaveTextContent("••••nt");
  expect(card).not.toHaveTextContent("private-recipient");
  // Engineer review round 1 (#561): the platform, the money steps before
  // consent, and no empty step card beside the review.
  expect(
    within(table).getByRole("row", { name: /^Platform/ }),
  ).toHaveTextContent("Test platform");
  expect(
    within(card).getByRole("region", { name: "What happens next" }),
  ).toHaveTextContent(/Nothing is charged until you pay\./);
  expect(document.getElementById("shop-purchase-form")).toHaveAttribute(
    "hidden",
  );
  expect(
    within(table).getByRole("row", { name: /Reservation/ }),
  ).toHaveTextContent("Held for 30 minutes after you continue");
  // Terms being accepted sit in the consent box above the tick (§6.9).
  const terms = within(card).getByRole("region", {
    name: "Delivery, cancellation, refund and fee terms",
  });
  expect(terms).toHaveTextContent("Exact delivery terms");
  expect(terms.closest(".disclosure")).toBeNull();
  expect(
    within(card).getByRole("checkbox", {
      name: /^I confirm the recipient, compatibility, price and delivery terms/,
    }),
  ).toBeChecked();
  fireEvent.click(within(card).getByRole("button", { name: "Back" }));
  expect(
    screen.queryByRole("region", { name: "Review your purchase" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Where should we deliver?" }),
  ).toHaveFocus();
  expect(screen.getByLabelText("Player ID")).toHaveValue("private-recipient");
  fireEvent.click(screen.getByRole("button", { name: "Review order" }));
  expect(
    screen.getByRole("heading", { name: "Review your purchase" }),
  ).toHaveFocus();
});
it("names only the chosen pack's region in the region note (#561)", async () => {
  const first = product.definition.variants[0];
  if (!first) throw Error("Missing fixture variant");
  product.definition.variants.push({
    ...first,
    key: "brazil",
    label: "Brazil pack",
    region: "Brazil",
  });
  product.available = { ...product.available, brazil: 4 };
  mount();
  await screen.findByRole("heading", { level: 1, name: "Fixture item" });
  fireEvent.click(screen.getByRole("button", { name: "Brazil pack" }));
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  const note = screen.getByText(/^Check your account region\./);
  expect(note).toHaveTextContent("This pack works only in Brazil.");
  expect(note).not.toHaveTextContent("Test region");
});
it("leaves out a region the item line already names", async () => {
  const variant = product.definition.variants[0];
  if (!variant) throw Error("Missing fixture variant");
  variant.label = "Global";
  variant.region = "Global";
  mount();
  await review();
  const table = within(
    screen.getByRole("region", { name: "Review your purchase" }),
  ).getByRole("table");
  expect(within(table).queryByRole("row", { name: /^Region/ })).toBeNull();
  expect(
    within(table).getByRole("row", { name: /Quantity/ }),
  ).toHaveTextContent("1");
});
it("keeps the review when a leave prompt is answered with Stay", async () => {
  const { router } = mount();
  await review();
  await act(async () => {
    await router.navigate("/games/fixture/shop");
  });
  const stay = screen.getByRole("button", { name: "Stay with purchase" });
  expect(stay).toBeVisible();
  fireEvent.click(stay);
  expect(
    screen.getByRole("region", { name: "Review your purchase" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("checkbox")).toBeChecked();
});
it("keeps an uncertain reservation's recovery on the page with no way back", async () => {
  vi.mocked(post).mockRejectedValueOnce(new Error("Network interrupted"));
  mount();
  await review();
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  await screen.findByRole("button", { name: "Retry reservation" });
  expect(screen.getByText(/^We don’t know yet whether/)).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Continue to payment" }),
  ).toBeNull();
  expect(screen.getByRole("link", { name: "Check my orders" })).toHaveAttribute(
    "href",
    "/orders",
  );
  expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  expect(
    within(screen.getByRole("list", { name: "Checkout steps" })).queryByRole(
      "button",
    ),
  ).toBeNull();
});

// #901: "That didn't go through" beside "We don't know yet" told people an order
// that may exist had failed.
it.each([
  ["the connection drops", new Error("Network interrupted")],
  [
    "the server fails",
    Object.assign(new APIError("That didn't go through. Try again."), {
      status: 500,
      generic: true,
    }),
  ],
])("says only that the result is unknown when %s", async (_, lost) => {
  let answer: (cause: Error) => void = () => {};
  vi.mocked(post).mockImplementation(
    () =>
      new Promise((_resolve, reject) => {
        answer = reject;
      }),
  );
  mount();
  await review();
  const button = screen.getByRole("button", { name: "Continue to payment" });
  const send = async (count: number) => {
    fireEvent.click(button);
    await waitFor(() => {
      expect(post).toHaveBeenCalledTimes(count);
    });
    // While it is sent, no message says anything about the result.
    expect(screen.queryByRole("alert")).toBeNull();
    expect(button).toHaveAccessibleName("Placing order…");
    expect(button).toHaveFocus();
  };
  button.focus();
  const scroll = vi
    .spyOn(Element.prototype, "scrollIntoView")
    .mockImplementation(() => {});
  // Lost twice: the same button keeps the focus, and the one message is
  // announced each time.
  for (const count of [1, 2]) {
    scroll.mockClear();
    await send(count);
    await act(async () => {
      answer(lost);
      await Promise.resolve();
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^We don’t know yet whether your reservation went through\. .* won’t create a second order\.$/,
    );
    expect(button).toHaveAccessibleName("Retry reservation");
    expect(button).toHaveFocus();
    // The notice pushed the button down: both are brought back on screen.
    expect(scroll.mock.contexts).toEqual([
      screen.getByRole("alert"),
      button.parentElement,
    ]);
  }
  // A refusal still says why, and no longer that the result is unknown.
  await send(3);
  answer(
    Object.assign(new APIError("This item is sold out."), { status: 422 }),
  );
  // The form shows again once the saved order has been looked for (#858).
  await waitFor(() =>
    expect(screen.getByText("This item is sold out.")).toBeVisible(),
  );
  expect(screen.getByRole("alert")).toHaveTextContent(
    /^This item is sold out\.$/,
  );
  expect(
    screen.getByRole("button", { name: "Continue to payment" }),
  ).toBeVisible();
  await waitFor(() =>
    expect(
      screen.getByRole("region", { name: "Reservation recovery" }),
    ).toHaveFocus(),
  );
});
it("keeps the unknown result and its retry when the product changes meanwhile", async () => {
  vi.mocked(post).mockRejectedValue(new Error("Network interrupted"));
  const { router } = mount();
  await review();
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  await screen.findByRole("button", { name: "Retry reservation" });
  const sent = vi.mocked(post).mock.calls[0]?.[1];
  product = { ...product, release_id: "next" };
  await act(async () => {
    await router.navigate(router.state.location, { replace: true });
  });
  expect(
    screen.getByRole("heading", { name: "Choose your options" }),
  ).toBeVisible();
  expect(screen.getByText(/^We don’t know yet whether/)).toBeVisible();
  const retry = screen.getByRole("button", { name: "Retry reservation" });
  retry.focus();
  fireEvent.click(retry);
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(2);
  });
  // Exactly the first request, not one for the changed product.
  expect(vi.mocked(post).mock.calls[1]?.[1]).toEqual(sent);
  expect(await screen.findByText(/^We don’t know yet whether/)).toBeVisible();
  expect(retry).toHaveFocus();
});
it("says why an order was refused, not that its result is unknown", async () => {
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("This item is sold out."), { status: 422 }),
  );
  mount();
  await review();
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  await waitFor(() =>
    expect(screen.getByText("This item is sold out.")).toBeVisible(),
  );
  expect(screen.getByRole("alert")).toHaveTextContent(
    /^This item is sold out\.$/,
  );
  expect(
    screen.queryByRole("button", { name: "Retry reservation" }),
  ).toBeNull();
});

it("identifies and focuses invalid recipient fields while retaining every entered value", async () => {
  product.definition.recipient.push({
    key: "server_id",
    label: "Server ID",
    help: "Destination server",
    required: true,
    max_length: 16,
  });
  mount();
  await screen.findByRole("heading", { level: 1, name: "Fixture item" });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  const player = screen.getByLabelText("Player ID");
  const server = screen.getByLabelText("Server ID");
  const submit = screen.getByRole("button", { name: "Review order" });
  fireEvent.change(player, { target: { value: "x".repeat(33) } });
  fireEvent.change(server, { target: { value: "1234" } });
  expect(submit).toBeEnabled();
  fireEvent.click(submit);
  await waitFor(() => expect(player).toHaveFocus());
  expect(player).toHaveAttribute("aria-invalid", "true");
  expect(player).toHaveAccessibleDescription(/32 characters or fewer/);
  expect(server).not.toHaveAttribute("aria-invalid");
  expect(player).toHaveValue("x".repeat(33));
  expect(server).toHaveValue("1234");
  expect(post).not.toHaveBeenCalled();
  server.focus();
  fireEvent.click(submit);
  await waitFor(() => expect(player).toHaveFocus());
  fireEvent.change(player, { target: { value: "accepted-player" } });
  fireEvent.change(server, { target: { value: "   " } });
  fireEvent.click(submit);
  await waitFor(() => expect(server).toHaveFocus());
  // F8: "Enter your server ID." (the acronym keeps its capitals).
  expect(server).toHaveAccessibleDescription(/Enter your server ID\./);
  expect(player).not.toHaveAttribute("aria-invalid");
  fireEvent.change(server, { target: { value: "1234" } });
  fireEvent.click(submit);
  expect(
    screen.getByRole("heading", { name: "Review your purchase" }),
  ).toHaveFocus();
  expect(post).not.toHaveBeenCalled();
});

it("counts recipient Unicode characters consistently and allows blank optional fields", async () => {
  product.definition.recipient.push({
    key: "delivery_note",
    label: "Extra ID",
    help: "Optional",
    required: false,
    max_length: 8,
  });
  mount();
  await screen.findByRole("heading", { level: 1, name: "Fixture item" });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.change(screen.getByLabelText("Player ID"), {
    target: { value: "🎮".repeat(32) },
  });
  fireEvent.click(screen.getByRole("button", { name: "Review order" }));
  expect(
    screen.getByRole("heading", { name: "Review your purchase" }),
  ).toHaveFocus();
  // One labelled row per filled field; a blank optional one is left out.
  expect(screen.getByRole("row", { name: /^Player ID/ })).toHaveTextContent(
    "••••🎮🎮",
  );
  expect(screen.queryByRole("row", { name: /^Extra ID/ })).toBeNull();
  expect(
    screen.getByRole("region", { name: "Review your purchase" }),
  ).not.toHaveTextContent("Not provided");
});

it("shows the published price in the manual product introduction before sign-in", async () => {
  signedIn = false;
  const { container } = mount();
  await screen.findByRole("heading", { level: 1, name: "Fixture item" });
  expect(
    container.querySelector(".shop-pd-price .shop-published-price strong"),
  ).toHaveTextContent("USD 12.34");
  expect(post).not.toHaveBeenCalled();
});

it("lets a customer read the delivery and refund terms before choosing (owner, 21 Dec 2026)", async () => {
  signedIn = false;
  product.definition.policy.delivery_terms = "Exact delivery terms";
  mount();
  await screen.findByRole("heading", { level: 1, name: "Fixture item" });
  const terms = screen.getByRole("button", {
    name: "Delivery and refund terms",
  });
  expect(terms).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(terms);
  expect(terms).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByText("Exact delivery terms")).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});
it("refetches the price and stock after a discount conflict and requires fresh consent", async () => {
  token = "expired";
  vi.mocked(post)
    .mockRejectedValueOnce(
      Object.assign(new APIError("Price changed"), { status: 409 }),
    )
    .mockResolvedValueOnce({ order_id: "purchased" });
  const { router } = mount();
  await review();
  const reserve = screen.getByRole("button", {
    name: "Continue to payment",
  });
  fireEvent.click(reserve);
  await waitFor(() => {
    expect(reloadPrice).toHaveBeenCalledOnce();
  });
  expect(reload).toHaveBeenCalledOnce();
  expect(await screen.findByRole("checkbox")).not.toBeChecked();
  token = "";
  await act(async () => {
    await router.navigate("?quantity=1");
  });
  // Consent was reset: the button stays enabled and names the missing tick.
  fireEvent.click(reserve);
  expect(await screen.findByText("Tick this box to continue.")).toBeVisible();
  expect(post).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(reserve);
  await screen.findByText("Owned payment destination");
  expect(vi.mocked(post).mock.calls[1]?.[1]).toMatchObject({
    expected_amount: "1234",
    expected_discount: "",
    recipient: { player_id: "private-recipient" },
  });
});
it("blocks stale prices during refresh and requires fresh consent for a same-total replacement discount", async () => {
  token = "old";
  const { router } = mount();
  await review();
  const reserve = screen.getByRole("button", {
    name: "Continue to payment",
  });
  priceLoading = true;
  await act(async () => {
    await router.navigate("?quantity=1");
  });
  expect(reserve).toBeDisabled();
  token = "new";
  priceLoading = false;
  await act(async () => {
    await router.navigate("?variant=fixture");
  });
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  fireEvent.click(reserve);
  expect(await screen.findByText("Tick this box to continue.")).toBeVisible();
  await waitFor(() => {
    expect(screen.getByRole("checkbox")).toHaveFocus();
  });
  expect(post).not.toHaveBeenCalled();
});
it("offers a Quantity stepper only when the quantity can change, without a misleading price (R-066)", async () => {
  product.available.fixture = 3;
  const view = mount();
  await screen.findByRole("heading", { level: 1, name: "Fixture item" });
  const input = screen.getByRole("spinbutton", { name: "Quantity" });
  const summary = screen.getByRole("group", { name: "Purchase total" });
  fireEvent.change(input, { target: { value: "" } });
  expect(input).toHaveValue("");
  expect(summary).toHaveTextContent("Enter a whole number from 1 to 2.");
  expect(summary).not.toHaveTextContent(/USD|Updating price/);
  fireEvent.change(input, { target: { value: "3" } });
  expect(input).toHaveAccessibleDescription(
    "Enter a whole number from 1 to 2.",
  );
  expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  fireEvent.change(input, { target: { value: "1" } });
  expect(summary).toHaveTextContent("USD 12.34");
  expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled();
  // One pack in stock: nothing to choose, so no stepper; the total stands.
  view.unmount();
  product.available.fixture = 1;
  mount();
  await screen.findByRole("heading", { level: 1, name: "Fixture item" });
  expect(screen.queryByRole("spinbutton", { name: "Quantity" })).toBeNull();
  expect(
    screen.getByRole("group", { name: "Purchase total" }),
  ).toHaveTextContent("USD 12.34");
  expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled();
});
it.each([0, 1])(
  "explains stock below the minimum when only %i units remain",
  async (stock) => {
    product.available.fixture = stock;
    const variant = product.definition.variants[0];
    if (!variant) throw Error("Missing fixture variant");
    variant.min_quantity = 2;
    mount();
    await screen.findByRole("heading", { level: 1, name: "Fixture item" });
    const summary = screen.getByRole("group", {
      name: "Purchase total",
    });
    expect(summary).toHaveTextContent(
      stock
        ? "Only 1 left, below this option’s minimum of 2."
        : "This option is sold out.",
    );
    expect(summary).not.toHaveTextContent(/USD|Updating price/);
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  },
);

it("can choose the only available variant after following a retired variant link", async () => {
  mount("?variant=retired");
  const packs = await screen.findByRole("group", { name: "Packs" });
  const chip = within(packs).getByRole("button", { name: "Fixture variant" });
  expect(chip).toHaveAttribute("aria-pressed", "false");
  expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  fireEvent.click(chip);
  expect(chip).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled();
});

it("links completed steps back with the recipient kept (§6.5)", async () => {
  mount();
  await review();
  fireEvent.click(
    within(screen.getByRole("list", { name: "Checkout steps" })).getByRole(
      "button",
      { name: "Delivery (go back)" },
    ),
  );
  expect(
    screen.queryByRole("region", { name: "Review your purchase" }),
  ).not.toBeInTheDocument();
  expect(screen.getByLabelText("Player ID")).toHaveValue("private-recipient");
  fireEvent.click(
    within(screen.getByRole("list", { name: "Checkout steps" })).getByRole(
      "button",
      { name: "Options (go back)" },
    ),
  );
  expect(screen.getByRole("button", { name: "Continue" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByLabelText("Player ID")).toHaveValue("private-recipient");
});

it("does not reserve as someone who signed in in another tab, and says so (#862)", async () => {
  const writes = await anotherPersonSignedIn();
  mount();
  await review();
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  expect(
    await screen.findByText(
      "You’re now signed in as someone else, so this was not sent. Check who is signed in before you continue.",
    ),
  ).toBeVisible();
  expect(writes).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});
