import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError } from "../identity/api";
import { useResource } from "../orders/resource";
import { useWalletBalance } from "../wallet/balance";
import BoosterHome from "./booster-home";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../wallet/balance", () => ({ useWalletBalance: vi.fn() }));
// The agenda answers at once (R-007: Today waits for it before showing).
vi.mock("./agenda", async () => {
  const { useEffect } = await import("react");
  return {
    default: function Agenda({ onSettled }: { onSettled?: () => void }) {
      useEffect(() => {
        onSettled?.();
      }, [onSettled]);
      return <section>Next session</section>;
    },
  };
});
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

it("keeps its own template and shows skeletons while loading (§8.5)", () => {
  vi.mocked(useResource).mockReturnValue(state({ loading: true }));
  vi.mocked(useWalletBalance).mockReturnValue(
    state({ loading: true }) as ReturnType<typeof useWalletBalance>,
  );
  const { container } = show();
  expect(container.querySelector(".booster-home")).not.toBeNull();
  expect(container.querySelector(".customer-overview")).toBeNull();
  expect(container.querySelectorAll(".ui-skeleton")).toHaveLength(2);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("shows one region error with Try again per failed region (§6.6)", () => {
  const reloadWork = vi.fn();
  const reloadPay = vi.fn();
  vi.mocked(useResource).mockReturnValue(
    state({
      error: Object.assign(new APIError("This item is unavailable."), {
        status: 404,
      }),
      reload: reloadWork,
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
    "We couldn’t load your pay.",
  ]);
  // Never the generic not-found mapping, and one action per failure.
  expect(screen.queryByText("This item is unavailable.")).toBeNull();
  const assigned = screen
    .getByRole("heading", { name: "Assigned orders" })
    .closest("section") as HTMLElement;
  fireEvent.click(within(assigned).getByRole("button", { name: "Try again" }));
  expect(reloadWork).toHaveBeenCalledTimes(1);
  expect(within(assigned).getAllByRole("button")).toHaveLength(1);
  const pay = screen
    .getByRole("heading", { name: "Pay" })
    .closest("section") as HTMLElement;
  fireEvent.click(within(pay).getByRole("button", { name: "Try again" }));
  expect(reloadPay).toHaveBeenCalledTimes(1);
});

it("keeps a real access problem in its own words", () => {
  vi.mocked(useResource).mockReturnValue(
    state({
      error: Object.assign(new APIError("Sign in to the booster portal."), {
        status: 401,
      }),
    }),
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
  expect(screen.getByText(/agreed, awaiting release/)).toHaveTextContent(
    "USD 42.00 agreed, awaiting release",
  );
});
