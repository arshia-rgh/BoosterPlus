import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { get, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { gameGroups, homeState, staffHomeStates } from "./game-state";
import CatalogAdmin from "./admin";
import { loadAllGames } from "./loaders.server";
import { emptyConfiguration, type Draft, type Listing } from "./model";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

type Game = Listing["games"][number];
const on = [
  {
    service: "boost" as const,
    state: "active" as const,
    description: "",
    reason: "",
  },
  {
    service: "accounts" as const,
    state: "off" as const,
    description: "",
    reason: "",
  },
  {
    service: "shop" as const,
    state: "off" as const,
    description: "",
    reason: "",
  },
  {
    service: "news" as const,
    state: "off" as const,
    description: "",
    reason: "",
  },
];
const off = on.map((policy) => ({ ...policy, state: "off" as const }));
function game(slug: string, extra: Partial<Game> = {}): Game {
  return {
    id: slug,
    slug,
    name: slug,
    description: "",
    asset: "",
    asset_alt: "",
    paused: false,
    published: true,
    archived: false,
    revision: 1,
    capabilities: on,
    display_order: 100,
    ...extra,
  };
}

it("keeps the owner's lead when another game opens (#371)", () => {
  const mlbb = game("mobile-legends", { display_order: 1 });
  const closed = {
    next: "",
    games: [game("dota-2", { capabilities: off }), mlbb],
  };
  expect(gameGroups(closed).open[0]?.slug).toBe("mobile-legends");
  // Opening a Dota 2 service: alphabetically first, but the owner order wins.
  const opened = { next: "", games: [game("dota-2"), mlbb] };
  expect(gameGroups(opened).open.map((g) => g.slug)).toEqual([
    "mobile-legends",
    "dota-2",
  ]);
  // Only a reorder changes the lead; ties fall back to slug.
  const reordered = {
    next: "",
    games: [game("dota-2", { display_order: 1 }), mlbb],
  };
  expect(gameGroups(reordered).open[0]?.slug).toBe("dota-2");
});

it("names the home state the way the home page treats a game", () => {
  expect(homeState(game("a"))).toBe("open");
  expect(homeState(game("a", { capabilities: off }))).toBe("notOpen");
  // Card #370: news never opens a game, in the staff list too.
  const newsOnly = off.map((policy) =>
    policy.service === "news"
      ? { ...policy, state: "active" as const }
      : policy,
  );
  expect(homeState(game("a", { capabilities: newsOnly }))).toBe("notOpen");
  expect(homeState(game("a", { paused: true }))).toBe("paused");
  expect(homeState(game("a", { published: false }))).toBe("notListed");
  expect(homeState(game("a", { archived: true }))).toBe("notListed");
});

it("shows the live state and the after-publish state apart", () => {
  // Draft turned boosting off; the published release still has it on.
  expect(
    staffHomeStates(game("a", { capabilities: off, live_capabilities: on })),
  ).toEqual({ live: "open", next: "notOpen" });
  // Never published: nothing live, the draft would open it.
  expect(staffHomeStates(game("a", { published: false }))).toEqual({
    live: "notListed",
    next: "open",
  });
  expect(staffHomeStates(game("a", { live_capabilities: on }))).toEqual({
    live: "open",
    next: "open",
  });
});

it("reads every page of the catalog for the home page", async () => {
  const pages: Record<string, Listing> = {
    "": { games: [game("a")], next: "a" },
    a: { games: [game("b")], next: "b" },
    b: { games: [game("c", { display_order: 1 })], next: "" },
  };
  const fetcher = vi.fn((url: URL) =>
    Promise.resolve(
      new Response(JSON.stringify(pages[url.searchParams.get("after") ?? ""])),
    ),
  );
  vi.stubGlobal("fetch", fetcher);
  const listing = await loadAllGames();
  expect(listing.games.map((g) => g.slug)).toEqual(["a", "b", "c"]);
  expect(fetcher).toHaveBeenCalledTimes(3);
  expect(gameGroups(listing).open[0]?.slug).toBe("c");
});

const listing: Listing = {
  next: "",
  // Slug order from the API; the table shows the homepage order.
  games: [
    game("dota-2", { capabilities: on, live_capabilities: off }),
    game("mobile-legends", { display_order: 1, live_capabilities: on }),
  ],
};
function mount(entry: string) {
  vi.mocked(useResource).mockReturnValue({
    data: listing,
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  const router = createMemoryRouter(
    [{ path: "/admin/catalog", element: <CatalogAdmin /> }],
    { initialEntries: [entry] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

it("lists each game's position and homepage state", () => {
  mount("/admin/catalog");
  const rows = screen.getAllByRole("row");
  expect(rows[0]).toHaveTextContent("Position");
  expect(rows[0]).toHaveTextContent("Homepage");
  expect(rows[1]).toHaveTextContent("1");
  expect(rows[1]).toHaveTextContent("Open");
  expect(rows[1]).not.toHaveTextContent("After publish");
  expect(rows[2]).toHaveTextContent("100");
  expect(rows[2]).toHaveTextContent("Not open yet");
  expect(rows[2]).toHaveTextContent("After publish: Open");
});

it("saves a position at once, without publishing", async () => {
  const id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const draft: Draft = {
    id,
    slug: "dota-2",
    revision: 4,
    published: true,
    paused: false,
    archived: false,
    current_release: "release",
    display_order: 100,
    configuration: emptyConfiguration("Dota 2"),
  };
  vi.mocked(get).mockResolvedValue(draft);
  vi.mocked(post).mockResolvedValue({
    ...draft,
    revision: 5,
    display_order: 2,
  });
  const router = mount(`/admin/catalog?game=${id}&section=catalog-publish`);
  const field = await screen.findByLabelText("Position (1–999)");
  const save = screen.getByRole("button", { name: "Save position" });
  expect(save).toBeDisabled();
  // Enter on a value equal to the saved one sends nothing (no revision bump).
  fireEvent.change(field, { target: { value: "5" } });
  fireEvent.change(field, { target: { value: "100" } });
  expect(save).toBeDisabled();
  const form = field.closest("form");
  if (!form) throw new Error("position form missing");
  fireEvent.submit(form);
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(field, { target: { value: "0" } });
  fireEvent.click(save);
  expect(
    await screen.findByText("Enter a whole number from 1 to 999."),
  ).toBeInTheDocument();
  expect(field).toHaveFocus();
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(field, { target: { value: "2" } });
  expect(
    screen.queryByText("Enter a whole number from 1 to 999."),
  ).not.toBeInTheDocument();
  fireEvent.click(save);
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      `/admin/catalog/games/${id}/position`,
      expect.objectContaining({ revision: 4, display_order: 2 }),
      expect.anything(),
    );
  });
  await waitFor(() => {
    expect(field).toHaveValue("2");
  });
  expect(save).toBeDisabled();
  expect(
    screen.getByText("Position saved. The homepage uses it now."),
  ).toBeInTheDocument();
  // "02" and " 2 " are the saved 2, so there is nothing to save.
  fireEvent.change(field, { target: { value: "02" } });
  expect(save).toBeDisabled();
  fireEvent.change(field, { target: { value: " 2 " } });
  expect(save).toBeDisabled();
  fireEvent.change(field, { target: { value: "2" } });
  // The button disables itself, so focus stays on the field.
  await waitFor(() => {
    expect(field).toHaveFocus();
  });
  // Leaving the section and coming back keeps the normal section focus.
  await act(() =>
    router.navigate(`/admin/catalog?game=${id}&section=catalog-basics`),
  );
  await act(() =>
    router.navigate(`/admin/catalog?game=${id}&section=catalog-publish`),
  );
  expect(field).not.toHaveFocus();
});

it("guards leaving with a typed position, and Discard restores it", async () => {
  const id = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  vi.mocked(get).mockResolvedValue({
    id,
    slug: "dota-2",
    revision: 4,
    published: true,
    paused: false,
    archived: false,
    current_release: "release",
    display_order: 100,
    configuration: emptyConfiguration("Dota 2"),
  } satisfies Draft);
  mount(`/admin/catalog?game=${id}&section=catalog-publish`);
  const field = await screen.findByLabelText("Position (1–999)");
  // "100.0" is not the saved "100": Enter shows the error instead of nothing.
  fireEvent.change(field, { target: { value: "100.0" } });
  const form = field.closest("form");
  if (!form) throw new Error("position form missing");
  fireEvent.submit(form);
  expect(
    await screen.findByText("Enter a whole number from 1 to 999."),
  ).toBeInTheDocument();
  fireEvent.change(field, { target: { value: "6" } });
  fireEvent.click(screen.getByRole("button", { name: "All catalog drafts" }));
  expect(
    await screen.findByText("You have unsaved catalog edits."),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Stay in editor" }));
  expect(field).toHaveValue("6");
  fireEvent.click(
    // Inside the closed Maintenance disclosure.
    screen.getByRole("button", { name: "Discard unsaved edits", hidden: true }),
  );
  expect(field).toHaveValue("100");
  expect(post).not.toHaveBeenCalled();
});

it("keeps the pages already read when a later page fails", async () => {
  const fetcher = vi.fn((url: URL) =>
    Promise.resolve(
      url.searchParams.get("after")
        ? new Response("down", { status: 503 })
        : new Response(JSON.stringify({ games: [game("a")], next: "a" })),
    ),
  );
  vi.stubGlobal("fetch", fetcher);
  const listing = await loadAllGames();
  expect(listing.games.map((g) => g.slug)).toEqual(["a"]);
});
