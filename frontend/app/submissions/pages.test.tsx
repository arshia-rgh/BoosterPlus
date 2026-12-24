import "../../tests/dialog";
import { readFileSync } from "node:fs";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { APIError, get, post } from "../identity/api";
import { emptyConfiguration, emptyField } from "../catalog/model";
import { useResource } from "../orders/resource";
import { NewSubmission } from "./pages";
import type { Submission } from "./model";
import * as sellerDialog from "./sell-dialog";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
beforeEach(() => {
  vi.mocked(get).mockResolvedValue({ messages: [], next: 0, latest: 0 });
});
afterEach(() => vi.clearAllMocks());

const draftID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
function release(paused = false) {
  const configuration = emptyConfiguration("Review game");
  configuration.intake = {
    name: "Review game intake",
    description: "Private review",
    fields: [
      {
        ...emptyField("region"),
        key: "region",
        label: "Region",
        stage: "order",
      },
    ],
    rules: [],
  };
  return {
    id: "release",
    game_id: "game",
    slug: "review-game",
    version: 1,
    paused,
    created_at: "2026-09-10T00:00:00Z",
    configuration,
  };
}
function submission(state: Submission["submission"]["state"] = "draft") {
  return {
    submission: {
      id: draftID,
      version: 1,
      title: "Private review title",
      game: "Review game",
      slug: "review-game",
      state,
      created_at: "2026-09-10T00:00:00Z",
      updated_at: "2026-09-10T00:00:00Z",
    },
    offer: release(),
    answers: {},
    ownership_notes: "",
    ownership_declared: false,
    ownership_statement: "authority",
    note: "",
    conversation_id: "thread",
    media: [],
  } satisfies Submission;
}
function resources({
  paused = false,
  draft = submission(),
  requestedAt,
}: { paused?: boolean; draft?: Submission; requestedAt?: number } = {}) {
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.startsWith("/catalog/games?")
      ? {
          games: [
            {
              id: "review",
              slug: "review-game",
              name: "Review game",
              asset: "",
              asset_alt: "",
              intake_enabled: true,
              paused: false,
            },
            {
              id: "closed",
              slug: "closed-game",
              name: "Closed game",
              asset: "",
              asset_alt: "",
              intake_enabled: true,
              paused: true,
            },
          ],
          next: "",
        }
      : path.startsWith("/submissions/")
        ? draft
        : release(paused),
    loading: false,
    error: null,
    requestedAt,
    reload: vi.fn(),
  }));
}
function renderAt(entry: string) {
  const router = createMemoryRouter(
    [
      { path: "/sell/new", element: <NewSubmission /> },
      { path: "/sell/:id", element: <h1>Saved private submission</h1> },
    ],
    { initialEntries: [entry] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

it("shows open games as tiles and opens the sell page for the chosen game", async () => {
  resources();
  const router = renderAt("/sell/new");
  expect(screen.getByText("Choose the game.")).toBeInTheDocument();
  // A closed game keeps its tile, greyed and off (board SellNew).
  expect(
    screen.getByRole("button", { name: "Closed game Not yet" }),
  ).toBeDisabled();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Review game Accepting" }),
  );
  // #603: a tile pick keeps the chooser shown while the form loads.
  expect(document.querySelector(".sell-start[data-picked]")).not.toBeNull();
  // R-081: the form is the page itself, not a modal over the chooser.
  expect(
    await screen.findByRole("region", {
      name: "Sell your Review game account",
    }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Close form" }),
  ).not.toBeInTheDocument();
  expect(router.state.location.search).toBe("?slug=review-game");
  expect(useResource).toHaveBeenCalledWith(
    "/catalog/games/review-game",
    expect.anything(),
  );
});

it("shows the games in the owner's order, not the API's (#371)", () => {
  vi.mocked(useResource).mockReturnValue({
    data: {
      games: [
        { slug: "dota-2", name: "Dota 2", display_order: 3 },
        { slug: "mobile-legends", name: "Mobile Legends", display_order: 1 },
      ].map((game) => ({ ...game, id: game.slug, intake_enabled: true })),
      next: "",
    },
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  renderAt("/sell/new");
  expect(
    screen
      .getAllByRole("button", { name: /Accepting/ })
      .map((tile) => tile.textContent),
  ).toEqual(["Mobile Legends Accepting", "Dota 2 Accepting"]);
});

it("creates the draft and records it and its step in the address", async () => {
  resources();
  vi.mocked(post).mockResolvedValueOnce(submission());
  const router = renderAt("/sell/new?slug=review-game");
  fireEvent.change(
    await screen.findByLabelText("Title for your listing (required)"),
    {
      target: { value: "Private review title" },
    },
  );
  fireEvent.click(screen.getByRole("button", { name: "Save and add photos" }));
  await screen.findByRole("heading", { name: "Required uploads" });
  await waitFor(() => {
    expect(router.state.location.search).toBe(
      `?slug=review-game&draft=${draftID}&step=media`,
    );
  });
  expect(vi.mocked(post).mock.calls[0]?.[1]).toMatchObject({
    slug: "review-game",
    release_id: "release",
    title: "Private review title",
  });
});

it("leaves the sell page through its back link, with no close button", async () => {
  resources();
  renderAt("/sell/new?slug=review-game");
  await screen.findByRole("region", {
    name: "Sell your Review game account",
  });
  // R-081: a page has no close button; "← Selling" (above the h1, in the
  // page header) leaves, and the record draft boundary asks first when
  // there is unsaved work.
  expect(
    screen.queryByRole("button", { name: "Close form" }),
  ).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});

it("asks before Back to the games drops typed answers", async () => {
  resources();
  const router = renderAt("/sell/new?slug=review-game");
  fireEvent.change(
    await screen.findByLabelText("Title for your listing (required)"),
    { target: { value: "Typed" } },
  );
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  const prompt = await screen.findByRole("alertdialog");
  expect(router.state.location.search).toBe("?slug=review-game");
  fireEvent.click(
    within(prompt).getByRole("button", { name: "Leave without saving" }),
  );
  await waitFor(() => {
    expect(router.state.location.search).toBe("");
  });
  await waitFor(() => {
    expect(
      screen.getByRole("heading", { name: "Sell your account" }),
    ).toHaveFocus();
  });
});

it("does not open a paused game and keeps the tiles", () => {
  resources({ paused: true });
  renderAt("/sell/new?slug=review-game");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(
    screen.getByText("This game is not accepting new submissions right now."),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Review game Accepting" }),
  ).toBeEnabled();
});

it("hides the chooser while the chosen game's form loads (#603)", () => {
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.startsWith("/catalog/games?") ? { games: [], next: "" } : null,
    loading: !path.startsWith("/catalog/games?"),
    error: null,
    reload: vi.fn(),
  }));
  const { container } = render(
    <RouterProvider
      router={createMemoryRouter(
        [{ path: "/sell/new", element: <NewSubmission /> }],
        { initialEntries: ["/sell/new?slug=review-game"] },
      )}
    />,
  );
  expect(
    container.querySelector(".sell-start .sell-form-loading"),
  ).toHaveTextContent("Loading the sell form…");
  // The paused or unknown answers above carry no marker, so the tiles return.
  expect(readFileSync("app/submissions/sell.css", "utf8")).toMatch(
    /\.sell-start:where\(:not\(\[data-picked\]\)\):has\(\.sell-form-loading\)\s*>\s*\.sell-chooser\s*\{\s*display:\s*none;/,
  );
  expect(container.querySelector(".sell-start[data-picked]")).toBeNull();
});

it("keeps the chooser away while the closed form's sale opens (#612)", async () => {
  // Both ways out of the form: its own submit or close, and a draft address
  // whose draft is no longer editable.
  const chooserHidden =
    /\.sell-start:has\(\.form-page, \.sell-form-closing\)\s*>\s*\.sell-chooser,/;
  expect(readFileSync("app/submissions/sell.css", "utf8")).toMatch(
    chooserHidden,
  );
  resources({ draft: submission("submitted") });
  const address = `/sell/new?slug=review-game&draft=${draftID}&step=review`;
  // The markup of the moment before the redirect (its effect) runs.
  expect(
    renderToString(
      <RouterProvider
        router={createMemoryRouter(
          [{ path: "/sell/new", element: <NewSubmission /> }],
          { initialEntries: [address] },
        )}
      />,
    ),
  ).toContain('class="sell-form-closing"');
  const router = renderAt(address);
  await waitFor(() => {
    expect(router.state.location.pathname).toBe(`/sell/${draftID}`);
  });
});

it("marks the page as closing once the form reports its submission (#612)", async () => {
  resources();
  const dialog = vi
    .spyOn(sellerDialog, "SellAccountDialog")
    .mockImplementation(({ onSubmitted }) => (
      <button
        type="button"
        onClick={() => {
          onSubmitted(submission("submitted"));
        }}
      >
        Submit it
      </button>
    ));
  try {
    const router = renderAt("/sell/new");
    fireEvent.click(
      screen.getByRole("button", { name: "Review game Accepting" }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Submit it" }));
    // The picked game's page: the marker hides the chooser here too.
    expect(
      document.querySelector(".sell-start[data-picked] .sell-form-closing"),
    ).not.toBeNull();
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(`/sell/${draftID}`);
    });
  } finally {
    dialog.mockRestore();
  }
});

it("moves focus from the picked game to the form's heading (#618)", async () => {
  resources();
  renderAt("/sell/new");
  const tile = screen.getByRole("button", { name: "Review game Accepting" });
  tile.focus();
  fireEvent.click(tile);
  await waitFor(() => {
    expect(
      screen.getByRole("heading", { name: "Account details" }),
    ).toHaveFocus();
  });
});

it("explains an unavailable game without opening an empty form", () => {
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.startsWith("/catalog/games?") ? { games: [], next: "" } : null,
    loading: false,
    error: path.startsWith("/catalog/games?")
      ? null
      : Object.assign(new APIError("Not found"), { status: 404 }),
    reload: vi.fn(),
  }));
  renderAt("/sell/new?slug=missing-game");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(
    screen.getByText("This game is unavailable. Choose another game."),
  ).toBeInTheDocument();
  expect(
    screen.getByText("No games on this page are accepting accounts."),
  ).toBeInTheDocument();
});

