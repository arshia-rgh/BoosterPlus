import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { emptyConfiguration } from "../catalog/model";
import { APIError, get, post } from "../identity/api";
import { detailSchema, type Commercial, type Detail } from "../orders/model";
import OrderMessages from "./order-messages";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("./thread", () => ({
  default: ({
    conversationID,
    visible,
  }: {
    conversationID: string;
    visible: boolean;
  }) => <textarea aria-label={conversationID + " draft"} disabled={!visible} />,
}));
afterEach(() => vi.clearAllMocks());
const price: Commercial = {
  quote_id: "quote",
  revision: 2,
  currency: "USD",
  subtotal_minor: "2200",
  amount_minor: "2200",
  lines: [],
  scope: "Reviewed scope",
  reason: "Updated target",
  delivery_min_hours: 2,
  delivery_max_hours: 24,
  expires_at: "2099-01-01T00:00:00Z",
  terms_version: "terms-v2",
};
function detail(
  state: Detail["order"]["state"] = "submitted",
  kind: Detail["order"]["kind"] = "custom",
) {
  return detailSchema.parse({
    order: {
      id: "owned-order",
      version: 2,
      kind,
      state,
      slug: "game",
      service: "boost",
      package: "",
      variant: "",
      game_name: "A very long game name",
      created_at: "2026-09-01T10:00:00Z",
      updated_at: "2026-09-13T10:00:00Z",
    },
    offer: {
      id: "release",
      game_id: "game",
      slug: "game",
      version: 1,
      paused: false,
      created_at: "2026-09-01T10:00:00Z",
      configuration: emptyConfiguration("Game"),
    },
    answers: {},
    coupon_code: "",
    estimate: {
      release_id: "release",
      version: 1,
      evaluator: "manual-review-v1",
      expires_at: price.expires_at,
      outcome: "manual_review",
      currency: "",
      amount_minor: "0",
      answers: {},
      lines: [],
      issues: [],
    },
  });
}

