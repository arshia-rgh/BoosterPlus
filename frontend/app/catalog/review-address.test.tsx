import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { get, post } from "../identity/api";
import { ServicePage } from "./public";
import { saveConfigurationDraft } from "./configuration-draft";
import { emptyConfiguration, emptyField, type Release } from "./model";

// R-044 (threejs round 5 §1.2): the address names what is on screen at every
// Back, Forward and reload around the review dialog. No param is Goal,
// `details` is Details and `review` is the dialog over Details.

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

/** The form's own step button (the bar and card repeat it; CSS shows one). */
function stepButton(name: string) {
  const own = screen
    .getAllByRole("button", { name })
    .find((element) => !element.closest(".selection-summary"));
  if (!own) throw new Error(`Missing ${name} button`);
  return own;
}

/** Validation passes (or names `issue`); Goal also gets a manual estimate. */
function answer(issue?: { path: string; message: string }) {
  vi.mocked(post).mockImplementation((endpoint) =>
    Promise.resolve(
      endpoint.endsWith("/estimate")
        ? {
            outcome: "manual_review",
            issues: [],
            lines: [],
            answers: { mode: "duo" },
            expires_at: "2099-01-01T00:00:00Z",
          }
        : { answers: { mode: "duo" }, issues: issue ? [issue] : [] },
    ),
  );
}

async function setup(path = "/games/game/boosting/custom") {
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/boosting/:service",
        loader: () => release,
        Component: ServicePage,
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByLabelText("Play mode (required)");
  return router;
}

/** Goal → Continue → Details, then Review order → the dialog. */
async function toReview(router: Awaited<ReturnType<typeof setup>>) {
  answer();
  fireEvent.change(screen.getByLabelText("Play mode (required)"), {
    target: { value: "duo" },
  });
  fireEvent.click(stepButton("Continue"));
  await screen.findByLabelText("Instructions");
  expect(router.state.location.search).toBe("?step=details");
  fireEvent.click(stepButton("Review order"));
  await screen.findByRole("dialog", { name: "Review your boost request" });
  expect(router.state.location.search).toBe("?step=review");
  await settle();
}

/** The review dialog while it is open (a closed one stays in the DOM). */
const dialog = () =>
  document.querySelector<HTMLDialogElement>("dialog[open]") ?? null;
/** React Router applies a navigation in a transition: let it commit. */
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}
async function go(router: Awaited<ReturnType<typeof setup>>, delta: number) {
  await act(async () => {
    await router.navigate(delta);
  });
  await settle();
}

// jsdom has no modal dialogs: open and close set the attribute.
const show = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "showModal",
);
const hide = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "close",
);
beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = false;
    },
  });
});
afterAll(() => {
  if (show)
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", show);
  if (hide) Object.defineProperty(HTMLDialogElement.prototype, "close", hide);
});

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  // The review dialog reads the signed-in customer.
  vi.mocked(get).mockResolvedValue({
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
    terms_version: "v1",
    terms_url: "/terms",
  });
});

it("Back closes the review on the Details entry; Forward re-checks and reopens it", async () => {
  const router = await setup();
  await toReview(router);
  await go(router, -1);
  expect(router.state.location.search).toBe("?step=details");
  await waitFor(() => {
    expect(dialog()).toBeNull();
  });
  vi.mocked(post).mockClear();
  await go(router, 1);
  // The same check as Review order, then the dialog over Details again.
  const reopened = await screen.findByRole("dialog", {
    name: "Review your boost request",
  });
  expect(router.state.location.search).toBe("?step=review");
  expect(post).toHaveBeenCalledWith(
    "/catalog/games/game/validate",
    expect.objectContaining({ stage: "order" }),
    expect.anything(),
  );
  expect(reopened).toBeVisible();
  // Focus lands as a fresh Review order puts it: on the dialog's title.
  await waitFor(() => {
    expect(
      within(reopened).getByRole("heading", {
        name: "Review your boost request",
      }),
    ).toHaveFocus();
  });
  // Back and Forward keep agreeing on repeat.
  await go(router, -1);
  expect(router.state.location.search).toBe("?step=details");
  await waitFor(() => {
    expect(dialog()).toBeNull();
  });
  await go(router, 1);
  await screen.findByRole("dialog", { name: "Review your boost request" });
  expect(router.state.location.search).toBe("?step=review");
});

