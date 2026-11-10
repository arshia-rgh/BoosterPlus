import "../../tests/dialog";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { APIError, get, post } from "../identity/api";
import { GamePage, ServicePage, PackagePage } from "./public";
import {
  emptyConfiguration,
  emptyField,
  emptyVariant,
  type Release,
} from "./model";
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
  created_at: "2026-09-27T00:00:00Z",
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
const button = () =>
  screen.getByRole("button", { name: "Continue to details" });
function validated(mode = "duo") {
  vi.mocked(post)
    .mockResolvedValueOnce({ answers: { mode }, issues: [] })
    .mockResolvedValueOnce({
      outcome: "manual_review",
      issues: [],
      lines: [],
      answers: { mode },
      expires_at: "2099-01-01T00:00:00Z",
    });
}
async function setup(path = "/games/game/services/boost") {
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/services/:service",
        loader: () => release,
        Component: ServicePage,
      },
      { path: "/away", element: <h1>Elsewhere</h1> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByLabelText("Play mode (required)");
  return router;
}
beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
});
it("updates the price beside the choices without changing focus or advancing the request", async () => {
  vi.mocked(post).mockImplementation((path, data) => {
    const input = data as { answers: { mode: string } };
    if (path.endsWith("/validate"))
      return Promise.resolve({ answers: input.answers, issues: [] });
    return Promise.resolve({
      release_id: "r",
      version: 1,
      evaluator: "pricing-v1",
      outcome: "estimated",
      currency: "USD",
      amount_minor: input.answers.mode === "solo" ? "2500" : "3000",
      expires_at: new Date(Date.now() + 60_000).toISOString(),
      answers: input.answers,
      lines: [],
      issues: [],
    });
  });
  const router = await setup();
  const choice = screen.getByLabelText("Play mode (required)");
  choice.focus();
  fireEvent.change(choice, { target: { value: "duo" } });
  expect(
    await screen.findByRole("heading", { name: "Estimated price: USD 30.00" }),
  ).toBeVisible();
  expect(
    screen.getByRole("complementary", { name: "Selection summary" }),
  ).toHaveTextContent("USD 30.00");
  expect(choice).toHaveFocus();
  expect(router.state.location.search).toBe("");
  expect(screen.queryByLabelText("Instructions")).toBeNull();
  fireEvent.change(choice, { target: { value: "solo" } });
  expect(
    screen.queryByRole("heading", { name: "Estimated price: USD 30.00" }),
  ).toBeNull();
  expect(
    await screen.findByRole("heading", { name: "Estimated price: USD 25.00" }),
  ).toBeVisible();
  expect(choice).toHaveFocus();
  // Enter on a field submits the one primary form action, just like a click.
  const form = choice.closest("form");
  if (!form) throw new Error("Missing goal form");
  fireEvent.submit(form);
  await screen.findByLabelText("Instructions");
  expect(post).toHaveBeenCalledWith(
    "/catalog/games/game/validate",
    expect.objectContaining({ answers: { mode: "solo" } }),
    expect.anything(),
  );
  expect(
    screen.getByRole("region", { name: "Price estimate" }),
  ).toHaveTextContent("USD 25.00");
});
it("requires validation before review and preserves private in-memory details through editing", async () => {
  const router = await setup();
  vi.mocked(post).mockResolvedValueOnce({
    answers: {},
    issues: [
      { path: "mode", code: "required", message: "Choose a play mode." },
    ],
  });
  fireEvent.click(button());
  await screen.findByText("Choose a play mode.", { selector: ".field-error" });
  expect(screen.queryByLabelText("Instructions")).toBeNull();
  expect(router.state.location.search).toBe("");
  fireEvent.change(screen.getByLabelText("Play mode (required)"), {
    target: { value: "duo" },
  });
  validated();
  fireEvent.click(button());
  await screen.findByLabelText("Instructions");
  await waitFor(() => {
    expect(
      screen.getByRole("heading", { name: "Your boost details" }),
    ).toHaveFocus();
  });
  expect(router.state.location.search).toBe("?step=review");
  expect(screen.queryByLabelText("Play mode (required)")).toBeNull();
  expect(
    screen.getByRole("region", { name: "Price estimate" }),
  ).toHaveTextContent("manual price review");
  fireEvent.change(screen.getByLabelText("Instructions"), {
    target: { value: "Private ordinary note" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Edit choices" }));
  fireEvent.change(await screen.findByLabelText("Play mode (required)"), {
    target: { value: "solo" },
  });
  validated("solo");
  fireEvent.click(button());
  await waitFor(() =>
    expect(screen.getByLabelText("Instructions")).toHaveValue(
      "Private ordinary note",
    ),
  );
  expect(sessionStorage.getItem("playora.configuration")).toBeNull();
  expect(
    screen.getByRole("complementary", { name: "Selection summary" }),
  ).toHaveTextContent("On my account");
});
it("a direct review URL requires current validation and a late response cannot reopen a departed form", async () => {
  const router = await setup("/games/game/services/boost?step=review");
  expect(screen.getByText(/Check your restored choices/)).toBeVisible();
  expect(screen.queryByLabelText("Instructions")).toBeNull();
  let finish: ((value: unknown) => void) | undefined;
  vi.mocked(post).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  fireEvent.click(button());
  await act(async () => {
    await router.navigate("/away");
  });
  await act(async () => {
    finish?.({ answers: { mode: "duo" }, issues: [] });
    await Promise.resolve();
  });
  expect(screen.getByRole("heading", { name: "Elsewhere" })).toBeVisible();
  expect(post).toHaveBeenCalledTimes(1);
});

it("retired variants require an explicit current selection and preserve history", async () => {
  const current = {
    ...release,
    configuration: {
      ...release.configuration,
      packages: [
        {
          key: "pack",
          name: "Rank package",
          description: "Fixed scope",
          service: "boost",
          variants: [
            {
              ...emptyVariant("solo"),
              name: "Solo package",
              amount_minor: "1000",
              currency: "USD",
            },
            {
              ...emptyVariant("duo"),
              name: "Duo package",
              amount_minor: "2000",
              currency: "USD",
            },
          ],
        },
      ],
    },
  };
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/packages/:pack",
        loader: () => current,
        Component: PackagePage,
      },
    ],
    {
      initialEntries: ["/games/game/packages/pack?variant=retired&coupon=SAVE"],
    },
  );
  render(<RouterProvider router={router} />);
  const choice = await screen.findByLabelText("Package variant");
  expect(choice).toHaveValue("");
  expect(screen.queryByRole("button", { name: "Review package" })).toBeNull();
  fireEvent.change(choice, { target: { value: "duo" } });
  await waitFor(() => {
    expect(router.state.location.search).toBe("?variant=duo&coupon=SAVE");
  });
  expect(choice).toHaveValue("duo");
  await act(async () => {
    await router.navigate(-1);
  });
  expect(choice).toHaveValue("");
  expect(screen.queryByRole("button", { name: "Review package" })).toBeNull();
});

