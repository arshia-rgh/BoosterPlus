import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError } from "../identity/api";
import { useResource } from "../orders/resource";
import { useWalletBalance } from "../wallet/balance";
import BoosterHome from "./booster-home";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../wallet/balance", () => ({ useWalletBalance: vi.fn() }));
afterEach(() => vi.resetAllMocks());

type Resource = ReturnType<typeof useResource>;
function state(value: Partial<Resource>): Resource {
  return {
    data: null,
    error: null,
    loading: false,
    reload: vi.fn(),
    ...value,
  };
}

function show() {
  return render(
    <MemoryRouter>
      <BoosterHome />
    </MemoryRouter>,
  );
}

// Today reads its assignments and its next confirmed session.
function resources(work: Resource, sessions: Resource = work) {
  vi.mocked(useResource).mockImplementation((path) =>
    path.startsWith("/booster/calendar/") ? sessions : work,
  );
}

it("keeps its own template and shows a skeleton while loading (§8.5)", () => {
  resources(state({ loading: true }));
  vi.mocked(useWalletBalance).mockReturnValue(
    state({ loading: true }) as ReturnType<typeof useWalletBalance>,
  );
  const { container } = show();
  expect(container.querySelector(".work-page")).not.toBeNull();
  expect(container.querySelector(".customer-overview")).toBeNull();
  expect(screen.getByRole("status")).toHaveTextContent("Loading Today…");
  expect(
    screen.getByRole("heading", { level: 1, name: "Today" }),
  ).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
});

it("shows one region error with Try again per failed region (§6.6)", () => {
  const reloadWork = vi.fn();
  const reloadSessions = vi.fn();
  const reloadPay = vi.fn();
  resources(
    state({
      error: Object.assign(new APIError("This item is unavailable."), {
        status: 404,
      }),
      reload: reloadWork,
    }),
    state({
      error: new APIError("Temporarily unavailable"),
      reload: reloadSessions,
    }),
  );
  vi.mocked(useWalletBalance).mockReturnValue(
    state({
      error: new APIError("Temporarily unavailable"),
      reload: reloadPay,
    }) as ReturnType<typeof useWalletBalance>,
  );
  show();
  const alerts = screen.getAllByRole("alert");
  expect(alerts.map((alert) => alert.textContent)).toEqual([
    "We couldn’t load your assigned orders.",
    "We couldn’t load your sessions.",
    "We couldn’t load your pay.",
  ]);
  // Never the generic not-found mapping, and one action per failure.
  expect(screen.queryByText("This item is unavailable.")).toBeNull();
  const card = (name: string) =>
    screen.getByRole("heading", { name }).closest("section") as HTMLElement;
  const assigned = card("Assigned orders");
  fireEvent.click(within(assigned).getByRole("button", { name: "Try again" }));
  expect(reloadWork).toHaveBeenCalledTimes(1);
  expect(within(assigned).getAllByRole("button")).toHaveLength(1);
  fireEvent.click(
    within(card("Next session and pay")).getByRole("button", {
      name: "Try again",
    }),
  );
  expect(reloadSessions).toHaveBeenCalledTimes(1);
  fireEvent.click(
    within(card("Pay")).getByRole("button", { name: "Try again" }),
  );
  expect(reloadPay).toHaveBeenCalledTimes(1);
});

it("keeps a real access problem in its own words", () => {
  resources(
    state({
      error: Object.assign(new APIError("Sign in to the booster portal."), {
        status: 401,
      }),
    }),
    state({ data: { items: [] } }),
  );
  vi.mocked(useWalletBalance).mockReturnValue(
    state({
      data: { pending_earnings_minor: "4200" },
    }) as unknown as ReturnType<typeof useWalletBalance>,
  );
  show();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Sign in to the booster portal.",
  );
  const pay = screen
    .getByRole("heading", { name: "Pay" })
    .closest("section") as HTMLElement;
  expect(pay).toHaveTextContent("USD 42.00");
  expect(pay).toHaveTextContent("agreed, awaiting release");
});

it("does not repeat a Needs you order under Assigned orders (card #567)", () => {
  const base = {
    order_id: "order-queued-0001",
    game: "Synthetic game",
    service: "Boost",
    mode: "account",
    progress: 0,
    completion_pending: false,
    version: 1,
    updated_at: "2026-12-01T00:00:00Z",
  };
  resources(
    state({
      data: {
        items: [
          { ...base, state: "queued" },
          { ...base, order_id: "order-active-0002", state: "in_progress" },
        ],
      },
    }),
    state({ data: { items: [] } }),
  );
  vi.mocked(useWalletBalance).mockReturnValue(
    state({
      data: { pending_earnings_minor: 0 },
    }) as unknown as ReturnType<typeof useWalletBalance>,
  );
  show();
  const links = (heading: string) =>
    within(
      screen
        .getByRole("heading", { name: heading })
        .closest("section") as HTMLElement,
    )
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
  expect(links("Needs you")).toContain("/booster/orders/order-queued-0001");
  expect(links("Assigned orders")).not.toContain(
    "/booster/orders/order-queued-0001",
  );
  expect(links("Assigned orders")).toContain(
    "/booster/orders/order-active-0002",
  );
});

it("holds one skeleton until the list and both side cards have answered (card #567)", () => {
  resources(state({ data: { items: [] } }), state({ data: { items: [] } }));
  vi.mocked(useWalletBalance).mockReturnValue(
    state({ loading: true }) as unknown as ReturnType<typeof useWalletBalance>,
  );
  const view = show();
  expect(screen.getByText("Loading Today…")).toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "Your work, in focus." }),
  ).not.toBeInTheDocument();
  vi.mocked(useWalletBalance).mockReturnValue(
    state({
      data: { pending_earnings_minor: 0 },
    }) as unknown as ReturnType<typeof useWalletBalance>,
  );
  view.rerender(
    <MemoryRouter>
      <BoosterHome />
    </MemoryRouter>,
  );
  expect(screen.queryByText("Loading Today…")).not.toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Your work, in focus." }),
  ).toBeVisible();
});
