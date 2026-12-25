import "../../tests/dialog";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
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
vi.mock("./medallion-slot", () => ({
  MedallionSlot: ({
    endpoint,
    family,
  }: {
    endpoint: string;
    family: string;
  }) => <i data-coin={`${endpoint}:${family}`} />,
}));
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
  // The last figure stays while the debounce runs, then the new API figure
  // replaces it; it never counts between them (H-BT03-2).
  expect(
    screen.getByRole("heading", { name: "Estimate USD 30.00" }),
  ).toBeVisible();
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
  // R-061: the Goal step names a missing required answer itself, before
  // any request; the server still checks what is sent.
  fireEvent.click(button());
  await screen.findByText("Choose an option.", {
    selector: ".field-error > span",
  });
  expect(post).not.toHaveBeenCalled();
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
  // R-044: Details is `?step=details`; `review` is only the review dialog.
  expect(router.state.location.search).toBe("?step=details");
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
  // Nothing was saved, so nothing claims a restore (round 31).
  expect(
    screen.queryByText(
      /restored your last choices|Check your restored choices/,
    ),
  ).toBeNull();
  // The page shows Goal, so the address drops the step it can't show yet.
  await waitFor(() => {
    expect(router.state.location.search).toBe("");
  });
  expect(screen.queryByLabelText("Instructions")).toBeNull();
  fireEvent.change(screen.getByLabelText("Play mode (required)"), {
    target: { value: "duo" },
  });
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
  // Canvas Package: the variant is a select in the price panel.
  const choice = await screen.findByRole<HTMLSelectElement>("combobox", {
    name: "Package variant",
  });
  const checked = () => choice.value;
  expect(checked()).toBe("");
  // Options carry names only; a price in a closed select was cut off (#1043).
  expect(Array.from(choice.options, (option) => option.textContent)).toEqual([
    "",
    "Solo package",
    "Duo package",
  ]);
  expect(choice).toHaveAccessibleDescription(
    "Choose your package and continue.",
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "This package variant is unavailable",
  );
  expect(
    screen.queryByRole("button", { name: /Review order|Continue/ }),
  ).toBeNull();
  const panel = document.getElementById(
    choice.getAttribute("aria-describedby") ?? "",
  );
  // Not live before the field is used, so nothing is read out on load.
  expect(panel).not.toHaveAttribute("aria-live");
  fireEvent.focus(choice);
  fireEvent.change(choice, { target: { value: "duo" } });
  // The URL can update a tick before the picker re-renders under a loaded
  // worker (as on the back navigation below), so wait for both.
  await waitFor(() => {
    expect(router.state.location.search).toBe("?variant=duo&coupon=SAVE");
    expect(checked()).toBe("duo");
  });
  // The price the options used to carry is read from the price panel,
  // which announces the chosen price politely once the field had focus.
  expect(choice).toHaveAccessibleDescription(/USD\s20\.00/);
  expect(panel).toHaveAttribute("aria-live", "polite");
  expect(panel).toHaveAttribute("aria-atomic", "true");
  expect(panel).toHaveTextContent(/USD\s20\.00/);
  await act(async () => {
    await router.navigate(-1);
  });
  // The back navigation re-renders the picker; under a loaded worker that
  // can land a tick after act() returns, so wait for the same state.
  await waitFor(() => {
    expect(checked()).toBe("");
  });
  expect(
    screen.queryByRole("button", { name: /Review order|Continue/ }),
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
  // Canvas Package: with no delivery fields the order form sits in the
  // price panel; "What's included" and "How it works" are always shown, and
  // a phone action bar's Continue goes to the panel's action.
  expect(review.closest(".game-buy")).toHaveTextContent("12.50");
  // The hours keep their published counting rule beside them.
  expect(review.closest(".game-buy")).toHaveTextContent(
    "Calendar hours, counted from verified payment once your delivery details and access are ready.",
  );
  expect(screen.getByRole("region", { name: "What’s included" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "How it works" })).toBeVisible();
  const bar = document.querySelector(".package-action-bar");
  expect(bar).toHaveTextContent("USD 12.50");
  expect(bar?.querySelector("a[href='#package-buy-action']")).toHaveTextContent(
    "Continue",
  );
  expect(document.getElementById("package-buy-action")).toContainElement(
    review,
  );
  expect(
    screen.queryByRole("combobox", { name: "Package variant" }),
  ).toBeNull();
  expect(
    screen.queryByRole("dialog", { name: "Your delivery details" }),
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

it("leads with the custom boost portal, then whole-card packages with their rank pair and price (R-040)", async () => {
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
  // Canvas GameBoosting: the portal has one primary action and nothing to
  // operate. No floating aside and no stage (R-040).
  const band = screen.getByRole("region", { name: "Custom boost" });
  expect(within(band).queryAllByRole("button")).toHaveLength(0);
  expect(
    within(band).getByRole("link", { name: "Build a custom boost" }),
  ).toHaveAttribute("data-variant", "primary");
  expect(container.querySelector("aside, canvas, [data-stage]")).toBeNull();
  // Each package is one link holding its rank pair, name, price and hours.
  const cards = [...container.querySelectorAll<HTMLElement>(".game-package")];
  expect(cards).toHaveLength(mlbb.configuration.packages.length);
  for (const [index, card] of cards.entries()) {
    const pack = mlbb.configuration.packages.at(index);
    expect(card.tagName).toBe("A");
    expect(card).toHaveAttribute(
      "href",
      `/games/mobile-legends/packages/${pack?.key ?? ""}`,
    );
    // P-2: the 2D rank pair is decorative; the name says the climb.
    const climb = card.querySelector(".game-package-ranks");
    expect(climb).toHaveAttribute("aria-hidden", "true");
    expect(climb?.querySelectorAll("img[data-rank]")).toHaveLength(2);
    expect(card).toHaveTextContent(pack?.name ?? "");
    expect(card.querySelector(".game-money")).not.toBeEmptyDOMElement();
    expect(within(card).queryAllByRole("link")).toHaveLength(0);
  }
});

it("shows a climb package as its two rank endpoints, with no stage (R-063)", async () => {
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
        path: "/games/:slug/packages/:pack",
        loader: () => mlbb,
        Component: PackagePage,
      },
    ],
    { initialEntries: ["/games/mobile-legends/packages/epic_to_legend"] },
  );
  const { container } = render(<RouterProvider router={router} />);
  const media = await waitFor(() => {
    const found = container.querySelector(".game-package-climb");
    if (!found) throw new Error("no climb yet");
    return found as HTMLElement;
  });
  // Canvas Package: Epic V → Legend V, with nothing to operate.
  expect(within(media).queryAllByRole("button")).toHaveLength(0);
  expect(
    [...media.querySelectorAll("[data-end]")].map((stop) => [
      stop.getAttribute("data-end"),
      stop.querySelector("strong")?.textContent,
    ]),
  ).toEqual([
    ["current", "Epic V"],
    ["goal", "Legend V"],
  ]);
  expect(media).toHaveTextContent(/Starting rank.*Target rank/);
  // The 3D coins stay where they shipped (DESIGN §15.17 item 1).
  expect(
    [...media.querySelectorAll(".game-package-coin [data-coin]")].map((coin) =>
      coin.getAttribute("data-coin"),
    ),
  ).toEqual(["current:epic", "goal:legend"]);
  // No stage, frame or caption, and no scene picture.
  expect(
    container.querySelector(
      ".ascent-stage, .package-stage, .package-stage-line, .fixed-aperture, canvas",
    ),
  ).toBeNull();
});