it("opens a fixed offer without delivery fields for review from its price panel", async () => {
  const current = {
    ...release,
    configuration: {
      ...release.configuration,
      packages: [
        {
          key: "pack",
          name: "Five games",
          description: "Five fixed games",
          service: "boost",
          variants: [
            {
              ...emptyVariant("only"),
              name: "Five games",
              preset_answers: { mode: "duo" },
              amount_minor: "1250",
              currency: "USD",
            },
          ],
        },
      ],
    },
  };
  vi.mocked(get).mockResolvedValue({ user: null, mfa_required: false });
  vi.mocked(post).mockResolvedValue({ answers: { mode: "duo" }, issues: [] });
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/packages/:pack",
        loader: () => current,
        Component: PackagePage,
      },
    ],
    { initialEntries: ["/games/game/packages/pack"] },
  );
  render(<RouterProvider router={router} />);
  const review = await screen.findByRole("button", { name: "Review package" });
  expect(review.closest(".fixed-receipt")).toHaveTextContent("12.50");
  expect(screen.queryByLabelText("Package variant")).toBeNull();
  expect(
    screen.queryByRole("heading", { name: "Your delivery details" }),
  ).toBeNull();
  expect(
    screen.getByLabelText("Coupon code (optional)").closest("details"),
  ).not.toHaveAttribute("open");
  fireEvent.click(review);
  expect(
    await screen.findByRole("dialog", { name: "Review your order" }),
  ).toBeVisible();
  expect(post).toHaveBeenCalledWith(
    "/catalog/games/game/validate",
    expect.objectContaining({ variant: "only", answers: { mode: "duo" } }),
    expect.anything(),
  );
});

it("reveals an invalid coupon when feedback arrives after the customer collapses it", async () => {
  const failure = Object.assign(new APIError("Check the coupon."), {
    status: 422,
    issues: [{ path: "coupon", message: "This code is unavailable." }],
  });
  vi.mocked(post).mockImplementation((path) =>
    path.endsWith("/discount")
      ? Promise.reject(failure)
      : Promise.resolve({ answers: { mode: "duo" }, issues: [] }),
  );
  await setup();
  fireEvent.change(screen.getByLabelText("Play mode (required)"), {
    target: { value: "duo" },
  });
  const summary = screen.getByText("Add a coupon");
  const disclosure = summary.closest("details");
  if (!disclosure) throw new Error("Missing coupon disclosure");
  fireEvent.click(summary);
  const coupon = screen.getByLabelText("Coupon code (optional)");
  fireEvent.change(coupon, { target: { value: "EXPIRED" } });
  fireEvent.click(summary);
  expect(summary).toHaveTextContent("EXPIRED");
  expect(disclosure.open).toBe(false);
  await waitFor(() => {
    expect(disclosure.open).toBe(true);
    expect(coupon).toHaveAttribute("aria-invalid", "true");
  });
  fireEvent.click(button());
  await waitFor(() => expect(coupon).toHaveFocus());
  expect(coupon).toHaveValue("EXPIRED");
});

it("switches boost types directly and restores the previous type on Back", async () => {
  const router = createMemoryRouter(
    [{ path: "/games/:slug", loader: () => release, Component: GamePage }],
    { initialEntries: ["/games/game?path=packages&coupon=KEEP"] },
  );
  render(<RouterProvider router={router} />);
  expect(
    await screen.findByRole("link", { name: "Fixed packages" }),
  ).toHaveAttribute("aria-current", "page");
  expect(screen.queryByRole("heading", { name: "Custom boosting" })).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "Custom boosting" }));
  expect(
    await screen.findByRole("heading", { name: "Custom boosting" }),
  ).toBeVisible();
  expect(router.state.location.search).toContain("coupon=KEEP");
  expect(screen.queryByRole("heading", { name: "Fixed packages" })).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "All boosts" }));
  expect(
    await screen.findByRole("heading", { name: "Fixed packages" }),
  ).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "Custom boosting" }),
  ).toBeVisible();
  await act(async () => {
    await router.navigate(-1);
  });
  expect(screen.getByRole("link", { name: "Custom boosting" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});
