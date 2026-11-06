import "../../tests/dialog";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, RouterProvider, createMemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import SubmitOrder from "./submit";
import { get, post, APIError, type Session } from "../identity/api";
import { emptyVariant } from "../catalog/model";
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
    name: "Create package order",
  });
  expect(submit).toBeDisabled();
  expect(
    screen.getByRole("heading", { name: "Review your order" }),
  ).toHaveFocus();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByLabelText("I accept the terms and fixed package price"),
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
    ],
    { initialEntries: ["/order"] },
  );
  render(<RouterProvider router={router} />);
  const submit = await screen.findByRole("button", {
    name: "Create package order",
  });
  fireEvent.click(
    screen.getByLabelText("I accept the terms and fixed package price"),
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
      name: "Sign in and complete verification",
    }),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Send request" }),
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
    name: "Sign in and complete verification",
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
    await screen.findByRole("button", { name: "Send request" }),
  ).toBeDisabled();
  older?.({ ...session, user: null, capabilities: [] });
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Send request" }),
    ).toBeInTheDocument(),
  );
  expect(post).not.toHaveBeenCalled();
  vi.mocked(get).mockRejectedValueOnce(new APIError("Session unavailable"));
  fireEvent(window, new Event("focus"));
  await screen.findByText("Session unavailable");
  expect(
    screen.queryByRole("button", { name: "Send request" }),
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
  fireEvent.click(screen.getByRole("button", { name: "Create package order" }));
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
  await within(dialog).findByRole("button", { name: "Create package order" });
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
  expect(within(next).getAllByRole("listitem")).toHaveLength(3);
  expect(next).toHaveTextContent(/not charged until you pay/);
  expect(next).toHaveTextContent(/assigns a booster/);
  expect(dialog).not.toHaveTextContent(/saved agreement/);
  expect(
    within(dialog).getByText("Order terms").closest("details"),
  ).not.toHaveAttribute("open");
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
    name: "Review your order",
  });
  await within(dialog).findByRole("button", { name: "Send request" });
  expect(dialog).not.toHaveTextContent(/USD/);
  expect(
    within(dialog).getByRole("region", { name: "What happens next" }),
  ).toHaveTextContent(/final price/);
  expect(dialog).toHaveTextContent(/Nothing is charged/);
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
    name: "Sign in and complete verification",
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
  fireEvent.click(screen.getByRole("button", { name: "Create package order" }));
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

it("warns about a low balance before paying and says a request can be declined", async () => {
  signedIn();
  const { unmount } = render(
    <MemoryRouter>
      <SubmitOrder {...packageProps} variant={variant} />
    </MemoryRouter>,
  );
  expect(await screen.findByRole("dialog")).toHaveTextContent(
    "Add funds first if your balance is low.",
  );
  unmount();
  render(
    <MemoryRouter>
      <SubmitOrder {...packageProps} pack="" />
    </MemoryRouter>,
  );
  expect(await screen.findByRole("dialog")).toHaveTextContent(
    "or tells you we can’t take it.",
  );
});
