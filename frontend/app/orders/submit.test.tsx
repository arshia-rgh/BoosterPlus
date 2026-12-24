import "../../tests/dialog";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter, RouterProvider, createMemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import RequestJourney from "./request-recovery";
import SubmitOrder from "./submit";
import { get, post, APIError, type Session } from "../identity/api";
import { emptyVariant } from "../catalog/model";
import { notifyPersonChanged } from "../identity/portal";
import { z } from "../validation";

afterEach(() => {
  vi.useRealTimers();
});
vi.mock("../identity/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
afterEach(() => vi.clearAllMocks());
const session: Session = {
  portal: "customer",
  csrf_token: "x".repeat(48),
  user: {
    portal: "customer",
    id: "buyer",
    email: "buyer@example.test",
    display_name: "Buyer",
    role: "customer",
    staff_alias: "",
    suspended: false,
    mfa_enabled: false,
    notify_updates: true,
  },
  google_enabled: false,
  google_linked: false,
  mfa_required: false,
  capabilities: ["account"],
  terms_version: "terms-v2",
  terms_url: "/terms",
};
it("requires explicit price acceptance and reuses the idempotency key after an uncertain failure", async () => {
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.includes("/me/order-requests/") ? { order_id: "" } : session,
    ),
  );
  vi.mocked(post).mockRejectedValue(
    new APIError("A connection failed. Retry this request."),
  );
  const busy = vi.fn();
  render(
    <MemoryRouter>
      <SubmitOrder
        slug="game"
        service="boost"
        releaseID="release"
        pack="pack"
        variant={{
          ...emptyVariant("basic"),
          amount_minor: "1234",
          currency: "USD",
        }}
        answers={{ mode: "solo" }}
        coupon=""
        estimate={null}
        setBusy={busy}
      />
    </MemoryRouter>,
  );
  const submit = await screen.findByRole("button", {
    name: "Continue to payment",
  });
  expect(
    screen.getByRole("heading", { name: "Review your order" }),
  ).toHaveFocus();
  // Pressing without the tick names the checkbox and sends nothing.
  fireEvent.click(submit);
  expect(await screen.findByText("Tick this box to continue.")).toBeVisible();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByLabelText(
      "I accept the order terms and this price. (version terms-v2)",
    ),
  );
  fireEvent.click(submit);
  await screen.findByRole("alert");
  await waitFor(() => {
    expect(submit).toBeEnabled();
  });
  fireEvent.click(submit);
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(2);
  });
  const first = vi.mocked(post).mock.calls[0]?.[1],
    second = vi.mocked(post).mock.calls[1]?.[1];
  expect(first).toEqual(second);
  expect(first).toMatchObject({
    kind: "package",
    expected_amount: "1234",
    expected_coupon_version: 0,
    terms_version: "terms-v2",
    accept_terms: true,
  });
  expect(typeof (first as { request_key: unknown }).request_key).toBe("string");
  expect(busy).toHaveBeenCalledWith(true);
});
it("commits the request reference to the address before submitting", async () => {
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.includes("/me/order-requests/") ? { order_id: "" } : session,
    ),
  );
  vi.mocked(post).mockResolvedValue({ order: { id: "new-order" } });
  let commit = () => {};
  const held = new Promise<void>((resolve) => {
    commit = resolve;
  });
  let loads = 0;
  const router = createMemoryRouter(
    [
      {
        path: "/order",
        loader: async () => {
          if (loads++ > 0) await held;
          return null;
        },
        element: (
          <SubmitOrder
            slug="game"
            service="boost"
            releaseID="release"
            pack="pack"
            variant={{
              ...emptyVariant("basic"),
              amount_minor: "1234",
              currency: "USD",
            }}
            answers={{ mode: "solo" }}
            coupon=""
            estimate={null}
            setBusy={vi.fn()}
          />
        ),
      },
      { path: "/orders/:id", element: <h1>Saved order</h1> },
      { path: "/orders/:id/:section", element: <h1>Saved order</h1> },
    ],
    { initialEntries: ["/order"] },
  );
  render(<RouterProvider router={router} />);
  const submit = await screen.findByRole("button", {
    name: "Continue to payment",
  });
  fireEvent.click(
    screen.getByLabelText(
      "I accept the order terms and this price. (version terms-v2)",
    ),
  );
  fireEvent.click(submit);
  await waitFor(() => {
    expect(loads).toBe(2);
  });
  expect(router.state.location.search).not.toContain("request=");
  expect(post).not.toHaveBeenCalled();
  commit();
  await screen.findByRole("heading", { name: "Saved order" });
  expect(post).toHaveBeenCalledOnce();
});
it("requires completion of the staff second factor before an order can be submitted", async () => {
  vi.mocked(get).mockResolvedValue({
    ...session,
    mfa_required: true,
    capabilities: [],
  });
  render(
    <MemoryRouter>
      <SubmitOrder
        slug="game"
        service="boost"
        releaseID="release"
        pack=""
        answers={{}}
        coupon=""
        estimate={null}
        setBusy={vi.fn()}
      />
    </MemoryRouter>,
  );
  expect(
    await screen.findByRole("link", {
      name: "Sign in to continue",
    }),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Request a quote" }),
  ).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});

