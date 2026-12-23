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
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  customerSession,
  supplierProduct,
} from "../../tests/fixtures/supplier-shop/data";
import { liveSession } from "../../tests/another-person";
import { APIError, get, post, sessionSchema } from "../identity/api";
import { useResource } from "../orders/resource";
import { emptyDefinition, type PublicProduct } from "./model";
import { GameShop } from "./public";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));

const reference = "11111111-1111-4111-8111-111111111111";
const stock: PublicProduct = {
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
    variants: [
      {
        key: "fixture",
        label: "Fixture variant",
        region: "",
        platform: "",
        server: "",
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
        help: "",
        required: true,
        max_length: 32,
      },
    ],
  },
};
let product: PublicProduct;
let user = "";
/** Who the page last read as signed in; only its own reread changes it. */
let shown = "";
/** How the page's own data and the Payment page load. */
let load: () => Promise<void>, payment: Promise<void>;
/** The next confirmations: "cut" keeps the order but loses the answer. */
let answers: ("cut" | number)[] = [];
/** What the saved-order lookup does instead of answering. */
let lookup: null | (() => Promise<never>) = null;
/** Orders by reference, as the server keeps them. */
const orders = new Map<string, string>();
const sent: string[] = [];
const reload = vi.fn();
const sessionChanged = () => {
  window.dispatchEvent(
    new CustomEvent("boosterplus:session-changed", {
      detail: { portal: "customer" },
    }),
  );
};
const quote = () => ({
  id: "quote",
  product_id: product.id,
  release_id: product.release_id,
  quantity: "0.5",
  amount_minor: "575",
  currency: "USD",
  expires_at: new Date(Date.now() + 60000).toISOString(),
  testing: true,
});
const refused = (status: number) =>
  Object.assign(new APIError("Refused."), { status });
beforeEach(() => {
  user = shown = "buyer";
  load = () => Promise.resolve();
  payment = Promise.resolve();
  answers = [];
  lookup = null;
  orders.clear();
  sent.length = 0;
  sessionStorage.clear();
  // One object until it is read again, as the resource keeps it.
  const sessions = new Map<string, object>();
  reload.mockImplementation(() => {
    sessions.clear();
    shown = user;
  });
  const session = (id: string) => {
    const known = sessions.get(id) ?? {
      ...customerSession,
      user: id ? { ...customerSession.user, id } : null,
    };
    sessions.set(id, known);
    return known;
  };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("/price?")
      ? {
          variant: "fixture",
          quantity: 1,
          price: { currency: "USD", amount_minor: "1234" },
          lines: [],
        }
      : path === "/auth/session"
        ? session(shown)
        : product,
    error: null,
    loading: false,
    reload,
  }));
  vi.mocked(get).mockImplementation((path: string) => {
    if (path === "/auth/session") return Promise.resolve(session(user));
    if (lookup) return lookup();
    const key = path.split("/").at(-1) ?? "";
    return Promise.resolve({
      order_id: orders.get(key) === user ? `order-${key}` : "",
    });
  });
  vi.mocked(post).mockImplementation((path: string, body: unknown) => {
    if (path.endsWith("/quote")) return Promise.resolve(quote());
    const key = (body as { request_key: string }).request_key;
    sent.push(key);
    const answer = answers.shift();
    if (typeof answer === "number") return Promise.reject(refused(answer));
    orders.set(key, user);
    return answer === "cut"
      ? Promise.reject(new Error("Interrupted"))
      : Promise.resolve({ order_id: `order-${key}` });
  });
});
afterEach(() => vi.resetAllMocks());

function mount(search = "") {
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/shop/:id",
        loader: async () => {
          await load();
          return {
            slug: product.game_slug,
            configuration: {
              discovery: {
                capabilities: [{ service: "shop", state: "active" }],
              },
            },
            paused: false,
          };
        },
        element: <GameShop detail />,
      },
      {
        path: "/orders/:id/:section?",
        loader: async () => {
          await payment;
          return null;
        },
        element: <h1>Order page</h1>,
      },
      { path: "/elsewhere", element: <h1>Elsewhere</h1> },
    ],
    {
      initialEntries: [
        `/games/${product.game_slug}/shop/${product.id}${search}`,
      ],
    },
  );
  return { ...render(<RouterProvider router={router} />), router };
}
/** The focus follows the page's own effects, a moment after the text. */
const focused = (name: string) =>
  waitFor(() => {
    expect(screen.getByRole("heading", { name })).toHaveFocus();
  });
