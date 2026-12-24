import { readFileSync } from "node:fs";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createMemoryRouter, MemoryRouter, RouterProvider } from "react-router";
import { AccountMarket } from "./market";
import { afterEach, expect, it, vi } from "vitest";
import { get } from "../identity/api";
import MarketFilters from "./market-filters";
import { accountsQuery } from "./market-query";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState({}, "", "/");
});

function mount(query = "", global = false) {
  const apply = vi.fn();
  render(
    <MemoryRouter>
      <MarketFilters
        params={new URLSearchParams(query)}
        {...(!global ? { gameSlug: "game" } : {})}
        apply={apply}
      />
    </MemoryRouter>,
  );
  return apply;
}
it("preserves the explicit language when applying marketplace search without forwarding it to the catalog API", async () => {
  vi.mocked(get).mockResolvedValue({ items: [], games: [], next: "" });
  const router = createMemoryRouter(
    [{ path: "/accounts", element: <AccountMarket /> }],
    { initialEntries: ["/accounts?lang=fr"] },
  );
  render(<RouterProvider router={router} />);
  const search = screen.getByRole("searchbox", { name: "Search accounts" });
  fireEvent.change(search, { target: { value: "abcd" } });
  fireEvent.keyDown(search, { key: "Enter" });
  await waitFor(() => {
    expect(
      new URLSearchParams(router.state.location.search).get("search"),
    ).toBe("abcd");
  });
  expect(new URLSearchParams(router.state.location.search).get("lang")).toBe(
    "fr",
  );
  expect(
    vi.mocked(get).mock.calls.some(([path]) => path.includes("lang=")),
  ).toBe(false);
});
const choices = { regions: ["Europe"], ranks: ["Gold II", "GOLD I", "Star"] };
it("offers the regions and rank families on sale and applies a choice at once", async () => {
  vi.mocked(get).mockResolvedValue(choices);
  const apply = mount("max_minor=1000&after=cursor");
  fireEvent.change(await screen.findByLabelText("Account region"), {
    target: { value: "" },
  });
  await screen.findByRole("option", { name: "Europe" });
  expect(
    [...screen.getByLabelText<HTMLSelectElement>("Account rank").options].map(
      (option) => option.text,
    ),
  ).toEqual(["Any rank", "Gold", "Star"]);
  fireEvent.change(screen.getByLabelText("Account region"), {
    target: { value: "Europe" },
  });
  expect(apply).toHaveBeenLastCalledWith({ region: "Europe" });
  expect(screen.queryByLabelText("Game")).not.toBeInTheDocument();
});
it("keeps a chosen value that no account has now", () => {
  vi.mocked(get).mockResolvedValue({ regions: [], ranks: [] });
  mount("region=Asia");
  expect(screen.getByLabelText("Account region")).toHaveValue("Asia");
});
it("searches when the field is left, never while typing", () => {
  vi.mocked(get).mockResolvedValue(choices);
  const apply = mount();
  const search = screen.getByLabelText("Search accounts");
  fireEvent.change(search, { target: { value: " Gusion " } });
  expect(apply).not.toHaveBeenCalled();
  fireEvent.blur(search);
  expect(apply).toHaveBeenCalledExactlyOnceWith({ search: "Gusion" });
});
it("rejects ambiguous or rounded prices and returns to the field", async () => {
  vi.mocked(get).mockResolvedValue(choices);
  const apply = mount();
  const price = screen.getByLabelText("Maximum price");
  fireEvent.change(price, { target: { value: "12.345" } });
  fireEvent.keyDown(price, { key: "Enter" });
  await waitFor(() => {
    expect(price).toHaveFocus();
  });
  expect(apply).not.toHaveBeenCalled();
  expect(price).toHaveAccessibleDescription(
    "Enter a positive price with at most two decimal places.",
  );
  fireEvent.change(price, { target: { value: "12.34" } });
  expect(price).toBeValid();
  fireEvent.keyDown(price, { key: "Enter" });
  expect(apply).toHaveBeenCalledWith({ max_minor: "1234" });
});
it("compares prices in USD, the currency accounts are sold in", () => {
  const currency = (search: string) =>
    new URLSearchParams(accountsQuery(new URLSearchParams(search), "game")).get(
      "currency",
    );
  expect(currency("max_minor=1000")).toBe("USD");
  expect(currency("sort=price_desc")).toBe("USD");
  // An old link can't filter by something the page no longer shows.
  expect(currency("sort=price_desc&currency=EUR")).toBe("USD");
  expect(currency("currency=EUR")).toBe("");
  expect(currency("")).toBe("");
});
it("loads bounded game choices, retains a missing one and supports retry", async () => {
  const games = vi
    .fn()
    .mockResolvedValueOnce({
      games: [{ slug: "one", name: "First game" }],
      next: "one",
    })
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({
      games: [{ slug: "two", name: "Second game" }],
      next: "",
    });
  vi.mocked(get).mockImplementation((path) =>
    path.startsWith("/accounts/filters")
      ? Promise.resolve(choices)
      : (games() as Promise<unknown>),
  );
  const apply = mount("slug=old&region=Europe&max_minor=100", true);
  expect(screen.getByLabelText("Game")).toHaveValue("old");
  await screen.findByRole("option", { name: "First game" });
  fireEvent.click(screen.getByRole("button", { name: "More game choices" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Retry game choices" }),
  );
  await screen.findByRole("option", { name: "Second game" });
  expect(
    screen.getByRole("option", { name: "First game" }),
  ).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Game"), { target: { value: "two" } });
  // A region of the old game means nothing in the new one.
  expect(apply).toHaveBeenCalledWith({
    slug: "two",
    region: "",
    rank: "",
  });
});

it.each(["/", "/ru"])(
  "keeps every quick change and the text being typed while the list loads (under %s)",
  async (basename) => {
    vi.mocked(get).mockImplementation((path) =>
      Promise.resolve(
        path.startsWith("/accounts/filters")
          ? choices
          : { items: [], games: [], next: "" },
      ),
    );
    let load = () => {};
    const router = createMemoryRouter(
      [
        {
          path: "/accounts",
          element: <AccountMarket gameSlug="game" />,
          loader: ({ request }) =>
            new URL(request.url).searchParams.has("region")
              ? new Promise<null>((resolve) => {
                  load = () => {
                    resolve(null);
                  };
                })
              : null,
        },
      ],
      {
        basename,
        initialEntries: [
          `${basename.slice(1) && basename}/accounts?after=cursor`,
        ],
      },
    );
    render(<RouterProvider router={router} />);
    await screen.findByRole("option", { name: "Europe" });
    fireEvent.change(screen.getByLabelText("Account region"), {
      target: { value: "Europe" },
    });
    // The choice shows before the list has loaded.
    await waitFor(() => {
      expect(screen.getByLabelText("Account region")).toHaveValue("Europe");
    });
    const search = screen.getByLabelText("Search accounts");
    fireEvent.change(search, { target: { value: "layla" } });
    fireEvent.blur(search);
    fireEvent.change(screen.getByLabelText("Maximum price"), {
      target: { value: "50" },
    });
    fireEvent.change(screen.getByLabelText("Account rank"), {
      target: { value: "Gold" },
    });
    await waitFor(() => {
      load();
      expect(router.state.navigation.state).toBe("idle");
      expect(router.state.location.search).toContain("rank");
    });
    expect(
      Object.fromEntries(new URLSearchParams(router.state.location.search)),
    ).toEqual({ region: "Europe", search: "layla", rank: "Gold" });
    expect(screen.getByLabelText("Maximum price")).toHaveValue("50");
    expect(search).toHaveValue("layla");
    // Back changes the address, then the fields it belongs to.
    await act(() => router.navigate("/accounts"));
    expect(search).toHaveValue("");
  },
);
it("says that the games load without taking space from the page below", () => {
  vi.mocked(get).mockReturnValue(new Promise(() => undefined));
  mount("", true);
  expect(
    screen.getByText("Loading games with available accounts…"),
  ).toHaveClass("sr-only");
});
it("takes a typed rank until a game is chosen", () => {
  vi.mocked(get).mockResolvedValue({ ...choices, games: [], next: "" });
  const apply = mount("", true);
  const rank = screen.getByLabelText("Account rank");
  fireEvent.change(rank, { target: { value: " Epic " } });
  expect(apply).not.toHaveBeenCalled();
  fireEvent.keyDown(rank, { key: "Enter" });
  expect(apply).toHaveBeenCalledExactlyOnceWith({ rank: "Epic" });
});

it("forgets a typed rank that wasn't applied when a game is chosen", async () => {
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.startsWith("/accounts/filters")
        ? choices
        : {
            items: [],
            games: [{ slug: "one", name: "First game" }],
            next: "",
          },
    ),
  );
  const router = createMemoryRouter(
    [{ path: "/accounts", element: <AccountMarket /> }],
    { initialEntries: ["/accounts"] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByRole("option", { name: "First game" });
  const type = (label: string, value: string) => {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
    fireEvent.blur(screen.getByLabelText(label));
  };
  type("Maximum price", "1.123");
  type("Account rank", "Diamond");
  fireEvent.change(screen.getByLabelText("Game"), { target: { value: "one" } });
  await screen.findByRole("option", { name: "Any rank" });
  type("Maximum price", "10");
  await waitFor(() => {
    expect(
      Object.fromEntries(new URLSearchParams(router.state.location.search)),
    ).toEqual({ slug: "one", max_minor: "1000" });
  });
  // Clearing the filters empties the fields too.
  fireEvent.click(await screen.findByRole("button", { name: "Clear filters" }));
  await waitFor(() => {
    expect(router.state.location.search).toBe("");
    expect(screen.getByLabelText("Maximum price")).toHaveValue("");
  });
  expect(screen.getByLabelText("Search accounts")).toHaveFocus();
  expect(screen.getByLabelText("Account rank")).toHaveValue("");
});

it.each([
  ["a game's list", "game", 7],
  ["the list of all games", undefined, 8],
] as const)(
  "sweeps over the picture and every line of three loading cards on %s (#963)",
  (_, gameSlug, bars) => {
    vi.mocked(get).mockReturnValue(new Promise(() => undefined));
    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: <AccountMarket {...(gameSlug ? { gameSlug } : {})} />,
        },
      ],
      { initialEntries: ["/"] },
    );
    const view = render(<RouterProvider router={router} />);
    // The words in the bars only hold the place (jsdom has no stylesheet).
    expect(readFileSync("app/resale/market-board.css", "utf8")).toMatch(
      /\.market-card-skeleton \.skeleton > span \{\s*visibility: hidden;/,
    );
    const cards = view.container.querySelectorAll(".market-card-skeleton");
    expect(cards).toHaveLength(3);
    for (const card of cards) {
      expect(card).toHaveAttribute("aria-hidden", "true");
      expect(card.querySelectorAll(".skeleton")).toHaveLength(bars);
      expect(card.querySelectorAll(".market-card-game")).toHaveLength(
        gameSlug ? 0 : 1,
      );
      for (const place of [
        ".market-card-media",
        ".market-card-title",
        ".market-card-facts",
        ".game-money",
        ".market-card-foot > .game-subtle",
      ])
        expect(card.querySelector(`${place} > .skeleton`)).not.toBeNull();
    }
  },
);