it("uses local sign-in return and ignores stale session responses", async () => {
  let older: ((value: Session) => void) | undefined;
  vi.mocked(get).mockResolvedValueOnce({
    ...session,
    user: null,
    capabilities: [],
  });
  render(
    <MemoryRouter>
      <SubmitOrder
        slug="game"
        service="boost"
        releaseID="release"
        pack=""
        answers={{ mode: "duo" }}
        coupon=""
        estimate={null}
        setBusy={vi.fn()}
      />
    </MemoryRouter>,
  );
  const link = await screen.findByRole("link", {
    name: "Sign in to continue",
  });
  expect(link).toHaveAttribute("href", "/login?returnTo=%2F%3Fstep%3Dreview");
  expect(link).not.toHaveAttribute("target");
  vi.mocked(get)
    .mockImplementationOnce(
      () =>
        new Promise<Session>((resolve) => {
          older = resolve;
        }),
    )
    .mockResolvedValueOnce(session);
  fireEvent(window, new Event("focus"));
  fireEvent(
    window,
    new CustomEvent("boosterplus:session-changed", {
      detail: { portal: "customer" },
    }),
  );
  expect(
    await screen.findByRole("button", { name: "Request a quote" }),
  ).toBeInTheDocument();
  older?.({ ...session, user: null, capabilities: [] });
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Request a quote" }),
    ).toBeInTheDocument(),
  );
  expect(post).not.toHaveBeenCalled();
  vi.mocked(get).mockRejectedValueOnce(new APIError("Session unavailable"));
  fireEvent(window, new Event("focus"));
  await screen.findByText("Session unavailable");
  expect(
    screen.queryByRole("button", { name: "Request a quote" }),
  ).not.toBeInTheDocument();
});

const packageProps = {
  slug: "game",
  service: "boost",
  releaseID: "release",
  pack: "pack",
  answers: {},
  coupon: "",
  estimate: null,
  setBusy: vi.fn(),
};
const variant = {
  ...emptyVariant("basic"),
  amount_minor: "1234",
  currency: "USD",
};
function signedIn() {
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.includes("/me/order-requests/") ? { order_id: "" } : session,
    ),
  );
}

it("keeps the tick and any error when the buyer returns from the terms tab", async () => {
  signedIn();
  vi.mocked(post).mockRejectedValue(new APIError("A connection failed."));
  render(
    <MemoryRouter>
      <SubmitOrder {...packageProps} variant={variant} />
    </MemoryRouter>,
  );
  const consent = await screen.findByRole("checkbox");
  fireEvent.click(consent);
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  await screen.findByText("A connection failed.");
  fireEvent(window, new Event("focus"));
  await act(() => Promise.resolve());
  await act(() => Promise.resolve());
  expect(consent).toBeChecked();
  expect(screen.getByText("A connection failed.")).toBeVisible();
});

it("clears the tick when the reviewed price changes", async () => {
  signedIn();
  const view = (amount: string) => (
    <MemoryRouter>
      <SubmitOrder
        {...packageProps}
        variant={{ ...variant, amount_minor: amount }}
      />
    </MemoryRouter>
  );
  const { rerender } = render(view("1234"));
  fireEvent.click(await screen.findByRole("checkbox"));
  expect(screen.getByRole("checkbox")).toBeChecked();
  rerender(view("1300"));
  expect(screen.getByRole("checkbox")).not.toBeChecked();
});

