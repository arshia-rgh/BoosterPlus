import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, Routes, Route } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { emptyConfiguration } from "../catalog/model";
import { APIError, get, type Session, userSchema } from "../identity/api";
import { detailSchema, type Commercial, type Detail } from "./model";
import { reconnectedEvent } from "../identity/portal";
import { ConnectionNotice } from "../ui/connection-notice";
import { setConnection, type Connection } from "../ui/connection-notice-store";
import OrderDetail from "./detail";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
vi.mock("./customer-workspace", () => ({
  default: ({
    reload,
    suspended,
    notice,
  }: {
    reload: () => void;
    suspended: boolean;
    notice: ReactNode;
  }) => (
    <div>
      {notice}
      <textarea aria-label="Unsent draft" disabled={suspended} />
      <button onClick={reload}>Refresh order fixture</button>
    </div>
  ),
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
const session: Session = {
  portal: "customer",
  csrf_token: "x".repeat(48),
  user: null,
  google_enabled: false,
  google_linked: false,
  mfa_required: false,
  capabilities: ["account"],
  terms_version: "terms-v2",
  terms_url: "/terms",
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

const signed = {
  ...session,
  user: userSchema.parse({
    portal: "customer",
    id: "customer",
    email: "fixture@example.invalid",
    display_name: "Fixture",
    role: "customer",
    staff_alias: "",
    suspended: false,
    mfa_enabled: false,
    notify_updates: true,
  }),
};
function mount(path = "/orders/owned-order") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/orders/:id" element={<OrderDetail />} />
      </Routes>
    </MemoryRouter>,
  );
}
it("retains hidden drafts through a transient order refresh, then discards them after confirmed access loss", async () => {
  let status = 200;
  vi.mocked(get).mockImplementation((path) => {
    if (path === "/auth/session") return Promise.resolve(signed);
    if (status !== 200) {
      const error = new APIError("Refresh unavailable");
      error.status = status;
      return Promise.reject(error);
    }
    return Promise.resolve(detail());
  });
  mount();
  fireEvent.change(await screen.findByLabelText("Unsent draft"), {
    target: { value: "Keep this unsent message" },
  });
  status = 503;
  fireEvent.click(
    screen.getByRole("button", { name: "Refresh order fixture" }),
  );
  await screen.findByRole("button", { name: "Try again" });
  // One notice; the route's "Orders" link is the way back (#919).
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(
    screen.queryByRole("link", { name: "Return to order list" }),
  ).toBeNull();
  expect(screen.getByLabelText("Unsent draft")).not.toBeVisible();
  expect(screen.getByLabelText("Unsent draft")).toBeDisabled();
  status = 200;
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Unsent draft")).toBeVisible(),
  );
  expect(screen.getByLabelText("Unsent draft")).toHaveValue(
    "Keep this unsent message",
  );
  status = 403;
  fireEvent.click(
    screen.getByRole("button", { name: "Refresh order fixture" }),
  );
  await screen.findByRole("link", { name: "Customer sign-in" });
  expect(screen.queryByLabelText("Unsent draft")).not.toBeInTheDocument();
  expect(screen.queryByText("A very long game name")).not.toBeInTheDocument();
});
it("has one message and one button while the connection is lost (#907)", async () => {
  let down = false;
  vi.mocked(get).mockImplementation((path) => {
    if (down) return Promise.reject(new TypeError("Failed to fetch"));
    return Promise.resolve(path === "/auth/session" ? signed : detail());
  });
  render(<ConnectionNotice />);
  mount();
  await screen.findByLabelText("Unsent draft");
  const retry = vi.fn();
  const lost: Connection = {
    phase: "lost",
    trying: false,
    tries: 0,
    closesAt: null,
    entry: false,
    retry,
    dismiss: vi.fn(),
  };
  down = true;
  fireEvent(document, new Event("visibilitychange"));
  const quiet = () => screen.queryByText(/couldn't refresh this order/);
  await waitFor(() => {
    expect(quiet()).toBeVisible();
  });
  act(() => {
    setConnection(lost);
  });
  expect(quiet()).toBeNull();
  expect(screen.getByRole("button", { name: "Reconnect" })).toBeVisible();
  // Its own section with its own button takes the page notice's place.
  fireEvent.click(
    screen.getByRole("button", { name: "Refresh order fixture" }),
  );
  const again = await screen.findByRole("button", {
    name: "Try again",
  });
  // The page notice makes way one update later (#992).
  await waitFor(() => {
    expect(screen.queryByRole("button", { name: "Reconnect" })).toBeNull();
  });
  expect(screen.getByText(/unsent drafts stay in memory/)).toBeVisible();
  fireEvent.click(again);
  expect(retry).toHaveBeenCalledTimes(1);
  await waitFor(() => {
    expect(again).toBeEnabled();
  });
  down = false;
  act(() => {
    setConnection({ ...lost, phase: "back" });
    window.dispatchEvent(new Event(reconnectedEvent));
  });
  await waitFor(() => {
    expect(screen.getByLabelText("Unsent draft")).toBeVisible();
  });
  act(() => {
    setConnection(null);
  });
});
it.each(["anonymous", "factor", "capability"])(
  "fails closed after a successful session response revokes %s access",
  async (reason) => {
    let revoked = false;
    vi.mocked(get).mockImplementation((path) =>
      Promise.resolve(
        path === "/auth/session"
          ? revoked
            ? {
                ...signed,
                user: reason === "anonymous" ? null : signed.user,
                mfa_required: reason === "factor",
                capabilities: reason === "capability" ? [] : ["account"],
              }
            : signed
          : detail(),
      ),
    );
    mount();
    await screen.findByLabelText("Unsent draft");
    revoked = true;
    fireEvent.click(
      screen.getByRole("button", { name: "Refresh order fixture" }),
    );
    await screen.findByRole("link", { name: "Customer sign-in" });
    expect(screen.queryByLabelText("Unsent draft")).not.toBeInTheDocument();
    expect(screen.queryByText("A very long game name")).not.toBeInTheDocument();
  },
);

it("clears the record on an API session event without repeatedly refetching a denied order", async () => {
  let blocked = false;
  vi.mocked(get).mockImplementation((path) => {
    if (path === "/auth/session") return Promise.resolve(signed);
    if (blocked)
      return Promise.resolve().then(() => {
        window.dispatchEvent(
          new CustomEvent("boosterplus:session-changed", {
            detail: { portal: "customer" },
          }),
        );
        const error = new APIError("Access removed");
        error.status = 403;
        throw error;
      });
    return Promise.resolve(detail());
  });
  mount();
  await screen.findByLabelText("Unsent draft");
  blocked = true;
  fireEvent.click(
    screen.getByRole("button", { name: "Refresh order fixture" }),
  );
  await screen.findByRole("link", { name: "Customer sign-in" });
  expect(screen.queryByLabelText("Unsent draft")).not.toBeInTheDocument();
  expect(
    vi
      .mocked(get)
      .mock.calls.filter(([path]) => path === "/orders/owned-order"),
  ).toHaveLength(2);
});

it.each(["recent_auth_required", "mfa_required"])(
  "keeps %s recovery in the customer panel and waits for fresh order access",
  async (verification) => {
    let refreshPending = false;
    let resolveOrder: ((result: Detail) => void) | undefined;
    vi.mocked(get).mockImplementation((path) => {
      if (path === "/auth/session") return Promise.resolve(signed);
      if (refreshPending)
        return new Promise<Detail>((resolve) => {
          resolveOrder = resolve;
        });
      return Promise.resolve(detail());
    });
    mount("/orders/owned-order?section=delivery&ignored=private");
    fireEvent.change(await screen.findByLabelText("Unsent draft"), {
      target: { value: "Discard this protected-context draft" },
    });
    fireEvent(
      window,
      new CustomEvent("boosterplus:session-changed", {
        detail: { portal: "admin", verification },
      }),
    );
    expect(screen.getByLabelText("Unsent draft")).toBeVisible();
    fireEvent(
      window,
      new CustomEvent("boosterplus:session-changed", {
        detail: { portal: "customer", verification },
      }),
    );
    expect(screen.queryByLabelText("Unsent draft")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Verify to continue" }),
    ).toHaveFocus();
    if (verification === "recent_auth_required")
      expect(
        screen.getByRole("button", { name: "Verify to continue here" }),
      ).toBeVisible();
    else
      expect(
        screen.getByRole("link", {
          name: "Finish signing in to this workspace",
        }),
      ).toHaveAttribute("href", "/login");
    // One jade per view: the Verify button leads; the retry is secondary (#636).
    const retry = screen.getByRole("button", {
      name: "Check order access again",
    });
    if (verification === "recent_auth_required")
      expect(retry).toHaveClass("secondary");
    else expect(retry).not.toHaveClass("secondary");
    expect(get).toHaveBeenCalledTimes(2);
    refreshPending = true;
    fireEvent.click(
      screen.getByRole("button", { name: "Check order access again" }),
    );
    await waitFor(() => {
      expect(resolveOrder).toBeDefined();
    });
    expect(screen.queryByLabelText("Unsent draft")).not.toBeInTheDocument();
    resolveOrder?.(detail());
    expect(await screen.findByLabelText("Unsent draft")).toHaveValue("");
  },
);

it("preserves only the safe order section when an ended session needs sign-in", async () => {
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(path === "/auth/session" ? signed : detail()),
  );
  mount("/orders/owned-order?section=payment&ignored=private");
  await screen.findByLabelText("Unsent draft");
  fireEvent(
    window,
    new CustomEvent("boosterplus:session-changed", {
      detail: { portal: "customer" },
    }),
  );
  expect(
    screen.getByRole("link", { name: "Customer sign-in" }),
  ).toHaveAttribute(
    "href",
    "/login?returnTo=%2Forders%2Fowned-order%3Fsection%3Dpayment",
  );
  expect(
    screen.queryByRole("button", { name: "Verify to continue here" }),
  ).not.toBeInTheDocument();
});
