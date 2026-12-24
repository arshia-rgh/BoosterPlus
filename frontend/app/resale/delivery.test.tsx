import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, post } from "../identity/api";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { useResource } from "../orders/resource";
import { orderClarity } from "../orders/order-clarity";
import { OrderStatusBanner } from "../orders/order-status-banner";
import { formatDate } from "../ui/format";
import AccountDelivery from "./delivery";
import "../../tests/dialog";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("./secret", () => ({
  SecretUpload: () => <p>Protected upload field</p>,
  SecretReveal: () => <p>Protected reveal control</p>,
}));
vi.mock("./account-presentation", () => ({
  ProductTerms: () => <p>Accepted terms</p>,
}));
afterEach(() => vi.clearAllMocks());
it.each([false, true])(
  "explains an active case without suggesting access is ready (admin=%s)",
  (admin) => {
    const reload = vi.fn();
    vi.mocked(useResource).mockReturnValue({
      data: {
        state: "delivered",
        active_case: true,
        version: 2,
        secret: { state: "active", version: 1 },
        instructions: "Verify access",
        dispute_until: null,
        listing: { product: {} },
      },
      loading: false,
      error: null,
      reload,
    });
    const component = (visible: boolean) => (
      <MemoryRouter initialEntries={["/orders/order/delivery"]}>
        <AccountDelivery
          id="order"
          admin={admin}
          paid
          visible={visible}
          changed={vi.fn()}
        />
      </MemoryRouter>
    );
    const view = render(component(true));
    expect(
      screen.getByText(/Account access is paused while PLAYORA reviews/),
    ).toBeVisible();
    expect(
      screen.getByRole("link", {
        name: admin ? "Review payment & cases" : "View your case",
      }),
    ).toHaveAttribute(
      "href",
      admin ? "/orders/order/payment" : "/orders/order/help",
    );
    expect(
      screen.queryByRole("link", {
        name: /View account access in chat|Prepare or view access/,
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: /Deliver account access|Acknowledge account received/,
      }),
    ).not.toBeInTheDocument();
    view.rerender(component(false));
    view.rerender(component(true));
    expect(reload).toHaveBeenCalledOnce();
    expect(post).not.toHaveBeenCalled();
  },
);
it.each([false, true])(
  "uses the accepted agreement to explain inspection (admin=%s)",
  (admin) => {
    const data = {
      state: "acknowledged",
      version: 2,
      secret: { state: "active", version: 1 },
      instructions: "Verify access",
      dispute_until: "2026-10-20T12:00:00Z",
      listing: {
        product: { commission: { version: "account_commission_v1" } },
      },
    };
    vi.mocked(useResource).mockReturnValue({
      data,
      loading: false,
      error: null,
      reload: vi.fn(),
    });
    const renderView = () => (
      <MemoryRouter>
        <AccountDelivery id="order" admin={admin} paid changed={vi.fn()} />
      </MemoryRouter>
    );
    const view = render(renderView());
    expect(screen.getByText(/Initial inspection ends:/)).toBeVisible();
    expect(screen.queryAllByText("Transfer: Acknowledged")).toHaveLength(
      admin ? 1 : 0,
    );
    expect(
      screen.getByText(/Your protected refund and support rights continue/),
    ).toBeVisible();
    expect(screen.queryByText(/Dispute deadline:/)).not.toBeInTheDocument();
    vi.mocked(useResource).mockReturnValue({
      data: { ...data, listing: { product: {} } },
      loading: false,
      error: null,
      reload: vi.fn(),
    });
    view.rerender(renderView());
    expect(screen.getByText(/Dispute deadline:/)).toBeVisible();
    expect(
      screen.queryByText(/Initial inspection ends:/),
    ).not.toBeInTheDocument();
  },
);
it.each([false, true])(
  "focuses an explicit handoff success after its refresh, without moving focus on later reads (admin=%s)",
  async (admin) => {
    let loading = false;
    let state = admin ? "pending" : "delivered";
    let error: unknown = null;
    const reload = vi.fn(() => {
      loading = true;
    });
    vi.mocked(useResource).mockImplementation(() => ({
      data: {
        state,
        version: 2,
        secret: { state: "active", version: 1 },
        instructions: "Verify ownership",
        dispute_until: null,
        listing: { product: {} },
      },
      loading,
      error,
      reload,
    }));
    vi.mocked(post).mockResolvedValue({});
    const component = () => (
      <MemoryRouter>
        <AccountDelivery id="order" admin={admin} paid changed={vi.fn()} />
      </MemoryRouter>
    );
    const view = render(component());
    if (!admin)
      fireEvent.click(
        screen.getByRole("button", { name: "Review & confirm receipt" }),
      );
    fireEvent.change(
      screen.getByLabelText(
        admin ? "Buyer ownership checklist" : "Your acknowledgement note",
      ),
      { target: { value: "Ownership checked and access confirmed." } },
    );
    fireEvent.click(
      screen.getByLabelText(
        admin
          ? "I verified the buyer bundle and ownership checklist"
          : "I received and tested account access and accept the acknowledgement terms",
      ),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: admin ? "Deliver account access" : "Acknowledge account received",
      }),
    );
    await waitFor(() => {
      expect(reload).toHaveBeenCalledOnce();
    });
    const result = screen.getByRole("region", {
      name: "Account transfer result",
    });
    expect(result).not.toHaveFocus();
    loading = false;
    state = admin ? "delivered" : "acknowledged";
    // A saved action stays distinguishable from a failed subsequent read.
    error = new Error("Refresh unavailable");
    view.rerender(component());
    await waitFor(() => expect(result).toHaveFocus());
    expect(result).toHaveTextContent(
      admin
        ? "Account access was marked as delivered."
        : "Your receipt acknowledgment was saved.",
    );
    expect(result).toHaveTextContent(
      "The refreshed delivery status is unavailable.",
    );
    const refresh = screen.getByRole("button", {
      name: "Refresh account delivery",
    });
    refresh.focus();
    error = null;
    view.rerender(component());
    expect(refresh).toHaveFocus();
    expect(result).toHaveTextContent(
      "The latest transfer details are shown below.",
    );
    expect(post).toHaveBeenCalledTimes(1);
    error = Object.assign(new APIError("Access removed"), { status: 403 });
    view.rerender(component());
    expect(
      screen.queryByRole("region", { name: "Account transfer result" }),
    ).not.toBeInTheDocument();
  },
);
it.each([false, true])(
  "guides invalid handoff notes before sending (admin=%s)",
  async (admin) => {
    const reload = vi.fn();
    vi.mocked(useResource).mockReturnValue({
      data: {
        state: admin ? "pending" : "delivered",
        version: 1,
        secret: { state: "active", version: 1 },
        instructions: "Verify ownership",
        dispute_until: null,
        listing: { product: {} },
      },
      error: null,
      loading: false,
      reload,
    });
    vi.mocked(post).mockResolvedValue({});
    render(
      <MemoryRouter>
        <AccountDelivery id="order" admin={admin} paid changed={vi.fn()} />
      </MemoryRouter>,
    );
    if (!admin)
      fireEvent.click(
        screen.getByRole("button", { name: "Review & confirm receipt" }),
      );
    const note = screen.getByLabelText(
      admin ? "Buyer ownership checklist" : "Your acknowledgement note",
    );
    const confirm = screen.getByRole("button", {
      name: admin ? "Deliver account access" : "Acknowledge account received",
    });
    const consent = screen.getByLabelText(
      admin
        ? "I verified the buyer bundle and ownership checklist"
        : "I received and tested account access and accept the acknowledgement terms",
    );
    if (admin) {
      expect(confirm).toBeDisabled();
    } else {
      fireEvent.click(confirm);
      await waitFor(() => expect(note).toHaveFocus());
      expect(note).toHaveAttribute("aria-invalid", "true");
      expect(consent).toHaveAttribute("aria-invalid", "true");
      fireEvent.change(note, {
        target: { value: "Checked sign-in and account details." },
      });
      fireEvent.click(confirm);
      await waitFor(() => expect(consent).toHaveFocus());
      expect(consent).toHaveAccessibleDescription(
        /Confirm you received and tested access/,
      );
      expect(post).not.toHaveBeenCalled();
    }
    fireEvent.click(consent);
    for (const value of ["Done", "x".repeat(4001), "invalid\0note"]) {
      fireEvent.change(note, { target: { value } });
      fireEvent.click(confirm);
      await waitFor(() => {
        expect(note).toHaveFocus();
      });
      expect(note).toHaveAttribute("aria-invalid", "true");
      expect(note).toHaveAccessibleDescription(/10–4,000/);
      expect(post).not.toHaveBeenCalled();
    }
    fireEvent.change(note, {
      target: { value: "Ownership checked and access confirmed." },
    });
    expect(note).not.toHaveAttribute("aria-invalid");
    fireEvent.click(confirm);
    await waitFor(() => {
      expect(reload).toHaveBeenCalledOnce();
    });
    expect(vi.mocked(post).mock.calls[0]?.[1]).toEqual({
      version: 1,
      secret_version: 1,
      instructions: "Ownership checked and access confirmed.",
      accept: true,
    });
  },
);
it("hides delivery after a denied write and allows fresh input after explicit refresh", async () => {
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: {
      state: "delivered",
      version: 1,
      secret: { state: "active", version: 1 },
      instructions: "Verify access",
      dispute_until: null,
      listing: { product: {} },
    },
    loading: false,
    error: null,
    reload,
  });
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("Access denied"), { status: 403 }),
  );
  render(
    <MemoryRouter>
      <AccountDelivery id="order" admin={false} paid changed={vi.fn()} />
    </MemoryRouter>,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Review & confirm receipt" }),
  );
  fireEvent.change(screen.getByLabelText("Your acknowledgement note"), {
    target: { value: "Ordinary acknowledgement" },
  });
  fireEvent.click(
    screen.getByLabelText(
      "I received and tested account access and accept the acknowledgement terms",
    ),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Acknowledge account received" }),
  );
  await waitFor(() =>
    expect(
      screen.queryByLabelText("Your acknowledgement note"),
    ).not.toBeInTheDocument(),
  );
  expect(
    screen.queryByText("Protected reveal control"),
  ).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Refresh account delivery" }),
  );
  expect(reload).toHaveBeenCalledOnce();
  const note = screen.getByLabelText("Your acknowledgement note");
  expect(note).toHaveValue("");
  fireEvent.change(note, { target: { value: "Fresh acknowledgement" } });
  expect(note).toHaveValue("Fresh acknowledgement");
  expect(
    screen.getByLabelText(
      "I received and tested account access and accept the acknowledgement terms",
    ),
  ).not.toBeChecked();
});
it("preserves ordinary delivery instructions while keeping credential entry exclusively in chat", () => {
  const reload = vi.fn(),
    data = {
      state: "pending",
      version: 1,
      secret: { state: "active", version: 1 },
      instructions: "Buyer-visible checklist",
      dispute_until: null,
      listing: { product: {} },
    };
  let loading = false;
  vi.mocked(useResource).mockImplementation(() => ({
    data,
    error: null,
    loading,
    reload,
  }));
  const view = (visible: boolean) => (
    <MemoryRouter>
      <AccountDelivery
        id="order"
        admin
        paid
        visible={visible}
        changed={reload}
      />
    </MemoryRouter>
  );
  const rendered = render(view(true));
  fireEvent.change(screen.getByLabelText("Buyer ownership checklist"), {
    target: { value: "Ordinary draft to retain" },
  });
  expect(screen.queryByText("Protected upload field")).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Prepare or view access in chat" }),
  ).toHaveAttribute("href", "/?section=messages&channel=support");
  rendered.rerender(view(false));
  expect(screen.queryByText("Protected upload field")).not.toBeInTheDocument();
  expect(screen.getByLabelText("Buyer ownership checklist")).toHaveValue(
    "Ordinary draft to retain",
  );
  expect(screen.getByLabelText("Buyer ownership checklist")).toBeDisabled();
  rendered.rerender(view(true));
  expect(screen.getByLabelText("Buyer ownership checklist")).toHaveValue(
    "Ordinary draft to retain",
  );
  loading = true;
  rendered.rerender(view(true));
  expect(screen.queryByText("Protected upload field")).not.toBeInTheDocument();
});
it.each([
  ["pending", "active", "Preparing account access", null],
  [
    "delivered",
    "active",
    "Account access ready",
    "View account access in chat",
  ],
  [
    "delivered",
    "expired",
    "Private access unavailable",
    "Ask about account access",
  ],
] as const)(
  "keeps the order banner neutral while delivery owns the next step (%s, %s)",
  (state, secretState, deliveryHeading, accessAction) => {
    vi.mocked(useResource).mockReturnValue({
      data: {
        state,
        form_id: "buyer-form",
        version: 1,
        secret: {
          version: 1,
          state: secretState,
          expires_at: "2099-01-01T00:00:00Z",
        },
        instructions: "Test the account before confirming receipt.",
        dispute_until: null,
        listing: { product: {} },
      },
      loading: false,
      error: null,
      reload: vi.fn(),
    });
    const clarity = orderClarity(
      "customer",
      { id: "this-order", kind: "account", state: "in_progress", paid: true },
      null,
      null,
    );
    render(
      <MemoryRouter initialEntries={["/orders/this-order/delivery"]}>
        <OrderStatusBanner
          clarity={clarity}
          viewer="customer"
          orderID="this-order"
          update={null}
        />
        <AccountDelivery id="this-order" admin={false} paid changed={vi.fn()} />
      </MemoryRouter>,
    );
    const banner = within(screen.getByRole("region", { name: "Order status" }));
    // R-077: the record's one status pill states the status, so the
    // customer banner shows a chip only when it names a turn; here it
    // names none.
    expect(banner.queryByText("In progress")).not.toBeInTheDocument();
    expect(banner.queryByText("Your turn")).not.toBeInTheDocument();
    expect(
      banner.getByRole("heading", { name: "Account delivery is in progress." }),
    ).toBeVisible();
    expect(
      banner.getByText("See Delivery for access updates and your next step."),
    ).toBeVisible();
    expect(banner.getByRole("link", { name: "See delivery" })).toHaveAttribute(
      "href",
      "/orders/this-order/delivery",
    );
    expect(screen.getByText(deliveryHeading, { exact: true })).toBeVisible();
    if (accessAction)
      expect(screen.getByRole("link", { name: accessAction })).toBeVisible();
    else
      expect(
        screen.queryByRole("link", { name: "View account access in chat" }),
      ).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  },
);