it("Forward into the review with answers that no longer pass names the issue and turns the entry into Details", async () => {
  const router = await setup();
  await toReview(router);
  await go(router, -1);
  await waitFor(() => {
    expect(dialog()).toBeNull();
  });
  answer({ path: "note", message: "Add your instructions." });
  await go(router, 1);
  const field = screen.getByLabelText("Instructions");
  await waitFor(() => {
    expect(field).toHaveAccessibleDescription("Add your instructions.");
  });
  await waitFor(() => {
    expect(router.state.location.search).toBe("?step=details");
  });
  expect(dialog()).toBeNull();
  // The entry was replaced, not added: no review entry is left ahead.
  await go(router, 1);
  expect(router.state.location.search).toBe("?step=details");
  expect(dialog()).toBeNull();
  // Behind it is the Details entry the review was opened from.
  await go(router, -1);
  expect(router.state.location.search).toBe("?step=details");
  expect(dialog()).toBeNull();
});

it("closing the review in the page returns to the same Details entry, and Forward reopens it", async () => {
  const router = await setup();
  await toReview(router);
  const open = screen.getByRole("dialog", {
    name: "Review your boost request",
  });
  const close = within(open)
    .getAllByRole("button", { name: /^Close/ })
    .at(0);
  if (!close) throw new Error("No Close button");
  fireEvent.click(close);
  await waitFor(() => {
    expect(router.state.location.search).toBe("?step=details");
  });
  await waitFor(() => {
    expect(dialog()).toBeNull();
  });
  await go(router, 1);
  await screen.findByRole("dialog", { name: "Review your boost request" });
  expect(router.state.location.search).toBe("?step=review");
});

it("Back from Details shows Goal with no param, and Forward returns to Details", async () => {
  const router = await setup();
  await toReview(router);
  await go(router, -2);
  expect(router.state.location.search).toBe("");
  expect(screen.getByLabelText("Play mode (required)")).toBeVisible();
  expect(screen.queryByLabelText("Instructions")).toBeNull();
  await go(router, 1);
  expect(router.state.location.search).toBe("?step=details");
  await screen.findByLabelText("Instructions");
  expect(dialog()).toBeNull();
});

it("a sign-in return with a saved draft shows one restore notice (round 31)", async () => {
  const boost = release.configuration.services[0];
  if (!boost) throw new Error("Missing service");
  saveConfigurationDraft("r", boost, release.configuration, "", "", {
    mode: "duo",
  });
  await setup("/games/game/boosting/custom?step=review");
  expect(screen.getAllByText(/restored your last choices/)).toHaveLength(1);
  expect(screen.queryByText(/Check your restored choices/)).toBeNull();
  expect(screen.getByLabelText("Play mode (required)")).toHaveValue("duo");
});

it.each(["?step=details", "?step=review"])(
  "a reload at %s shows Goal and drops the step it can't show yet",
  async (search) => {
    const router = await setup(`/games/game/boosting/custom${search}`);
    // Nothing was saved, so nothing claims a restore (round 31).
    expect(
      screen.queryByText(
        /restored your last choices|Check your restored choices/,
      ),
    ).toBeNull();
    await waitFor(() => {
      expect(router.state.location.search).toBe("");
    });
    expect(screen.queryByLabelText("Instructions")).toBeNull();
    expect(dialog()).toBeNull();
    expect(post).not.toHaveBeenCalled();
  },
);

it("a review check that settles during the sign-in navigation never rewrites the address (D15 race, round 33)", async () => {
  // /login's loader is held open so the configurator is still mounted while
  // the buyer's sign-in navigation is pending, the window threejs saw.
  let openLogin!: () => void;
  const loginReady = new Promise<null>((resolve) => {
    openLogin = () => {
      resolve(null);
    };
  });
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/boosting/:service",
        loader: () => release,
        Component: ServicePage,
      },
      { path: "/login", loader: () => loginReady, Component: () => null },
    ],
    { initialEntries: ["/games/game/boosting/custom"] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByLabelText("Play mode (required)");
  await toReview(router);
  await go(router, -1);
  await waitFor(() => {
    expect(dialog()).toBeNull();
  });
  // Forward into the review entry starts a check that fails late, which
  // would turn the entry into Details (`?step=details`).
  let settleCheck!: () => void;
  const late = new Promise<void>((resolve) => {
    settleCheck = resolve;
  });
  vi.mocked(post).mockImplementation(async () => {
    await late;
    return {
      answers: { mode: "duo" },
      issues: [{ path: "note", message: "Add your instructions." }],
    };
  });
  await go(router, 1);
  const returnTo =
    "/login?returnTo=" +
    encodeURIComponent("/games/game/boosting/custom?step=review");
  let signIn!: Promise<void>;
  act(() => {
    signIn = router.navigate(returnTo);
  });
  expect(router.state.navigation.state).toBe("loading");
  await act(async () => {
    settleCheck();
    await late;
  });
  await settle();
  await act(async () => {
    openLogin();
    await signIn;
  });
  await settle();
  expect(router.state.location.pathname + router.state.location.search).toBe(
    returnTo,
  );
});