it("reviews a package in layers with what happens next and returns to the form on close", async () => {
  signedIn();
  const onClose = vi.fn();
  render(
    <MemoryRouter>
      <SubmitOrder
        {...packageProps}
        variant={variant}
        item="Mythic climb · Standard"
        buying={[{ label: "Target rank", value: "Mythic" }]}
        details={[{ label: "Region", value: "Europe" }]}
        onClose={onClose}
      />
    </MemoryRouter>,
  );
  const dialog = await screen.findByRole("dialog", {
    name: "Review your order",
  });
  await within(dialog).findByRole("button", { name: "Continue to payment" });
  expect(dialog).toHaveTextContent("Mythic climb · Standard");
  expect(
    within(dialog).getByRole("region", { name: "What you’re buying" }),
  ).toHaveTextContent("Target rankMythic");
  expect(
    within(dialog).getByRole("region", { name: "Your details" }),
  ).toHaveTextContent("RegionEurope");
  const next = within(dialog).getByRole("region", {
    name: "What happens next",
  });
  expect(next).toHaveTextContent(
    /Pay from your PLAYORA wallet on the next screen/,
  );
  expect(next).toHaveTextContent(/We assign a booster/);
  // Details twice: the wide back link and the phone's plain name (#660).
  expect(
    within(dialog).getByRole("list", { name: "Checkout steps" }),
  ).toHaveTextContent("1 Choose2 DetailsDetails3 Review4 Pay");
  expect(
    within(dialog)
      .getByRole("list", { name: "Checkout steps" })
      .querySelector('[aria-current="step"]'),
  ).toHaveTextContent("Review");
  expect(dialog).toHaveTextContent("We check availability when you continue.");
  expect(dialog).not.toHaveTextContent(/saved agreement/);
  // Consent terms are visible, never inside a collapsed disclosure.
  const terms = within(dialog).getByRole("link", {
    name: "Open full terms in a new tab",
  });
  expect(terms).toHaveAttribute("href", "/terms?version=terms-v2");
  expect(terms).toHaveAttribute("target", "_blank");
  expect(terms.closest("details, .disclosure")).toBeNull();
  expect(terms).toBeVisible();
  fireEvent.click(within(dialog).getByRole("button", { name: "Close form" }));
  expect(onClose).toHaveBeenCalledOnce();
});

it("shows a quote request without a price and says nothing is charged", async () => {
  signedIn();
  render(
    <MemoryRouter>
      <SubmitOrder {...packageProps} pack="" />
    </MemoryRouter>,
  );
  const dialog = await screen.findByRole("dialog", {
    name: "Review your boost request",
  });
  await within(dialog).findByRole("button", { name: "Request a quote" });
  expect(dialog).not.toHaveTextContent(/USD/);
  expect(
    within(dialog).getByRole("region", { name: "What happens next" }),
  ).toHaveTextContent(/Sending is free/);
  expect(dialog).toHaveTextContent("We’ll review your goal and send a quote.");
  expect(
    within(dialog)
      .getByRole("list", { name: "Configure your boost" })
      .querySelector('[aria-current="step"]'),
  ).toHaveTextContent("Review");
  expect(
    within(dialog).queryByRole("list", { name: "Checkout steps" }),
  ).toBeNull();
  expect(
    within(dialog).getByLabelText(
      "I accept the order terms and ask for a price. (version terms-v2)",
    ),
  ).toBeInTheDocument();
});

it("gives a signed-out package buyer a sign-in return that reopens the review", async () => {
  vi.mocked(get).mockResolvedValue({
    ...session,
    user: null,
    capabilities: [],
  });
  render(
    <MemoryRouter>
      <SubmitOrder {...packageProps} variant={variant} />
    </MemoryRouter>,
  );
  const dialog = await screen.findByRole("dialog");
  const link = await within(dialog).findByRole("link", {
    name: "Sign in to continue",
  });
  expect(link.getAttribute("href")).toContain(
    encodeURIComponent("?variant=basic&step=review"),
  );
});

it("blocks closing while an order is being created", async () => {
  signedIn();
  vi.mocked(post).mockImplementation(() => new Promise(() => {}));
  const onClose = vi.fn();
  render(
    <MemoryRouter>
      <SubmitOrder {...packageProps} variant={variant} onClose={onClose} />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Close form" })).toBeDisabled();
  });
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
  expect(onClose).not.toHaveBeenCalled();
});

