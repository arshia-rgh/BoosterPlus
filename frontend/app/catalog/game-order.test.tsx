import {
  act,
  cleanup,
  fireEvent,
  render,
  within,
  screen,
  waitFor,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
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
  const listing = await loadAllGames(new Request("https://playora.example/"));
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
  // The position card sits beside the game fields (AdmCatalog board).
  const router = mount(`/admin/catalog?game=${id}&section=catalog-basics`);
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
    router.navigate(`/admin/catalog?game=${id}&section=catalog-faq`),
  );
  await act(() =>
    router.navigate(`/admin/catalog?game=${id}&section=catalog-basics`),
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
  const router = mount(`/admin/catalog?game=${id}&section=catalog-basics`);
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
  // Closing the draft (the game leaves the address) is guarded.
  await act(() => router.navigate("/admin/catalog"));
  expect(
    await screen.findByText("You have unsaved catalog edits."),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Stay in editor" }));
  expect(field).toHaveValue("6");
  fireEvent.click(
    within(screen.getByRole("region", { name: "Maintenance" })).getByRole(
      "button",
      { name: "Discard unsaved edits" },
    ),
  );
  expect(field).toHaveValue("100");
  expect(post).not.toHaveBeenCalled();
});

it("opens a linked draft only once the game list above it has loaded (no layout shift)", async () => {
  vi.mocked(get).mockReturnValue(new Promise(() => {}));
  vi.mocked(useResource).mockReturnValue({
    data: null,
    loading: true,
    error: null,
    reload: vi.fn(),
  });
  const router = createMemoryRouter(
    [{ path: "/admin/catalog", element: <CatalogAdmin /> }],
    {
      initialEntries: [
        "/admin/catalog?game=bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      ],
    },
  );
  render(<RouterProvider router={router} />);
  expect(screen.queryByText("Loading draft…")).not.toBeInTheDocument();
  vi.mocked(useResource).mockReturnValue({
    data: listing,
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  // Any navigation re-renders the page with the loaded list.
  await act(() =>
    router.navigate(
      "/admin/catalog?game=bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb&state=",
    ),
  );
  expect(screen.getByText("Loading draft…")).toBeInTheDocument();
  // A filter resets the list, but the open editor (and its edits) stays.
  vi.mocked(useResource).mockReturnValue({
    data: null,
    loading: true,
    error: null,
    reload: vi.fn(),
  });
  await act(() =>
    router.navigate(
      "/admin/catalog?game=bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb&search=dota",
    ),
  );
  expect(screen.getByText("Loading draft…")).toBeInTheDocument();
  // Close returns to the plain list.
  fireEvent.click(screen.getByRole("button", { name: "Close editor" }));
  await waitFor(() => {
    expect(router.state.location.search).not.toContain("game=");
  });
  expect(screen.queryByText("Loading draft…")).not.toBeInTheDocument();
});

it("keeps the open editor and its section when paging the game list", async () => {
  vi.mocked(get).mockReturnValue(new Promise(() => {}));
  vi.mocked(useResource).mockReturnValue({
    data: { ...listing, next: "page-2" },
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  const game = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const router = createMemoryRouter(
    [{ path: "/admin/catalog", element: <CatalogAdmin /> }],
    { initialEntries: [`/admin/catalog?game=${game}&section=catalog-faq`] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(screen.getByRole("link", { name: "More drafts" }));
  await waitFor(() => {
    expect(router.state.location.search).toContain("after=page-2");
  });
  expect(router.state.location.search).toContain(`game=${game}`);
  expect(router.state.location.search).toContain("section=catalog-faq");
  expect(screen.getByText("Loading draft…")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("link", { name: "First catalog page" }));
  await waitFor(() => {
    expect(router.state.location.search).not.toContain("after=");
  });
  expect(router.state.location.search).toContain(`game=${game}`);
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
  const listing = await loadAllGames(new Request("https://playora.example/"));
  expect(listing.games.map((g) => g.slug)).toEqual(["a"]);
});

it("closes the editor after deleting an unpublished draft, with no leave prompt", async () => {
  const id = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
  const draft: Draft = {
    id,
    slug: "new-game",
    revision: 1,
    published: false,
    paused: false,
    archived: false,
    current_release: "",
    configuration: emptyConfiguration("New game"),
  };
  vi.mocked(get).mockResolvedValue(draft);
  vi.mocked(post).mockResolvedValue(null);
  // The Maintenance card (and its delete control) is on Basics.
  const router = mount(`/admin/catalog?game=${id}&section=catalog-basics`);
  fireEvent.click(
    await screen.findByLabelText("Delete this unpublished draft permanently"),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Delete unpublished draft" }),
  );
  await waitFor(() => {
    expect(router.state.location.search).not.toContain("game=");
  });
  // The URL changes before React re-renders: wait for the editor to go too.
  await waitFor(() => {
    expect(screen.queryByRole("region", { name: /Catalog editor/ })).toBeNull();
  });
  expect(screen.queryByRole("alert")).toBeNull();
});
it("brings the open editor into view on Edit, keeping its section", async () => {
  const draft: Draft = {
    id: "dota-2",
    slug: "dota-2",
    revision: 1,
    published: false,
    paused: false,
    archived: false,
    current_release: "",
    configuration: emptyConfiguration("dota-2"),
  };
  vi.mocked(get).mockResolvedValue(draft);
  const scroll = vi.fn();
  Element.prototype.scrollIntoView = scroll;
  const router = mount("/admin/catalog?game=dota-2&section=catalog-faq");
  await screen.findByRole("heading", { name: /Catalog editor/ });
  const before = router.state.location.search;
  fireEvent.click(screen.getByRole("button", { name: "Edit dota-2" }));
  expect(router.state.location.search).toBe(before);
  expect(scroll).toHaveBeenCalledWith({ block: "start" });
  expect(scroll.mock.contexts.at(-1)).toHaveAttribute(
    "id",
    "catalog-editor-title",
  );
  // Focus moves with the view, onto the open section's tab.
  expect(
    within(
      screen.getByRole("navigation", { name: "Catalog sections" }),
    ).getByRole("link", { name: "FAQ" }),
  ).toHaveFocus();
});
it("nests the Game & ranks cards under the section heading", async () => {
  const draft: Draft = {
    id: "dota-2",
    slug: "dota-2",
    revision: 1,
    published: false,
    paused: false,
    archived: false,
    current_release: "",
    configuration: emptyConfiguration("dota-2"),
  };
  vi.mocked(get).mockResolvedValue(draft);
  mount("/admin/catalog?game=dota-2&section=catalog-basics");
  expect(
    await screen.findByRole("heading", { level: 4, name: "Homepage position" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { level: 4, name: "Game art" }),
  ).toBeInTheDocument();
  // English game copy keeps its own direction in an Arabic workspace.
  expect(screen.getByLabelText("Game name")).toHaveAttribute("dir", "auto");
  expect(screen.getByLabelText("Game description")).toHaveAttribute(
    "dir",
    "auto",
  );
});
it("focuses the leave prompt when a list action meets unsaved edits", async () => {
  const id = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
  const draft: Draft = {
    id,
    slug: "new-game",
    revision: 1,
    published: false,
    paused: false,
    archived: false,
    current_release: "",
    configuration: emptyConfiguration("New game"),
  };
  vi.mocked(get).mockResolvedValue(draft);
  mount(`/admin/catalog?game=${id}&section=catalog-basics`);
  fireEvent.change(await screen.findByLabelText("Game name"), {
    target: { value: "Edited name" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Close editor" }));
  const prompt = await screen.findByText("You have unsaved catalog edits.");
  await waitFor(() => {
    expect(prompt.closest(".catalog-leave")).toHaveFocus();
  });
});

it("creates a draft from the dialog and opens it under the game list (AdmCatalog)", async () => {
  const id = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
  const created: Draft = {
    id,
    slug: "new-game",
    revision: 1,
    published: false,
    paused: false,
    archived: false,
    current_release: "",
    configuration: emptyConfiguration("New game"),
  };
  vi.mocked(post).mockResolvedValue(created);
  vi.mocked(get).mockResolvedValue(created);
  // jsdom has no modal dialogs.
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.setAttribute("open", "");
      },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.removeAttribute("open");
      },
    },
  });
  onTestFinished(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  });
  mount("/admin/catalog");
  const table = screen.getByRole("table", { name: "Game catalogs" });
  expect(within(table).getByText("/mobile-legends")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Create a game draft" }));
  const dialog = await screen.findByRole("dialog", {
    name: "Create a game draft",
  });
  fireEvent.change(within(dialog).getByLabelText("New game name"), {
    target: { value: "New game" },
  });
  fireEvent.change(within(dialog).getByLabelText(/New game slug/), {
    target: { value: "new-game" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Create draft" }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/admin/catalog/games",
      expect.objectContaining({ slug: "new-game" }),
      expect.anything(),
    );
  });
  expect(
    await screen.findByRole("region", {
      name: "Catalog editor · private draft",
    }),
  ).toBeInTheDocument();
  // The list stays on the page beside the open draft.
  expect(screen.getByRole("table", { name: "Game catalogs" })).toBeVisible();
  expect(
    screen.queryByRole("dialog", { name: "Create a game draft" }),
  ).not.toBeInTheDocument();
});

it("draws Create a game draft secondary while an editor is open (#636)", () => {
  vi.mocked(get).mockReturnValue(new Promise(() => {}));
  mount("/admin/catalog");
  const create = () =>
    screen.getByRole("button", { name: "Create a game draft" });
  expect(create()).toHaveAttribute("data-variant", "primary");
  cleanup();
  mount("/admin/catalog?game=bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
  expect(create()).toHaveAttribute("data-variant", "secondary");
});

it("hands the primary to Publish catalog on a clean Review & publish (#636)", async () => {
  const id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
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
  mount(`/admin/catalog?game=${id}&section=catalog-basics`);
  const save = await screen.findByRole("button", { name: "Save changes" });
  expect(save).toHaveAttribute("data-variant", "primary");
  cleanup();
  mount(`/admin/catalog?game=${id}&section=catalog-publish`);
  expect(
    await screen.findByRole("button", { name: "Save changes" }),
  ).toHaveAttribute("data-variant", "secondary");
  const publish = screen.getByRole("button", { name: "Publish catalog" });
  expect(publish).toHaveAttribute("data-variant", "primary");
  // With unsaved edits (the review tick is a draft change) Save leads and
  // Publish steps back.
  fireEvent.click(screen.getAllByRole("checkbox")[0] as HTMLElement);
  expect(publish).toHaveAttribute("data-variant", "secondary");
});