it("opens the delivery details in a dialog when the package needs them (canvas Package)", async () => {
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
              required_fields: ["player"],
              amount_minor: "1250",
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
    { initialEntries: ["/games/game/packages/pack"] },
  );
  render(<RouterProvider router={router} />);
  const [go, barGo] = (await screen.findAllByRole("button", {
    name: "Continue",
  })) as [HTMLElement, HTMLElement];
  expect(go).toHaveAttribute("id", "package-buy-action");
  expect(barGo.closest(".package-action-bar")).not.toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
  // Both the panel's and the phone bar's Continue open the details (A1).
  for (const button of [go, barGo]) {
    fireEvent.click(button);
    const dialog = await screen.findByRole("dialog", {
      name: "Your delivery details",
    });
    expect(
      within(dialog).getByRole("button", { name: "Review order" }),
    ).toBeVisible();
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  }
  expect(go).not.toHaveAttribute("tabindex");
  // Closing the dialog keeps what the customer typed (N1).
  fireEvent.click(go);
  const first = await screen.findByRole("dialog", {
    name: "Your delivery details",
  });
  fireEvent.change(within(first).getByLabelText(/Coupon code/), {
    target: { value: "SPRING" },
  });
  fireEvent.click(within(first).getByRole("button", { name: "Close" }));
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  fireEvent.click(go);
  const again = await screen.findByRole("dialog", {
    name: "Your delivery details",
  });
  expect(within(again).getByLabelText(/Coupon code/)).toHaveValue("SPRING");
});