it("drops a package's step param on close so a reload does not reopen the review", async () => {
  signedIn();
  const router = createMemoryRouter(
    [
      {
        path: "/package",
        element: <SubmitOrder {...packageProps} variant={variant} />,
      },
    ],
    { initialEntries: ["/package?variant=basic&step=review&coupon=SAVE"] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByRole("checkbox");
  fireEvent.click(screen.getByRole("button", { name: "Close form" }));
  await waitFor(() => {
    expect(router.state.location.search).toBe("?variant=basic&coupon=SAVE");
  });
});

it("leaves a custom request's step param with its journey on close", async () => {
  signedIn();
  const router = createMemoryRouter(
    [{ path: "/service", element: <SubmitOrder {...packageProps} pack="" /> }],
    { initialEntries: ["/service?step=review"] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByRole("checkbox");
  fireEvent.click(screen.getByRole("button", { name: "Close form" }));
  await act(() => Promise.resolve());
  expect(router.state.location.search).toBe("?step=review");
});

it("reviews an estimate as provisional and gives quote-specific consent feedback", async () => {
  signedIn();
  render(
    <MemoryRouter>
      <SubmitOrder
        {...packageProps}
        pack=""
        estimate={{
          release_id: "release",
          version: 1,
          evaluator: "pricing-v1",
          expires_at: "2099-01-01T00:00:00Z",
          outcome: "estimated",
          currency: "USD",
          amount_minor: "2400",
          answers: {},
          lines: [],
          issues: [],
        }}
      />
    </MemoryRouter>,
  );
  const review = await screen.findByRole("dialog", {
    name: "Review your boost request",
  });
  expect(
    within(review).getByRole("region", { name: "Your request" }),
  ).toHaveTextContent(/Estimate.*24.00/);
  expect(
    review.querySelector(".boost-review-estimate .money"),
  ).toHaveTextContent(/^USD 24\.00$/);
  expect(review).toHaveAttribute("data-money-dialog");
  expect(review).toHaveTextContent(
    "You’ll review the final price before deciding whether to pay.",
  );
  fireEvent.click(
    await within(review).findByRole("button", { name: "Request a quote" }),
  );
  await waitFor(() =>
    expect(within(review).getByRole("checkbox")).toHaveAccessibleDescription(
      "Tick this box to continue.",
    ),
  );
  expect(post).not.toHaveBeenCalled();
});

it("retries the sign-in check in the open review without submitting", async () => {
  vi.mocked(get)
    .mockRejectedValueOnce(new APIError("Connection failed."))
    .mockResolvedValueOnce(session);
  render(
    <MemoryRouter>
      <SubmitOrder {...packageProps} variant={variant} />
    </MemoryRouter>,
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Check sign-in again" }),
  );
  expect(await screen.findByRole("checkbox")).not.toBeChecked();
  expect(post).not.toHaveBeenCalled();
});

it("opens a new package order on its Payment tab with focus asked for", async () => {
  signedIn();
  vi.mocked(post).mockResolvedValue({ order: { id: "new-order" } });
  const router = createMemoryRouter(
    [
      {
        path: "/package",
        element: <SubmitOrder {...packageProps} variant={variant} />,
      },
      { path: "/orders/:id", element: <h1>Saved order</h1> },
      { path: "/orders/:id/:section", element: <h1>Saved order</h1> },
    ],
    { initialEntries: ["/package"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  await screen.findByRole("heading", { name: "Saved order" });
  expect(router.state.location.pathname).toBe("/orders/new-order/payment");
  expect(router.state.location.search).toBe("");
  expect(router.state.location.state).toEqual({ focusPayment: true });
});

it("keeps a custom request on its order overview after sending", async () => {
  signedIn();
  vi.mocked(post).mockResolvedValue({ order: { id: "new-request" } });
  const router = createMemoryRouter(
    [
      { path: "/service", element: <SubmitOrder {...packageProps} pack="" /> },
      { path: "/orders/:id", element: <h1>Saved order</h1> },
      { path: "/orders/:id/:section", element: <h1>Saved order</h1> },
    ],
    { initialEntries: ["/service"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Request a quote" }));
  await screen.findByRole("heading", { name: "Saved order" });
  expect(router.state.location.pathname).toBe("/orders/new-request");
  expect(router.state.location.search).toBe("");
});

it("names a changed price and offers to check again", async () => {
  signedIn();
  const conflict = Object.assign(new APIError("Price changed upstream."), {
    status: 409,
    code: "order_conflict",
  });
  vi.mocked(post).mockRejectedValue(conflict);
  const refresh = vi.fn(() => Promise.resolve());
  render(
    <MemoryRouter>
      <SubmitOrder
        {...packageProps}
        variant={variant}
        onRefreshPackage={refresh}
      />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "We couldn’t confirm your order yet.",
  );
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Check again" }));
  await waitFor(() => {
    expect(refresh).toHaveBeenCalledOnce();
  });
});

it("keeps Continue pressable and points at the empty consent box", async () => {
  signedIn();
  render(
    <MemoryRouter>
      <SubmitOrder {...packageProps} variant={variant} />
    </MemoryRouter>,
  );
  const submit = await screen.findByRole("button", {
    name: "Continue to payment",
  });
  expect(submit).toBeEnabled();
  fireEvent.click(submit);
  const consent = screen.getByLabelText(
    "I accept the order terms and this price. (version terms-v2)",
  );
  await waitFor(() => {
    expect(consent).toHaveFocus();
  });
  expect(consent).toHaveAttribute("aria-invalid", "true");
  expect(consent).toHaveAccessibleDescription("Tick this box to continue.");
  expect(post).not.toHaveBeenCalled();
  expect(get).not.toHaveBeenCalledWith(
    expect.stringContaining("/me/order-requests/"),
    expect.anything(),
    expect.anything(),
  );
  // Ticking clears the note; the order is then sent once.
  vi.mocked(post).mockResolvedValue({ order: { id: "new-order" } });
  fireEvent.click(consent);
  expect(consent).not.toHaveAttribute("aria-invalid");
  fireEvent.click(submit);
  await waitFor(() => {
    expect(post).toHaveBeenCalledOnce();
  });
});

it("shows the versioned terms in the consent box and the server's discount lines", async () => {
  vi.useFakeTimers({ now: new Date("2026-11-15T12:00:00Z"), toFake: ["Date"] });
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.startsWith("/site/legal/versions/")
        ? {
            kind: "legal",
            version: 4,
            release_id: "release-4",
            label: "terms-v2",
            data: { text: "Section 1. Orders are bound to the agreed price." },
            updated_at: "2026-11-03T10:00:00Z",
          }
        : path.includes("/me/order-requests/")
          ? { order_id: "" }
          : session,
    ),
  );
  render(
    <MemoryRouter>
      <SubmitOrder
        {...packageProps}
        variant={variant}
        variantPrice={{
          currency: "USD",
          amount_minor: "1000",
          original_minor: "1250",
          discount: { percent_off: 20, amount_off_minor: "250", token: "t" },
        }}
      />
    </MemoryRouter>,
  );
  const dialog = await screen.findByRole("dialog");
  const box = await within(dialog).findByRole("region", {
    name: "Order terms",
  });
  expect(box).toHaveTextContent(
    "Section 1. Orders are bound to the agreed price.",
  );
  expect(box.closest(".disclosure")).toBeNull();
  expect(
    within(dialog).getByRole("checkbox", {
      name: "I accept the order terms and this price. (version terms-v2, 3 Nov)",
    }),
  ).not.toBeChecked();
  const lines = within(dialog)
    .getAllByRole("term")
    .map((node) => node.textContent);
  expect(lines).toEqual(
    expect.arrayContaining(["Subtotal", "Discount (−20%)", "Total"]),
  );
  expect(dialog).toHaveTextContent("−USD 2.50");
});

it("links completed steps back to the form with the draft kept (§6.5)", async () => {
  signedIn();
  const onClose = vi.fn();
  render(
    <MemoryRouter>
      <SubmitOrder {...packageProps} variant={variant} onClose={onClose} />
    </MemoryRouter>,
  );
  const dialog = await screen.findByRole("dialog", {
    name: "Review your order",
  });
  const steps = within(dialog).getByRole("list", { name: "Checkout steps" });
  // The current and later steps stay text.
  expect(
    within(steps).queryByRole("button", { name: /Review|Pay/ }),
  ).toBeNull();
  fireEvent.click(
    within(steps).getByRole("button", { name: "Details (go back)" }),
  );
  expect(onClose).toHaveBeenCalledOnce();
});

it("shows the below-one-percent unit and exact cent saving on the price review", async () => {
  signedIn();
  render(
    <MemoryRouter>
      <SubmitOrder
        {...packageProps}
        variant={variant}
        variantPrice={{
          currency: "GBP",
          amount_minor: "1000",
          original_minor: "1001",
          discount: { percent_off: 0, amount_off_minor: "1", token: "tiny" },
        }}
      />
    </MemoryRouter>,
  );
  const dialog = await screen.findByRole("dialog", {
    name: "Review your order",
  });
  expect(
    within(dialog).getByText("Discount (<1%)").closest("div"),
  ).toHaveTextContent("−GBP 0.01");
  expect(dialog).not.toHaveTextContent("−0%");
});

it("sends a custom request back to its goal step", async () => {
  signedIn();
  const onClose = vi.fn(),
    onEditGoal = vi.fn();
  render(
    <MemoryRouter>
      <SubmitOrder
        {...packageProps}
        pack=""
        onClose={onClose}
        onEditGoal={onEditGoal}
      />
    </MemoryRouter>,
  );
  const dialog = await screen.findByRole("dialog", {
    name: "Review your boost request",
  });
  const steps = within(dialog).getByRole("list", {
    name: "Configure your boost",
  });
  fireEvent.click(
    within(steps).getByRole("button", { name: "Goal (go back)" }),
  );
  expect(onEditGoal).toHaveBeenCalledOnce();
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.click(
    within(steps).getByRole("button", { name: "Details (go back)" }),
  );
  expect(onClose).toHaveBeenCalledOnce();
});
it("opens the review only once sign-in and the terms box have answered, so the total is placed once (Y1)", async () => {
  let answerTerms: (value: unknown) => void = () => undefined;
  const terms = new Promise((resolve) => {
    answerTerms = resolve;
  });
  vi.mocked(get).mockImplementation((path) =>
    path.startsWith("/site/legal/versions/")
      ? terms
      : Promise.resolve(
          path.includes("/me/order-requests/") ? { order_id: "" } : session,
        ),
  );
  const { baseElement } = render(
    <MemoryRouter>
      <SubmitOrder {...packageProps} variant={variant} />
    </MemoryRouter>,
  );
  const dialog = () => baseElement.querySelector("dialog.purchase-review");
  await waitFor(() => {
    expect(get).toHaveBeenCalledWith(
      "/site/legal/versions/terms-v2",
      expect.anything(),
      undefined,
      expect.anything(),
    );
  });
  // Mounted, but not shown: the terms box would arrive after the first frame.
  expect(dialog()).not.toHaveAttribute("open");
  await act(async () => {
    answerTerms({
      kind: "legal",
      version: 4,
      release_id: "release-4",
      label: "terms-v2",
      data: { text: "Section 1. Orders are bound to the agreed price." },
      updated_at: "2026-11-03T10:00:00Z",
    });
    await terms;
  });
  await waitFor(() => {
    expect(dialog()).toHaveAttribute("open");
  });
  expect(
    within(dialog() as HTMLElement).getByRole("region", {
      name: "Order terms",
    }),
  ).toHaveTextContent("Section 1. Orders are bound to the agreed price.");
  expect(
    screen.getByRole("heading", { name: "Review your order" }),
  ).toHaveFocus();
});
it("still opens the review when the terms read fails (Y1)", async () => {
  vi.mocked(get).mockImplementation((path) =>
    path.startsWith("/site/legal/versions/")
      ? Promise.reject(new APIError("unavailable"))
      : Promise.resolve(
          path.includes("/me/order-requests/") ? { order_id: "" } : session,
        ),
  );
  const { baseElement } = render(
    <MemoryRouter>
      <SubmitOrder {...packageProps} variant={variant} />
    </MemoryRouter>,
  );
  await waitFor(() => {
    expect(baseElement.querySelector("dialog.purchase-review")).toHaveAttribute(
      "open",
    );
  });
  expect(
    screen.getByRole("link", { name: /full terms|terms/i }),
  ).toBeInTheDocument();
});

// Card #916: a lost answer is not a refusal; the order may exist.
it.each([
  ["Continue to payment", "order", true],
  ["Request a quote", "request", false],
] as const)(
  "says the result is unknown when %s loses a second answer",
  async (name, thing, packaged) => {
    const unknown = `We don’t know yet whether your ${thing} went through. Trying again won’t create a second ${thing}.`;
    const lost = () =>
      Object.assign(new APIError("That didn't go through. Try again."), {
        status: 503,
      });
    let checks: "none" | "fail" = "none";
    vi.mocked(get).mockImplementation((path) => {
      if (!path.includes("/me/order-requests/"))
        return Promise.resolve(session);
      return checks === "none"
        ? Promise.resolve({ order_id: "" })
        : Promise.reject(lost());
    });
    vi.mocked(post).mockRejectedValue(lost());
    render(
      <MemoryRouter>
        <RequestJourney>
          <SubmitOrder
            slug="game"
            service="boost"
            releaseID="release"
            pack="pack"
            variant={
              packaged
                ? {
                    ...emptyVariant("basic"),
                    amount_minor: "1234",
                    currency: "USD",
                  }
                : undefined
            }
            answers={{}}
            coupon=""
            estimate={null}
            setBusy={vi.fn()}
          />
        </RequestJourney>
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole("checkbox"));
    const press = async (sends: number) => {
      fireEvent.click(await screen.findByRole("button", { name }));
      await waitFor(() => {
        expect(post).toHaveBeenCalledTimes(sends);
        expect(screen.getByRole("button", { name })).not.toHaveAttribute(
          "aria-busy",
        );
      });
    };
    // The server answers that nothing was saved: then it did fail.
    await press(1);
    await waitFor(() => {
      expect(screen.getByText(/didn.t go through/)).toBeVisible();
    });
    // Second answer lost, and the check for a saved order fails too.
    vi.mocked(post).mockImplementationOnce(() => {
      checks = "fail";
      return Promise.reject(lost());
    });
    await press(2);
    await waitFor(() => {
      expect(screen.getByText(unknown)).toBeVisible();
    });
    const review = screen.getByRole("dialog");
    expect(within(review).queryByText(/didn.t go through/)).toBeNull();
    expect(screen.getByRole("checkbox")).toBeChecked();
    // Asking first fails as well: nothing new was sent, still unknown.
    fireEvent.click(screen.getByRole("button", { name }));
    await waitFor(() => {
      expect(within(review).getByText(unknown)).toBeVisible();
    });
    expect(post).toHaveBeenCalledTimes(2);
    // A refusal says its own reason.
    checks = "none";
    vi.mocked(post).mockRejectedValueOnce(
      Object.assign(new APIError("This game is paused."), { status: 422 }),
    );
    await press(3);
    expect(await screen.findByText("This game is paused.")).toBeVisible();
    expect(screen.queryByText(unknown)).toBeNull();
  },
);

it("keeps an unknown result when the review closes or the sign-in check fails", async () => {
  const down = () =>
    Object.assign(new APIError("That didn't go through. Try again."), {
      status: 503,
    });
  let failing: "none" | "checks" | "all" = "none";
  vi.mocked(get).mockImplementation((path) =>
    path.includes("/me/order-requests/")
      ? failing === "none"
        ? Promise.resolve({ order_id: "" })
        : Promise.reject(down())
      : failing === "all"
        ? Promise.reject(down())
        : Promise.resolve(session),
  );
  vi.mocked(post).mockRejectedValue(down());
  function Form() {
    const [open, setOpen] = useState(true);
    return open ? (
      <SubmitOrder
        {...packageProps}
        variant={variant}
        onClose={() => {
          setOpen(false);
        }}
      />
    ) : (
      <button
        onClick={() => {
          setOpen(true);
        }}
      >
        Review again
      </button>
    );
  }
  render(
    <MemoryRouter>
      <RequestJourney>
        <Form />
      </RequestJourney>
    </MemoryRouter>,
  );
  const send = async (sends: number) => {
    fireEvent.click(
      await screen.findByRole("button", { name: "Continue to payment" }),
    );
    await waitFor(() => {
      expect(post).toHaveBeenCalledTimes(sends);
      expect(
        screen.getByRole("button", { name: "Continue to payment" }),
      ).not.toHaveAttribute("aria-busy");
    });
  };
  const unknown = /We don’t know yet whether your order went through/;
  fireEvent.click(await screen.findByRole("checkbox"));
  await send(1);
  vi.mocked(post).mockImplementationOnce(() => {
    failing = "checks";
    return Promise.reject(down());
  });
  await send(2);
  await waitFor(() => {
    expect(screen.getByText(unknown)).toBeVisible();
  });
  // The box behind the review doesn't call the order failed either.
  expect(
    screen.getByRole("heading", { name: "Resume your request", hidden: true })
      .parentElement,
  ).toHaveTextContent(
    "We couldn’t check whether your request was saved. Check again before you order.",
  );
  expect(document.body).not.toHaveTextContent(/didn.t go through/);
  // Closed and opened again: the same order may still exist.
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Back" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Review again" }));
  fireEvent.click(await screen.findByRole("checkbox"));
  await send(2);
  expect(await screen.findByText(unknown)).toBeVisible();
  // Coming back from the terms tab while the server still fails.
  failing = "all";
  fireEvent(window, new Event("focus"));
  await screen.findByRole("button", { name: "Check sign-in again" });
  const review = within(screen.getByRole("dialog"));
  expect(review.getByText(unknown)).toBeVisible();
  expect(review.queryByText(/didn.t go through/)).toBeNull();
});

it("doesn’t call an order unknown that never left the browser", async () => {
  let failing = false;
  vi.mocked(get).mockImplementation((path) =>
    path.includes("/me/order-requests/")
      ? failing
        ? Promise.reject(new TypeError("offline"))
        : Promise.resolve({ order_id: "" })
      : Promise.resolve(session),
  );
  vi.mocked(post).mockRejectedValueOnce(new TypeError("lost"));
  render(
    <MemoryRouter>
      <RequestJourney>
        <SubmitOrder {...packageProps} variant={variant} />
      </RequestJourney>
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  await waitFor(() => {
    expect(screen.getByText(/couldn’t reach PLAYORA/)).toBeVisible();
  });
  // The real post() reads its session first, and that read fails.
  const real =
    await vi.importActual<typeof import("../identity/api")>("../identity/api");
  const offline = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new TypeError("offline"));
  vi.mocked(post).mockImplementationOnce((...args) => {
    failing = true;
    return real.post(...args);
  });
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  await waitFor(() => {
    expect(offline).toHaveBeenCalled();
    expect(
      within(screen.getByRole("dialog")).getByText(/couldn’t reach PLAYORA/),
    ).toBeVisible();
  });
  expect(offline).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(/We don’t know yet/)).toBeNull();
  offline.mockRestore();
});

it("forgets a lost answer once the server answers or someone else signs in", async () => {
  const down = () =>
    Object.assign(new APIError("That didn't go through. Try again."), {
      status: 503,
    });
  let checks: ("none" | "fail")[] = [];
  vi.mocked(get).mockImplementation((path) =>
    path.includes("/me/order-requests/")
      ? checks.shift() === "fail"
        ? Promise.reject(down())
        : Promise.resolve({ order_id: "" })
      : Promise.resolve(session),
  );
  vi.mocked(post).mockRejectedValue(down());
  render(
    <MemoryRouter>
      <RequestJourney>
        <SubmitOrder {...packageProps} variant={variant} />
      </RequestJourney>
    </MemoryRouter>,
  );
  // The page hides the review while it checks for a saved order.
  const press = async () => {
    const button = await screen.findByRole("button", {
      name: "Continue to payment",
    });
    await waitFor(() => {
      expect(button).not.toHaveAttribute("aria-busy");
    });
    fireEvent.click(button);
  };
  const failed = /We couldn’t check whether your request was saved/;
  const unknown = /We don’t know yet whether your order went through/;
  fireEvent.click(await screen.findByRole("checkbox"));
  // First the server says that nothing was saved.
  checks = ["none", "none"];
  await press();
  await screen.findByText(/haven’t found a saved order/);
  // Sent again, the answer is lost, and the check after it fails.
  checks = ["none", "fail"];
  await press();
  await waitFor(() => {
    expect(document.body).toHaveTextContent(failed);
    expect(document.body).toHaveTextContent(unknown);
  });
  // The earlier answer would now say "submit" right under "check again".
  expect(document.body).not.toHaveTextContent(/haven’t found a saved order/);
  // The next press can't ask first, but the check after it is answered.
  checks = ["fail", "none"];
  await press();
  // The box is away while the request runs, so wait for it to be back.
  await waitFor(() => {
    expect(document.body).toHaveTextContent(/haven’t found a saved order/);
    expect(document.body).not.toHaveTextContent(failed);
  });
  expect(document.body).not.toHaveTextContent(unknown);
  expect(post).toHaveBeenCalledTimes(2);
  // Lost again; then someone else signs in.
  checks = ["none", "fail"];
  await press();
  await waitFor(() => {
    expect(document.body).toHaveTextContent(unknown);
  });
  checks = ["fail"];
  act(() => {
    notifyPersonChanged("customer");
  });
  await waitFor(() => {
    expect(document.body).toHaveTextContent(failed);
  });
  expect(document.body).not.toHaveTextContent(unknown);
});

it("knows that nothing was sent when the page changes before the send", async () => {
  const real =
    await vi.importActual<typeof import("../identity/api")>("../identity/api");
  const reply = vi.spyOn(globalThis, "fetch").mockImplementation(() => {
    window.history.pushState(null, "", "/elsewhere");
    return Promise.resolve(Response.json(session));
  });
  const error: unknown = await real
    .post("/orders", {}, z.unknown())
    .catch((cause: unknown) => cause);
  expect((error as Error).message).toMatch(/portal changed/);
  expect(reply).toHaveBeenCalledTimes(1);
  expect(real.notSent(error)).toBe(true);
  // An answer to the order itself is never "not sent".
  reply.mockImplementation((input) =>
    Promise.resolve(
      String(input instanceof Request ? input.url : input).includes("/orders")
        ? new Response("", { status: 503 })
        : Response.json(session),
    ),
  );
  const lost: unknown = await real
    .post("/orders", {}, z.unknown())
    .catch((cause: unknown) => cause);
  expect(lost).toBeInstanceOf(Error);
  expect(real.notSent(lost)).toBe(false);
  reply.mockRestore();
  window.history.pushState(null, "", "/");
});

it("says it didn’t go through when nothing was sent yet", async () => {
  vi.mocked(get).mockImplementation((path) =>
    path.includes("/me/order-requests/")
      ? Promise.reject(
          Object.assign(new APIError("That didn't go through. Try again."), {
            status: 503,
          }),
        )
      : Promise.resolve(session),
  );
  render(
    <MemoryRouter>
      <SubmitOrder
        slug="game"
        service="boost"
        releaseID="release"
        pack="pack"
        answers={{}}
        coupon=""
        estimate={null}
        setBusy={vi.fn()}
      />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Request a quote" }));
  expect(await screen.findByText(/didn.t go through/)).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});