/** Effects that follow a changed session have run, as before any real click. */
const settled = () => act(() => new Promise((done) => setTimeout(done, 20)));
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const card = () => screen.findByRole("region", { name: "Interrupted request" });
/** From Options to the pressed confirmation. */
async function confirm(meanwhile = () => {}) {
  fireEvent.click(await screen.findByRole("button", { name: "Continue" }));
  fireEvent.change(screen.getByLabelText("Player ID"), {
    target: { value: "private-player" },
  });
  if (product.definition.supplier) {
    fireEvent.change(screen.getByLabelText("Server"), {
      target: { value: "eu" },
    });
    fireEvent.change(screen.getByLabelText("Game password"), {
      target: { value: "private-password" },
    });
  }
  fireEvent.click(button("Review order"));
  await screen.findByRole("heading", { name: "Review your purchase" });
  fireEvent.click(screen.getByRole("checkbox"));
  await send(meanwhile);
}
async function send(meanwhile = () => {}) {
  await act(async () => {
    fireEvent.click(button(/Continue to payment/));
    meanwhile();
    await Promise.resolve();
  });
}
const searchOf = (router: ReturnType<typeof mount>["router"]) =>
  new URLSearchParams(router.state.location.search);

describe.each(["own stock", "supplier"] as const)("%s", (kind) => {
  beforeEach(() => {
    product = structuredClone(
      kind === "supplier" ? supplierProduct("account") : stock,
    );
  });

  it("finds the order after an interrupted send and a refused check, and never makes a second", async () => {
    answers = ["cut", 429];
    const { router } = mount();
    await confirm();
    const again = await screen.findByRole("button", {
      name: product.definition.supplier
        ? "Check this order"
        : "Retry reservation",
    });
    // Kept before the request was sent; no private detail with it.
    expect(searchOf(router).get("request")).toBe(sent[0]);
    expect(router.state.location.search).not.toContain("private");
    expect(JSON.stringify(Object.entries(sessionStorage))).not.toContain(
      "private",
    );
    fireEvent.click(again);
    await focused("Your request was saved");
    expect(new Set(sent).size).toBe(1);
    expect(orders.size).toBe(1);
    // The form waits out of sight, without the private details.
    expect(
      screen.queryByRole("button", { name: "Continue" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByDisplayValue("private-player")).toBeNull();
    // Nothing asks before leaving: there is nothing left to lose.
    fireEvent.click(
      screen.getByRole("link", { name: "View your saved order" }),
    );
    await screen.findByText("Order page");
    expect(router.state.location.pathname).toBe(
      `/orders/order-${sent[0] ?? ""}`,
    );
  });

  // #865: the button stays enabled and focused while the order is placed.
  it("sends one order however often the button is pressed while busy", async () => {
    payment = new Promise(() => {});
    mount();
    let pressed: HTMLElement | undefined;
    await confirm(() => {
      // Again in the same moment, before the page has drawn the busy state.
      pressed = button(/Continue to payment/);
      pressed.focus();
      fireEvent.click(pressed);
    });
    await settled();
    expect(sent).toHaveLength(1);
    const busy = await screen.findByRole("button", { name: "Placing order…" });
    expect(busy).toBe(pressed);
    expect(busy).toHaveFocus();
    expect(busy).toBeEnabled();
    fireEvent.click(busy);
    await settled();
    // The order is saved and Payment is still opening: another press.
    expect(orders.size).toBe(1);
    fireEvent.click(button("Placing order…"));
    await settled();
    expect(sent).toHaveLength(1);
  });

  it("keeps one reference when a refused order is sent again", async () => {
    answers = [429];
    mount();
    await confirm();
    // No order exists: only the refusal shows, with the focus.
    await waitFor(() => {
      expect(button(/Continue to payment|Review order/)).toBeVisible();
    });
    await waitFor(() => {
      expect(
        screen.getByRole("alert").contains(document.activeElement) ||
          document.activeElement?.contains(screen.getByRole("alert")),
      ).toBe(true);
    });
    expect(
      screen.queryByRole("region", { name: "Interrupted request" }),
    ).toBeNull();
    await send();
    await screen.findByText("Order page");
    expect(sent).toHaveLength(2);
    expect(new Set(sent).size).toBe(1);
  });

  it("shows a saved order when the page is opened again, and starts a separate one only on request", async () => {
    orders.set(reference, "buyer");
    const { router } = mount(`?quantity=2&request=${reference}`);
    const region = await card();
    await within(region).findByText(
      "Your order keeps its original choices. Open it to see its status.",
    );
    // A lost connection does not cost them the page.
    load = () => Promise.reject(new TypeError("Offline"));
    fireEvent.click(button("Start a separate new request"));
    await focused("Choose your options");
    expect(router.state.location.search).toBe("");
    expect(
      screen.queryByRole("region", { name: "Interrupted request" }),
    ).toBeNull();
    await confirm();
    await screen.findByText("Order page");
    expect(sent).toHaveLength(1);
    expect(sent[0]).not.toBe(reference);
  });

  it("offers the form under a reference no order was found for, and sends with it", async () => {
    mount(`?request=${reference}`);
    const region = await card();
    await within(region).findByText(/We haven’t found a saved order yet\./);
    await focused("Resume your request");
    await confirm();
    await screen.findByText("Order page");
    expect(sent).toEqual([reference]);
  });

  it("asks for sign-in with a return to the same request", async () => {
    user = shown = "";
    orders.set(reference, "buyer");
    const { router } = mount(`?request=${reference}`);
    const link = await screen.findByRole("link", {
      name: "Sign in to recover your request",
    });
    expect(link).toHaveAttribute(
      "href",
      "/login?returnTo=" +
        encodeURIComponent(
          router.state.location.pathname + `?request=${reference}`,
        ),
    );
    expect(
      screen.queryByRole("heading", { name: "Choose your options" }),
    ).toBeNull();
    // Signing in elsewhere is picked up without a press.
    user = "buyer";
    act(sessionChanged);
    await screen.findByRole("heading", { name: "Your request was saved" });
  });

  it("holds the form while the check fails, until it answers", async () => {
    lookup = () => Promise.reject(new TypeError("Offline"));
    mount(`?request=${reference}`);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn’t check whether your request was saved. Check again before you order.",
    );
    expect(
      screen.queryByRole("heading", { name: "Choose your options" }),
    ).toBeNull();
    let fail = () => {};
    lookup = () =>
      new Promise((_, reject) => {
        fail = () => {
          reject(new TypeError("Offline"));
        };
      });
    // The card takes the focus once; the person moves on from there.
    await waitFor(() => {
      expect(
        screen.getByRole("region", { name: "Interrupted request" }),
      ).toContainElement(document.activeElement as HTMLElement);
    });
    const check = button("Check saved request");
    check.focus();
    fireEvent.click(check);
    // Busy, still focused, and pressed once.
    expect(button("Check saved request")).toHaveAttribute("aria-busy", "true");
    expect(button("Check saved request")).toHaveFocus();
    await waitFor(() => {
      expect(get).toHaveBeenCalledTimes(4);
    });
    fireEvent.click(button("Check saved request"));
    fail();
    await screen.findByRole("alert");
    expect(get).toHaveBeenCalledTimes(4);
    lookup = null;
    fireEvent.click(button("Check saved request"));
    await screen.findByText(/We haven’t found a saved order yet\./);
    expect(
      screen.getByRole("heading", { name: "Choose your options" }),
    ).toBeVisible();
  });

  it("gives another person the plain form and their own reference", async () => {
    answers = ["cut"];
    const first = mount();
    await confirm();
    await screen.findByRole("button", {
      name: product.definition.supplier
        ? "Check this order"
        : "Retry reservation",
    });
    const { search } = first.router.state.location;
    first.unmount();
    user = shown = "someone-else";
    mount(search);
    await focused("Choose your options");
    expect(
      screen.queryByRole("region", { name: "Interrupted request" }),
    ).toBeNull();
    await confirm();
    await screen.findByText("Order page");
    expect(new Set(sent).size).toBe(2);
    expect(orders.get(sent[0] ?? "")).toBe("buyer");
  });

  it("shows an order that is theirs, whoever this tab says started it", async () => {
    // Someone else signed in from another tab before the request was sent.
    answers = ["cut"];
    const first = mount();
    user = "someone-else";
    await confirm();
    await screen.findByRole("button", {
      name: product.definition.supplier
        ? "Check this order"
        : "Retry reservation",
    });
    const { search } = first.router.state.location;
    first.unmount();
    shown = user;
    mount(search);
    await screen.findByRole("heading", { name: "Your request was saved" });
    expect(orders.get(sent[0] ?? "")).toBe("someone-else");
  });

  it("never shows the card while Payment opens after an order", async () => {
    let open = () => {};
    payment = new Promise((done) => {
      open = done;
    });
    mount();
    await confirm();
    await waitFor(() => {
      expect(orders.size).toBe(1);
    });
    await settled();
    expect(
      screen.queryByRole("region", { name: "Interrupted request" }),
    ).toBeNull();
    expect(
      screen.getByRole("heading", { name: "Review your purchase" }),
    ).toBeVisible();
    // Nor a doubt about an order that was saved, not even in passing.
    let doubted = false;
    const watch = new MutationObserver(() => {
      doubted ||= !!screen.queryByText("Check your saved order");
    });
    watch.observe(document.body, { childList: true, subtree: true });
    open();
    await screen.findByText("Order page");
    watch.disconnect();
    expect(doubted).toBe(false);
  });

  it("opens the same order again when its Payment page was interrupted", async () => {
    payment = new Promise(() => {});
    const { router } = mount();
    await confirm();
    await waitFor(() => {
      expect(orders.size).toBe(1);
    });
    // As "Skip to content" does.
    await act(() =>
      router.navigate({ search: router.state.location.search, hash: "#main" }),
    );
    await settled();
    expect(router.state.navigation.state).toBe("idle");
    payment = Promise.resolve();
    await send();
    await screen.findByText("Order page");
    expect(new Set(sent).size).toBe(1);
    expect(orders.size).toBe(1);
  });

  it("asks to continue, not to retry, once the retried order is saved", async () => {
    answers = ["cut"];
    payment = new Promise(() => {});
    const { router } = mount();
    await confirm();
    fireEvent.click(
      await screen.findByRole("button", {
        name: product.definition.supplier
          ? "Check this order"
          : "Retry reservation",
      }),
    );
    await waitFor(() => {
      expect(sent).toHaveLength(2);
    });
    await act(() =>
      router.navigate({ search: router.state.location.search, hash: "#main" }),
    );
    await settled();
    expect(
      screen.getByRole("button", { name: /^Continue to payment/ }),
    ).toBeEnabled();
    expect(
      screen.queryByRole("button", { name: /^(Retry|Check this)/ }),
    ).toBeNull();
    expect(new Set(sent).size).toBe(1);
  });

  it("does not call a saved order unsaved when they leave before Payment opens", async () => {
    payment = new Promise(() => {});
    const { router } = mount();
    await confirm();
    await waitFor(() => {
      expect(orders.size).toBe(1);
    });
    await act(() =>
      router.navigate({ search: router.state.location.search, hash: "#main" }),
    );
    await settled();
    await act(() => router.navigate("/elsewhere"));
    expect(
      screen.queryByRole("heading", { name: "Keep this purchase draft?" }),
    ).toBeNull();
    expect(router.state.location.pathname).toBe("/elsewhere");
  });

  it("does not send for whoever is signed in by the time it sends (#862)", async () => {
    const live = await liveSession("customer", (url) =>
      url.endsWith("/quote") ? quote() : { order_id: "" },
    );
    live.id = "buyer";
    // The first person the page sees; the test before had another.
    await get("/auth/session", sessionSchema, "customer");
    mount();
    await confirm(() => {
      // Another tab, and this page has already read it again.
      live.id = user = shown = "someone-else";
    });
    await settled();
    expect(live.writes.filter((write) => write.includes("reserve"))).toEqual(
      [],
    );
    expect(screen.queryByDisplayValue(/private/)).toBeNull();
    vi.unstubAllGlobals();
  });

  it("does not load the page again while the order is being sent", async () => {
    mount();
    await screen.findByRole("button", { name: "Continue" });
    load = () => Promise.reject(new TypeError("Offline"));
    answers = ["cut"];
    await confirm();
    await screen.findByRole("button", {
      name: product.definition.supplier
        ? "Check this order"
        : "Retry reservation",
    });
    expect(
      screen.getByRole("heading", { name: product.definition.title }),
    ).toBeVisible();
  });

  it("asks before leaving while the form waits out of sight", async () => {
    answers = [429];
    lookup = () => Promise.reject(new TypeError("Offline"));
    const { router } = mount();
    await confirm();
    await screen.findByText(/We couldn’t check whether your request was saved/);
    fireEvent.click(screen.getByRole("link", { name: "Shop" }));
    expect(
      await screen.findByRole("heading", { name: "Keep this purchase draft?" }),
    ).toBeVisible();
    expect(router.state.location.pathname).toMatch(/\/shop\/./);
  });

  it("empties the form once a check finds no one, or someone else, signed in", async () => {
    answers = [429];
    mount();
    // The session ends without a word to this page.
    const refuse = vi.mocked(post).getMockImplementation();
    vi.mocked(post).mockImplementation((...sending) => {
      if (sending[0].endsWith("reserve")) user = "";
      return refuse?.(...sending) ?? Promise.reject(new Error("No answer"));
    });
    await confirm();
    await screen.findByRole("link", {
      name: "Sign in to recover your request",
    });
    // Nothing of theirs is left: closing the tab asks nothing.
    await waitFor(() => {
      const closing = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(closing);
      expect(closing.defaultPrevented).toBe(false);
    });
    user = "someone-else";
    fireEvent.click(button("Check saved request"));
    await focused("Choose your options");
    expect(screen.queryByDisplayValue(/private/)).toBeNull();
    await settled();
    fireEvent.click(button("Continue"));
    expect(screen.getByLabelText("Player ID")).toHaveValue("");
  });

  it("stops at a check that is itself refused as signed out", async () => {
    lookup = () => {
      sessionChanged();
      return Promise.reject(refused(403));
    };
    mount(`?request=${reference}`);
    await screen.findByText(/We couldn’t check whether your request was saved/);
    await settled();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("checks again for a session that changes during a check", async () => {
    orders.set(reference, "buyer");
    let answer = () => {};
    lookup = () =>
      new Promise((_, reject) => {
        answer = () => {
          reject(new TypeError("Offline"));
        };
      });
    mount(`?request=${reference}`);
    await waitFor(() => {
      expect(get).toHaveBeenCalledTimes(2);
    });
    act(sessionChanged);
    lookup = null;
    answer();
    await screen.findByRole("heading", { name: "Your request was saved" });
  });

  it("keeps the card when a field is missing", async () => {
    mount(`?request=${reference}`);
    await screen.findByText(/We haven’t found a saved order yet\./);
    fireEvent.click(button("Continue"));
    fireEvent.click(button("Review order"));
    await waitFor(() => {
      expect(screen.getByLabelText("Player ID")).toBeInvalid();
    });
    expect(button("Check saved request")).toBeVisible();
  });

  it("keeps the card on a missing field after the same person signs in again", async () => {
    answers = [429];
    mount();
    const refuse = vi.mocked(post).getMockImplementation();
    vi.mocked(post).mockImplementation((...sending) => {
      if (sending[0].endsWith("reserve")) user = "";
      return refuse?.(...sending) ?? Promise.reject(new Error("No answer"));
    });
    await confirm();
    await screen.findByRole("link", {
      name: "Sign in to recover your request",
    });
    // In another tab, and this page only learns it from the check.
    user = "buyer";
    fireEvent.click(button("Check saved request"));
    await screen.findByText(/We haven’t found a saved order yet\./);
    await settled();
    fireEvent.click(button("Continue"));
    fireEvent.click(button("Review order"));
    await waitFor(() => {
      expect(screen.getByLabelText("Player ID")).toBeInvalid();
    });
    expect(button("Check saved request")).toBeVisible();
  });

  it("shows the card in place of a refusal once the session changes", async () => {
    answers = [429];
    mount();
    await confirm();
    await screen.findByRole("alert");
    act(sessionChanged);
    await screen.findByText(/We haven’t found a saved order yet\./);
    expect(screen.queryByRole("alert")).toBeNull();
    await settled();
    fireEvent.click(button("Continue"));
    expect(screen.getByLabelText("Player ID")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("ignores a reference that is not one", async () => {
    mount("?request=../bad");
    await screen.findByRole("heading", { name: "Choose your options" });
    expect(get).not.toHaveBeenCalled();
  });
});