it("keeps a package whose service is not a group under every group (B4)", async () => {
  const base = release.configuration.services[0];
  if (!base) throw new Error("Missing service");
  const pack = (key: string, service: string, name: string) => ({
    key,
    name,
    description: "",
    service,
    variants: [
      {
        ...emptyVariant("only"),
        name,
        amount_minor: "1250",
        currency: "USD",
      },
    ],
  });
  const grouped = {
    ...release,
    service_sales: { boost: { percent_off: 20 }, duo: { percent_off: 10 } },
    configuration: {
      ...release.configuration,
      services: [base, { ...base, key: "duo", name: "Duo" }],
      packages: [
        pack("solo-pack", "boost", "Solo climb"),
        pack("duo-pack", "duo", "Duo climb"),
        pack("loose", "retired", "Loose climb"),
      ],
    },
  };
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/boosting",
        loader: () => grouped,
        Component: BoostingPage,
      },
    ],
    { initialEntries: ["/games/game/boosting"] },
  );
  render(<RouterProvider router={router} />);
  expect(await screen.findByText("Solo climb")).toBeVisible();
  expect(screen.getByText("Loose climb")).toBeVisible();
  // Two sales: each pill names its service in its own direction (B5).
  const pills = [...document.querySelectorAll(".game-portal .game-pill")];
  expect(pills.map((pill) => pill.textContent)).toEqual([
    "Boost: −20% on quotes",
    "Duo: −10% on quotes",
  ]);
  expect(pills[0]?.querySelector("bdi")).toHaveAttribute("lang", "en");
  expect(screen.queryByText("Duo climb")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Duo" }));
  expect(screen.getByText("Duo climb")).toBeVisible();
  expect(screen.getByText("Loose climb")).toBeVisible();
  expect(screen.queryByText("Solo climb")).toBeNull();
  expect(screen.getByRole("button", { name: "Duo" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

it("shows the package's own description when the chosen option is gone (N3)", async () => {
  const current = {
    ...release,
    configuration: {
      ...release.configuration,
      packages: [
        {
          key: "pack",
          name: "Five games",
          description: "Five fixed games with a booster",
          service: "boost",
          variants: [
            {
              ...emptyVariant("only"),
              name: "Five games",
              amount_minor: "1250",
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
    { initialEntries: ["/games/game/packages/pack?variant=retired"] },
  );
  render(<RouterProvider router={router} />);
  const card = (
    await screen.findByText("Five fixed games with a booster")
  ).closest(".game-package-card");
  expect(card).not.toBeNull();
  expect(card?.textContent).not.toBe("");
  // No option means no price of its own: ask for one, not "awaiting review".
  expect(screen.getByText("Choose your package and continue.")).toHaveClass(
    "game-buy-prompt",
  );
});

it("offers one availability follow box, worded as the mail it sends (D1)", async () => {
  const current = {
    ...release,
    configuration: {
      ...release.configuration,
      packages: [
        {
          key: "pack",
          name: "Five games",
          description: "",
          service: "boost",
          variants: [
            {
              ...emptyVariant("only"),
              name: "Five games",
              preset_answers: { mode: "duo" },
              capacity: 2,
              amount_minor: "1250",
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
    { initialEntries: ["/games/game/packages/pack"] },
  );
  render(<RouterProvider router={router} />);
  expect(
    await screen.findAllByRole("heading", { name: "Follow availability" }),
  ).toHaveLength(1);
  expect(
    screen.getByText("Get an email when this package reopens."),
  ).toBeVisible();
  expect(screen.queryByText(/availability changes/)).toBeNull();
  // An open, limited package still says its place is not held.
  expect(screen.getByText(/This does not reserve a place\./)).toBeVisible();
});