it.each([
  ["pending", "active", "2099-01-01T00:00:00Z", "form", false],
  ["delivered", "expired", "2099-01-01T00:00:00Z", "form", true],
  ["delivered", "active", "2000-01-01T00:00:00Z", "form", true],
  ["delivered", "active", "invalid", "form", true],
  ["delivered", "active", "2099-01-01T00:00:00Z", "", true],
  ["delivered", "missing", null, "", true],
] as const)(
  "does not offer unavailable buyer access (%s, %s, %s, %s)",
  (state, secretState, expiresAt, form, ask) => {
    vi.mocked(useResource).mockReturnValue({
      data: {
        state,
        form_id: form,
        version: 1,
        secret: { version: 1, state: secretState, expires_at: expiresAt },
        instructions: "",
        dispute_until: null,
        listing: { product: {} },
      },
      loading: false,
      error: null,
      reload: vi.fn(),
    });
    render(
      <MemoryRouter initialEntries={["/orders/this-order/delivery"]}>
        <AccountDelivery id="this-order" admin={false} paid changed={vi.fn()} />
      </MemoryRouter>,
    );
    expect(
      screen.queryByRole("link", { name: "View account access in chat" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Account access ready")).not.toBeInTheDocument();
    if (ask) {
      expect(
        screen.getByRole("link", { name: "Ask about account access" }),
      ).toHaveAttribute("href", "/orders/this-order/messages?channel=support");
      expect(
        screen.getByRole("button", { name: "Review & confirm receipt" }),
      ).toBeEnabled();
    } else {
      expect(screen.getByText("Preparing account access")).toBeVisible();
      expect(
        screen.queryByRole("button", { name: "Review & confirm receipt" }),
      ).not.toBeInTheDocument();
    }
  },
);

it("conceals buyer access when delivery is hidden or payment eligibility changes", () => {
  vi.mocked(useResource).mockReturnValue({
    data: {
      state: "delivered",
      version: 1,
      form_id: "buyer-form",
      secret: {
        version: 1,
        state: "active",
        expires_at: "2099-01-01T00:00:00Z",
      },
      instructions: "Verify access",
      dispute_until: null,
      listing: { product: {} },
    },
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  const view = (visible: boolean, paid: boolean) => (
    <MemoryRouter>
      <AccountDelivery
        id="order"
        admin={false}
        visible={visible}
        paid={paid}
        changed={vi.fn()}
      />
    </MemoryRouter>
  );
  const rendered = render(view(true, true));
  expect(
    screen.queryByText("Protected reveal control"),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "View account access in chat" }),
  ).toHaveAttribute("href", "/?section=messages&channel=support");
  rendered.rerender(view(false, true));
  expect(
    screen.queryByText("Protected reveal control"),
  ).not.toBeInTheDocument();
  rendered.rerender(view(true, false));
  expect(
    screen.queryByText("Protected reveal control"),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Report a delivery issue" }),
  ).toHaveAttribute("href", "/?section=help");
});

it("keeps ordinary input for503 but clears it and confirmation for delivery-specific403", () => {
  let error: unknown = null;
  const data = {
    state: "delivered",
    version: 1,
    secret: { version: 1, state: "active" },
    instructions: "Verify access",
    dispute_until: null,
    listing: { product: {} },
  };
  vi.mocked(useResource).mockImplementation(() => ({
    data,
    error,
    loading: false,
    reload: vi.fn(),
  }));
  const renderView = () => (
    <MemoryRouter>
      <AccountDelivery id="order" admin={false} paid changed={vi.fn()} />
    </MemoryRouter>
  );
  const view = render(renderView());
  fireEvent.click(
    screen.getByRole("button", { name: "Review & confirm receipt" }),
  );
  fireEvent.change(screen.getByLabelText("Your acknowledgement note"), {
    target: { value: "Retained ordinary receipt draft" },
  });
  fireEvent.click(
    screen.getByLabelText(
      "I received and tested account access and accept the acknowledgement terms",
    ),
  );
  error = Object.assign(new APIError("Connection interrupted"), {
    status: 503,
  });
  view.rerender(renderView());
  error = null;
  view.rerender(renderView());
  expect(screen.getByLabelText("Your acknowledgement note")).toHaveValue(
    "Retained ordinary receipt draft",
  );
  error = Object.assign(new APIError("Access removed"), { status: 403 });
  view.rerender(renderView());
  error = null;
  view.rerender(renderView());
  expect(screen.getByLabelText("Your acknowledgement note")).toHaveValue("");
  expect(
    screen.getByLabelText(
      "I received and tested account access and accept the acknowledgement terms",
    ),
  ).not.toBeChecked();
});

it.each([
  [true, "現在の検収期限は"],
  [false, "現在の異議申立期限は"],
] as const)(
  "keeps the recorded deadline and terms during a language change (commission=%s)",
  async (commission, prefix) => {
    const deadline = "2026-12-01T23:35:00Z";
    const agreed = "The buyer’s specially agreed inspection terms.";
    vi.mocked(useResource).mockReturnValue({
      data: {
        state: "delivered",
        version: 2,
        secret: { state: "active", version: 1 },
        instructions: "Original buyer instructions.",
        dispute_until: deadline,
        listing: {
          product: {
            commission: commission
              ? { version: "account_commission_v1" }
              : null,
            dispute_hours: 72,
            acknowledgement_terms: agreed,
          },
        },
      },
      loading: false,
      error: null,
      reload: vi.fn(),
    });
    const resources = await loadResources("ja", [
      "resale",
      "ui",
      "seller-buyer-terms",
    ]);
    const component = (locale: "en" | "ja") => (
      <I18nProvider locale={locale} resources={resources}>
        <MemoryRouter>
          <AccountDelivery id="order" admin={false} paid changed={vi.fn()} />
        </MemoryRouter>
      </I18nProvider>
    );
    const view = render(component("en"));
    fireEvent.click(
      screen.getByRole("button", { name: "Review & confirm receipt" }),
    );
    view.rerender(component("ja"));
    const dialog = within(screen.getByRole("dialog"));
    const time = dialog.getByRole("time");
    const date = formatDate(deadline, {
      locale: "ja",
      style: "date-time",
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    expect(time).toHaveAttribute("datetime", deadline);
    expect(time).toHaveTextContent(date);
    expect(time.parentElement?.textContent).toBe(`${prefix}${date}です。`);
    expect(dialog.getByText(agreed)).toBeVisible();
    expect(post).not.toHaveBeenCalled();
  },
);

it("retains the acknowledgement draft on close and removes the action when a case pauses access", () => {
  let activeCase = false;
  vi.mocked(useResource).mockImplementation(() => ({
    data: {
      state: "delivered",
      active_case: activeCase,
      version: 2,
      secret: { state: "active", version: 1 },
      instructions: "Read these exact ownership steps.",
      dispute_until: "2026-12-01T12:00:00Z",
      listing: {
        product: {
          commission: { version: "account_commission_v1" },
          dispute_hours: 72,
          acknowledgement_terms:
            "The original acknowledgement text stays readable.",
        },
      },
    },
    loading: false,
    error: null,
    reload: vi.fn(),
  }));
  const component = () => (
    <MemoryRouter>
      <AccountDelivery id="order" admin={false} paid changed={vi.fn()} />
    </MemoryRouter>
  );
  const view = render(component());
  const trigger = screen.getByRole("button", {
    name: "Review & confirm receipt",
  });
  trigger.focus();
  fireEvent.click(trigger);
  expect(
    screen.getByRole("dialog", { name: "Confirm account receipt" }),
  ).toBeVisible();
  expect(
    screen.getByText("The original acknowledgement text stays readable."),
  ).toBeVisible();
  expect(screen.getByText(/Existing inspection deadline:/)).toBeVisible();
  fireEvent.change(screen.getByLabelText("Your acknowledgement note"), {
    target: { value: "Retained receipt review draft." },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Close Confirm account receipt" }),
  );
  expect(trigger).toHaveFocus();
  fireEvent.click(trigger);
  expect(screen.getByLabelText("Your acknowledgement note")).toHaveValue(
    "Retained receipt review draft.",
  );
  activeCase = true;
  view.rerender(component());
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Review & confirm receipt" }),
  ).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});

it.each([
  [false, "/orders/order/delivery", "/orders/order/messages?channel=support"],
  [
    true,
    "/admin/orders/order?section=fulfillment",
    "/admin/orders/order?section=messages&channel=support",
  ],
])(
  "links delivered account access help to the record's own chat address (admin=%s, build-38 run)",
  (admin, at, chat) => {
    vi.mocked(useResource).mockReturnValue({
      data: {
        state: "delivered",
        version: 2,
        secret: { state: "active", version: 1 },
        instructions: "Verify access",
        dispute_until: null,
        listing: { product: {} },
      },
      loading: false,
      error: null,
      reload: vi.fn(),
    });
    render(
      <MemoryRouter initialEntries={[at]}>
        <AccountDelivery
          id="order"
          admin={admin}
          paid
          visible
          changed={vi.fn()}
        />
      </MemoryRouter>,
    );
    const links = screen
      .getAllByRole("link")
      .filter((link) =>
        (link.getAttribute("href") ?? "").includes("channel=support"),
      );
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(link).toHaveAttribute("href", chat);
  },
);
