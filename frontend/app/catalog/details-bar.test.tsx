import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { post } from "../identity/api";
import { ServicePage } from "./public";
import { emptyConfiguration, emptyField, type Release } from "./model";

// R-045 (taste round 5 F-1): on Details the bar follows the card's rule while
// a changed preference is priced: "Updating…", never "No estimate yet".

vi.mock("../orders/favorites", () => ({ FavoriteButton: () => null }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));

const release: Release = {
  id: "r",
  game_id: "g",
  slug: "game",
  version: 1,
  paused: false,
  created_at: "2026-11-19T00:00:00Z",
  configuration: {
    ...emptyConfiguration("Game"),
    services: [
      {
        key: "boost",
        name: "Boost",
        description: "Published scope",
        evaluator: "manual-review-v1",
        rules: [],
        fields: [
          {
            ...emptyField("mode"),
            label: "Play mode",
            required: true,
            options: [
              { key: "duo", label: "Play together", units: 0 },
              { key: "solo", label: "On my account", units: 0 },
            ],
          },
          {
            ...emptyField("speed"),
            label: "Delivery speed",
            options: [
              { key: "normal", label: "Normal", units: 0 },
              { key: "fast", label: "Fast", units: 0 },
            ],
          },
          {
            ...emptyField("note"),
            label: "Instructions",
            type: "short_text",
            stage: "order",
          },
        ],
      },
    ],
  },
};

const estimate = (amount: string) => ({
  outcome: "estimated",
  currency: "USD",
  amount_minor: amount,
  issues: [],
  lines: [],
  answers: { mode: "duo" },
  expires_at: "2099-01-01T00:00:00Z",
});

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
});

it("keeps the bar on Updating… while a Details preference is priced, then shows the new figure", async () => {
  let delayed: ((value: unknown) => void) | undefined;
  let priced = 0;
  vi.mocked(post).mockImplementation((endpoint) => {
    if (!endpoint.endsWith("/estimate"))
      return Promise.resolve({ answers: { mode: "duo" }, issues: [] });
    priced += 1;
    // The first price is Goal's; the next ones answer the Details change.
    if (priced === 1) return Promise.resolve(estimate("1630"));
    return new Promise((resolve) => {
      delayed = resolve;
    });
  });
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/boosting/:service",
        loader: () => release,
        Component: ServicePage,
      },
    ],
    { initialEntries: ["/games/game/boosting/custom"] },
  );
  const { container } = render(<RouterProvider router={router} />);
  fireEvent.change(await screen.findByLabelText("Play mode (required)"), {
    target: { value: "duo" },
  });
  const continueButton = screen
    .getAllByRole("button", { name: "Continue" })
    .find((element) => !element.closest(".selection-summary"));
  if (!continueButton) throw new Error("No Continue button");
  fireEvent.click(continueButton);
  await screen.findByLabelText("Instructions");
  const figure = () =>
    container.querySelector(".selection-bar-figure")?.textContent ?? "";
  await waitFor(() => {
    expect(figure()).toBe("USD 16.30");
  });
  fireEvent.change(screen.getByLabelText("Delivery speed"), {
    target: { value: "fast" },
  });
  const seen = new Set<string>();
  await waitFor(
    () => {
      seen.add(figure());
      expect(delayed).toBeDefined();
    },
    { interval: 20 },
  );
  // The request is out: the bar says Updating…, as the card does.
  await waitFor(() => {
    expect(figure()).toBe("Updating…");
  });
  expect(
    container.querySelector(".selection-bar-figure[data-updating]"),
  ).not.toBeNull();
  await act(async () => {
    delayed?.(estimate("1790"));
    await Promise.resolve();
  });
  await waitFor(() => {
    expect(figure()).toBe("USD 17.90");
  });
  expect(seen.has("No estimate yet")).toBe(false);
});