it("never shows the word coordination and keeps the audience to one line", async () => {
  const order = detail("in_progress");
  order.contract = { id: "contract", payment_state: "settled", data: price };
  vi.mocked(get).mockResolvedValue({
    order_id: order.order.id,
    coordination_id: "shared-thread",
  });
  vi.mocked(post).mockResolvedValue({ id: "private-thread" });
  const { container } = render(
    <MemoryRouter
      initialEntries={[
        "/orders/owned-order?section=messages&channel=coordination",
      ]}
    >
      <OrderMessages detail={order} visible admin />
    </MemoryRouter>,
  );
  await screen.findByLabelText("shared-thread draft");
  expect(container.textContent).not.toMatch(/coordination/i);
  expect(screen.getByRole("link", { name: "Shared chat" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Private support" })).toBeVisible();
  expect(
    container.querySelectorAll(".chat-audience-line:not(:empty)"),
  ).toHaveLength(1);
});

it("retains a shared draft through visibility checks and transient failure, but clears it after access denial", async () => {
  const order = detail("in_progress");
  order.contract = { id: "contract", payment_state: "settled", data: price };
  let status = 200;
  vi.mocked(get).mockImplementation(() => {
    if (status !== 200) {
      const error = new APIError("Access unavailable");
      error.status = status;
      return Promise.reject(error);
    }
    return Promise.resolve({
      order_id: order.order.id,
      coordination_id: "shared-thread",
    });
  });
  vi.mocked(post).mockResolvedValue({ id: "private-thread" });
  const view = render(
    <MemoryRouter
      initialEntries={[
        "/orders/owned-order?section=messages&channel=coordination",
      ]}
    >
      <OrderMessages detail={order} visible />
    </MemoryRouter>,
  );
  fireEvent.change(await screen.findByLabelText("shared-thread draft"), {
    target: { value: "Shared draft" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Private support" }));
  await screen.findByLabelText("private-thread draft");
  status = 503;
  fireEvent.click(screen.getByRole("link", { name: "Shared chat" }));
  await screen.findByRole("button", { name: "Retry shared chat" });
  expect(screen.getByLabelText("shared-thread draft")).not.toBeVisible();
  expect(screen.getByLabelText("shared-thread draft")).toHaveValue(
    "Shared draft",
  );
  status = 200;
  fireEvent.click(screen.getByRole("button", { name: "Retry shared chat" }));
  await waitFor(() =>
    expect(screen.getByLabelText("shared-thread draft")).toBeVisible(),
  );
  expect(screen.getByLabelText("shared-thread draft")).toHaveValue(
    "Shared draft",
  );
  fireEvent.click(screen.getByRole("link", { name: "Private support" }));
  status = 403;
  fireEvent.click(screen.getByRole("link", { name: "Shared chat" }));
  await waitFor(() =>
    expect(
      screen.queryByLabelText("shared-thread draft"),
    ).not.toBeInTheDocument(),
  );
  view.unmount();
});

it("keeps the first private conversation request through a language switch and retries it for the same order", async () => {
  const order = detail();
  const resources = await loadResources("fr", ["support"]);
  let reject!: (error: Error) => void;
  vi.mocked(post)
    .mockImplementationOnce(
      () =>
        new Promise((_, fail) => {
          reject = fail;
        }),
    )
    .mockResolvedValueOnce({ id: "first" })
    .mockResolvedValueOnce({ id: "second" });
  const section = (locale: "en" | "fr", record: Detail, visible = true) => (
    <MemoryRouter>
      <I18nProvider locale={locale} resources={resources}>
        <OrderMessages detail={record} visible={visible} />
      </I18nProvider>
    </MemoryRouter>
  );
  const view = render(section("en", order, false));
  expect(post).not.toHaveBeenCalled();
  view.rerender(section("fr", order));
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(1);
  });
  const original = vi.mocked(post).mock.calls[0];
  expect(original?.[1]).toMatchObject({
    order_id: order.order.id,
    subject: "Assistance pour la commande A very long game name",
  });
  view.rerender(section("en", order));
  expect(post).toHaveBeenCalledTimes(1);
  reject(new Error("Connection interrupted"));
  fireEvent.click(
    await screen.findByRole("button", { name: "Retry order support" }),
  );
  await screen.findByLabelText("first draft");
  expect(vi.mocked(post).mock.calls[1]).toEqual(original);
  const next = { ...order, order: { ...order.order, id: "second-order" } };
  view.rerender(section("en", next));
  await screen.findByLabelText("second draft");
  const second = vi.mocked(post).mock.calls[2]?.[1];
  expect(second).toMatchObject({
    order_id: "second-order",
    subject: "A very long game name order support",
  });
  expect(second).not.toMatchObject({
    request_key: (original?.[1] as { request_key: string }).request_key,
  });
});

it("marks the shown audience as the current item, never a second current page (build-38 run)", async () => {
  const order = detail("in_progress");
  order.contract = { id: "contract", payment_state: "settled", data: price };
  vi.mocked(get).mockResolvedValue({
    order_id: order.order.id,
    coordination_id: "shared-thread",
  });
  vi.mocked(post).mockResolvedValue({ id: "private-thread" });
  const { container } = render(
    <MemoryRouter
      initialEntries={["/admin/orders/owned-order?section=messages"]}
    >
      <OrderMessages detail={order} visible admin />
    </MemoryRouter>,
  );
  const support = await screen.findByRole("link", { name: "Private support" });
  expect(support).toHaveAttribute("aria-current", "true");
  expect(screen.getByRole("link", { name: "Shared chat" })).not.toHaveAttribute(
    "aria-current",
  );
  expect(container.querySelectorAll('[aria-current="page"]')).toHaveLength(0);
});

it("links a customer's audiences without ?section= on the Messages path (round 36, round 8 F8)", async () => {
  const order = detail("in_progress");
  order.contract = { id: "contract", payment_state: "settled", data: price };
  vi.mocked(get).mockResolvedValue({
    order_id: order.order.id,
    coordination_id: "shared-thread",
  });
  vi.mocked(post).mockResolvedValue({ id: "private-thread" });
  render(
    <MemoryRouter initialEntries={["/orders/owned-order/messages"]}>
      <OrderMessages detail={order} visible />
    </MemoryRouter>,
  );
  expect(
    await screen.findByRole("link", { name: "Shared chat" }),
  ).toHaveAttribute(
    "href",
    "/orders/owned-order/messages?channel=coordination",
  );
  expect(screen.getByRole("link", { name: "Private support" })).toHaveAttribute(
    "href",
    "/orders/owned-order/messages?channel=support",
  );
});

// Card #649: the record's unread count, split by channel. Messages opens the
// channel that holds the unread messages, and each channel link shows its own
// count until it is read.
function unreadOrder(total: number, shared: number) {
  const order = detail("in_progress");
  order.contract = { id: "contract", payment_state: "settled", data: price };
  order.order.unread_count = total;
  order.order.unread_shared_count = shared;
  vi.mocked(get).mockResolvedValue({
    order_id: order.order.id,
    coordination_id: "shared-thread",
  });
  vi.mocked(post).mockResolvedValue({ id: "private-thread" });
  return order;
}

it("opens the shared chat when only it has unread messages, and stays there once read", async () => {
  const order = unreadOrder(2, 2);
  const view = render(
    <MemoryRouter initialEntries={["/orders/owned-order/messages"]}>
      <OrderMessages detail={order} visible={false} />
    </MemoryRouter>,
  );
  view.rerender(
    <MemoryRouter initialEntries={["/orders/owned-order/messages"]}>
      <OrderMessages detail={order} visible />
    </MemoryRouter>,
  );
  const shared = await screen.findByRole("link", { name: /^Shared chat/ });
  expect(shared).toHaveAttribute("aria-current", "true");
  // The open channel's messages are being read: no count on it.
  expect(shared).toHaveAccessibleName("Shared chat");
  expect(
    screen.getByRole("link", { name: "Private support" }),
  ).not.toHaveAttribute("aria-current");
  // The next read of the order has no unread messages: nothing switches.
  view.rerender(
    <MemoryRouter initialEntries={["/orders/owned-order/messages"]}>
      <OrderMessages detail={unreadOrder(0, 0)} visible />
    </MemoryRouter>,
  );
  expect(screen.getByRole("link", { name: "Shared chat" })).toHaveAttribute(
    "aria-current",
    "true",
  );
});

it("returns to the same chat after the record's details were hidden (#970)", async () => {
  const page = (order: Detail, visible: boolean, suspended: boolean) => (
    <MemoryRouter initialEntries={["/orders/owned-order/messages"]}>
      <OrderMessages detail={order} visible={visible} suspended={suspended} />
    </MemoryRouter>
  );
  const view = render(page(unreadOrder(2, 2), false, false));
  view.rerender(page(unreadOrder(2, 2), true, false));
  await screen.findByRole("link", { name: "Shared chat" });
  // Its messages are read by now, then the order can't be refreshed.
  view.rerender(page(unreadOrder(0, 0), true, true));
  view.rerender(page(unreadOrder(0, 0), true, false));
  expect(screen.getByRole("link", { name: "Shared chat" })).toHaveAttribute(
    "aria-current",
    "true",
  );
});

it("counts each channel on its own link", async () => {
  render(
    <MemoryRouter initialEntries={["/orders/owned-order/messages"]}>
      <OrderMessages detail={unreadOrder(3, 1)} visible />
    </MemoryRouter>,
  );
  // Private support has unread messages, so it stays the first channel.
  const support = await screen.findByRole("link", { name: "Private support" });
  expect(support).toHaveAttribute("aria-current", "true");
  const shared = screen.getByRole("link", { name: /^Shared chat/ });
  expect(shared).toHaveAccessibleName("Shared chat 1 unread message");
  expect(shared.querySelector(".ui-count-badge")).toHaveTextContent("1");
});

it("shows staff no customer counts", async () => {
  render(
    <MemoryRouter
      initialEntries={["/admin/orders/owned-order?section=messages"]}
    >
      <OrderMessages detail={unreadOrder(2, 2)} visible admin />
    </MemoryRouter>,
  );
  expect(
    await screen.findByRole("link", { name: "Private support" }),
  ).toHaveAttribute("aria-current", "true");
  expect(screen.getByRole("link", { name: "Shared chat" })).toBeVisible();
});

it("counts a new reply on a channel read earlier, even at the same count", async () => {
  const first = unreadOrder(1, 0);
  const at = (order: Detail) => (
    <MemoryRouter initialEntries={["/orders/owned-order/messages"]}>
      <OrderMessages detail={order} visible />
    </MemoryRouter>
  );
  const view = render(at(first));
  // Private support is open, so its one message is being read.
  expect(
    await screen.findByRole("link", { name: "Private support" }),
  ).toHaveAttribute("aria-current", "true");
  fireEvent.click(screen.getByRole("link", { name: "Shared chat" }));
  expect(
    screen.getByRole("link", { name: "Private support" }),
  ).not.toHaveAttribute("aria-current");
  // Same order read: its count is the old one, already read.
  expect(screen.getByRole("link", { name: "Private support" })).toBeVisible();
  // The next read has one new private reply: the same count, but new.
  view.rerender(at(unreadOrder(1, 0)));
  expect(
    screen.getByRole("link", { name: /^Private support/ }),
  ).toHaveAccessibleName("Private support 1 unread message");
});
