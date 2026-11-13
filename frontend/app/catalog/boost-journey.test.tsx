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
import { BoostingPage, ServicePage, PackagePage } from "./public";
import {
  configurationSchema,
  emptyConfiguration,
  emptyField,
  emptyVariant,
  type Release,
} from "./model";

/** The form's own step button (the phone bar repeats it; CSS shows one). */
function stepButton(name: string) {
  const own = screen
    .getAllByRole("button", { name })
    .find((element) => !element.closest(".selection-summary"));
  if (!own) throw new Error(`Missing ${name} button`);
  return own;
}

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
const button = () => stepButton("Continue");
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
async function setup(path = "/games/game/boosting/custom") {
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/boosting/:service",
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
    await screen.findByRole("heading", { name: "Estimate USD 30.00" }),
  ).toBeVisible();
  expect(
    screen.getByRole("complementary", { name: "Selection summary" }),
  ).toHaveTextContent("USD 30.00");
  expect(choice).toHaveFocus();
  expect(router.state.location.search).toBe("");
  expect(screen.queryByLabelText("Instructions")).toBeNull();
  fireEvent.change(choice, { target: { value: "solo" } });
  expect(
    screen.queryByRole("heading", { name: "Estimate USD 30.00" }),
  ).toBeNull();
  expect(
    await screen.findByRole("heading", { name: "Estimate USD 25.00" }),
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
  const router = await setup("/games/game/boosting/custom?step=review");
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
  const choice = await screen.findByRole("group", {
    name: "Package variant",
  });
  const checked = () =>
    choice.querySelector<HTMLInputElement>("input:checked")?.value ?? "";
  expect(checked()).toBe("");
  expect(
    screen
      .queryAllByRole("button", { name: "Review order" })
      .find((element) => !element.closest(".selection-summary")) ?? null,
  ).toBeNull();
  // Variant radio cards (04 §5.3).
  fireEvent.click(screen.getByRole("radio", { name: /Duo package/ }));
  await waitFor(() => {
    expect(router.state.location.search).toBe("?variant=duo&coupon=SAVE");
  });
  expect(checked()).toBe("duo");
  await act(async () => {
    await router.navigate(-1);
  });
  expect(checked()).toBe("");
  expect(
    screen
      .queryAllByRole("button", { name: "Review order" })
      .find((element) => !element.closest(".selection-summary")) ?? null,
  ).toBeNull();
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
  const review = (
    await screen.findAllByRole("button", { name: "Review order" })
  ).find((element) => !element.closest(".selection-summary")) as HTMLElement;
  expect(review.closest(".fixed-receipt")).toHaveTextContent("12.50");
  // 04 §5.3: "What's included" open, "How it works" closed, and a phone
  // action bar whose Continue goes to the buy panel's action.
  expect(
    screen.getByRole("button", { name: "What’s included" }),
  ).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("button", { name: "How it works" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  const bar = document.querySelector(".package-action-bar");
  expect(bar).toHaveTextContent("USD 12.50");
  expect(bar?.querySelector("a[href='#package-buy-action']")).toHaveTextContent(
    "Continue",
  );
  expect(document.getElementById("package-buy-action")).toContainElement(
    review,
  );
  expect(screen.queryByRole("group", { name: "Package variant" })).toBeNull();
  expect(
    screen.queryByRole("heading", { name: "Your delivery details" }),
  ).toBeNull();
  expect(
    screen.getByLabelText("Coupon code (optional)").closest(".disclosure"),
  ).not.toHaveAttribute("data-open");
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
  const summary = screen.getByRole("button", { name: "Add a coupon" });
  const disclosure = summary.closest(".configuration-coupon");
  if (!disclosure) throw new Error("Missing coupon disclosure");
  fireEvent.click(summary);
  const coupon = screen.getByLabelText("Coupon code (optional)");
  fireEvent.change(coupon, { target: { value: "EXPIRED" } });
  fireEvent.click(summary);
  expect(summary).toHaveTextContent("EXPIRED");
  expect(summary).toHaveAttribute("aria-expanded", "false");
  expect(disclosure).not.toHaveAttribute("data-open");
  await waitFor(() => {
    expect(summary).toHaveAttribute("aria-expanded", "true");
    expect(disclosure).toHaveAttribute("data-open");
    expect(coupon).toHaveAttribute("aria-invalid", "true");
  });
  fireEvent.click(button());
  await waitFor(() => expect(coupon).toHaveFocus());
  expect(coupon).toHaveValue("EXPIRED");
});

it("leads the boosting list with the custom boost, then the packages", async () => {
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/boosting",
        loader: () => release,
        Component: BoostingPage,
      },
    ],
    { initialEntries: ["/games/game/boosting"] },
  );
  render(<RouterProvider router={router} />);
  const custom = await screen.findByRole("heading", { name: "Custom boost" });
  const packages = screen.getByRole("heading", { name: "Packages" });
  expect(
    custom.compareDocumentPosition(packages) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "Build a custom boost" }),
  ).toHaveAttribute("href", "/games/game/boosting/custom");
  expect(
    screen.getByText("No packages right now. Build a custom boost instead."),
  ).toBeVisible();
  // The old type switcher is gone: one page, no query-string tabs.
  expect(
    screen.queryByRole("navigation", { name: "Boosting type" }),
  ).toBeNull();
});

it("marks each package card with its from → to rank emblems", async () => {
  const { default: prepared } =
    await import("../../tests/fixtures/mlbb-catalog/configuration.json");
  const mlbb: Release = {
    ...release,
    slug: "mobile-legends",
    configuration: configurationSchema.parse(prepared.configuration),
  };
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/boosting",
        loader: () => mlbb,
        Component: BoostingPage,
      },
    ],
    { initialEntries: ["/games/mobile-legends/boosting"] },
  );
  const { container } = render(<RouterProvider router={router} />);
  await screen.findByRole("heading", { name: "Packages" });
  const climbs = container.querySelectorAll(".package-climb");
  expect(climbs).toHaveLength(mlbb.configuration.packages.length);
  for (const climb of climbs) {
    expect(climb).toHaveAttribute("aria-hidden", "true");
    expect(climb.querySelectorAll("img[data-rank]")).toHaveLength(2);
  }
  // The custom panel leads with a still rank stage preview (04 §5.1).
  const panel = screen.getByRole("region", { name: "Custom boost" });
  const stage = panel.querySelector(".rank-stage[data-preview]");
  expect(stage).toHaveAttribute("aria-hidden", "true");
  expect(stage?.querySelectorAll("img[data-rank]")).toHaveLength(2);
  expect(stage?.querySelector("[data-steps]") ?? stage).toHaveAttribute(
    "data-steps",
    // Warrior → Immortal crosses nine rank levels: one dash each (§11.2).
    "9",
  );
  expect(
    panel.querySelector(".rank-stage + .sr-only, .rank-stage ~ .sr-only"),
  ).toBeNull();
});