it("lets sellers retry the game list after a failed load", () => {
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: null,
    loading: false,
    error: new APIError("Could not load games"),
    reload,
  });
  renderAt("/sell/new");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reload).toHaveBeenCalledOnce();
  expect(post).not.toHaveBeenCalled();
});

it("keeps a newly created draft on Account when the details save fails", async () => {
  resources();
  vi.mocked(post)
    .mockResolvedValueOnce(submission())
    .mockRejectedValueOnce(new APIError("Could not save account details"));
  const router = renderAt("/sell/new?slug=review-game");
  fireEvent.change(
    await screen.findByLabelText("Title for your listing (required)"),
    {
      target: { value: "Private review title" },
    },
  );
  fireEvent.change(screen.getByLabelText("Seller notes (optional)"), {
    target: { value: "Keep my entered notes for retry" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save and add photos" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Could not save account details",
  );
  expect(router.state.location.search).toBe(
    `?slug=review-game&draft=${draftID}&step=account`,
  );
  expect(screen.getByLabelText("Seller notes (optional)")).toHaveValue(
    "Keep my entered notes for retry",
  );
});

it("reopens a saved draft on the step named in the address", async () => {
  resources();
  renderAt(`/sell/new?slug=review-game&draft=${draftID}&step=media`);
  expect(
    await screen.findByRole("heading", { name: "Required uploads" }),
  ).toBeVisible();
  expect(useResource).toHaveBeenCalledWith(
    `/submissions/${draftID}`,
    expect.anything(),
  );
});

it("sends an already submitted draft address to its overview", async () => {
  resources({ draft: submission("submitted") });
  const router = renderAt(
    `/sell/new?slug=review-game&draft=${draftID}&step=review`,
  );
  await waitFor(() => {
    expect(router.state.location.pathname).toBe(`/sell/${draftID}`);
  });
  expect(router.state.location.search).toBe("?section=overview");
});

it("closes the sell form when the customer session changes", async () => {
  resources();
  renderAt("/sell/new?slug=review-game");
  await screen.findByRole("region", {
    name: "Sell your Review game account",
  });
  window.dispatchEvent(
    new CustomEvent("boosterplus:session-changed", {
      detail: { portal: "customer" },
    }),
  );
  expect(
    await screen.findByText(
      "Access changed. Private details and unsent drafts have been cleared.",
    ),
  ).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  // R2-07: stacked actions, Sign in first as the primary action.
  const signIn = screen.getByRole("link", {
    name: "Sign in to this workspace",
  });
  expect(signIn).toHaveClass("button");
  expect(signIn.parentElement).toHaveClass("sell-recovery-actions");
  expect(signIn.parentElement?.firstElementChild).toBe(signIn);
  expect(signIn.parentElement).toContainElement(
    screen.getByRole("button", { name: "Check submission access" }),
  );
});

it("passes the draft read start through SellHost for media freshness", async () => {
  resources({ requestedAt: 123 });
  const dialog = vi
    .spyOn(sellerDialog, "SellAccountDialog")
    .mockImplementation(() => <p>Timestamp-aware seller dialog</p>);
  try {
    renderAt(`/sell/new?slug=review-game&draft=${draftID}&step=media`);
    await screen.findByText("Timestamp-aware seller dialog");
    expect(
      dialog.mock.calls.some(([props]) => props.valueRequestedAt === 123),
    ).toBe(true);
  } finally {
    dialog.mockRestore();
  }
});
