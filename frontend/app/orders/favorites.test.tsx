import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { command, get, post } from "../identity/api";
import { useResource } from "./resource";
import Favorites, { FavoriteButton } from "./favorites";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
  command: vi.fn(),
  get: vi.fn(),
}));
vi.mock("./resource", () => ({ useResource: vi.fn() }));
afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});
it("moves from the disabled save action to the saved destination", async () => {
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  vi.mocked(post).mockResolvedValue({});
  render(
    <MemoryRouter>
      <FavoriteButton kind="game" slug="synthetic" />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Save to favorites" }));
  const link = await screen.findByRole("link", { name: "View favorites" });
  await waitFor(() => expect(link).toHaveFocus());
  expect(
    screen.getByRole("button", { name: "Saved to favorites" }),
  ).toBeDisabled();
});
it("focuses the local failed-save notice and leaves retry available", async () => {
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  vi.mocked(post).mockRejectedValue(new Error("Unavailable"));
  render(
    <MemoryRouter>
      <FavoriteButton kind="game" slug="synthetic" />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Save to favorites" }));
  await screen.findByRole("alert");
  await waitFor(() =>
    expect(
      screen.getByRole("group", { name: "Favorite could not be saved" }),
    ).toHaveFocus(),
  );
  expect(
    screen.getByRole("button", { name: "Save to favorites" }),
  ).toBeEnabled();
});
it("keeps keyboard context after removing a saved row", async () => {
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  vi.mocked(command).mockResolvedValue(undefined);
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: {
      favorites: [
        {
          id: "synthetic",
          kind: "game",
          slug: "synthetic",
          service: "",
          package: "",
          name: "Synthetic game",
          available: true,
        },
      ],
      next: "",
    },
    loading: false,
    error: null,
    reload,
  });
  render(
    <MemoryRouter>
      <Favorites />
    </MemoryRouter>,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Remove Synthetic game" }),
  );
  await waitFor(() => {
    expect(reload).toHaveBeenCalledOnce();
  });
  await waitFor(() =>
    expect(
      screen.getByRole("heading", { name: "Your saved offers" }),
    ).toHaveFocus(),
  );
});
function saved(favorites: Record<string, unknown>[]) {
  vi.mocked(useResource).mockReturnValue({
    data: { favorites, next: "" },
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter>
      <Favorites />
    </MemoryRouter>,
  );
}
it("shows a package's current name, its game and its published price (board)", async () => {
  vi.mocked(get).mockResolvedValue({
    configuration: {
      name: "Synthetic Game",
      services: [{ key: "boost", name: "Boost", fields: [], rules: [] }],
      packages: [
        {
          key: "pack",
          name: "Current pack name",
          service: "boost",
          variants: [
            {
              key: "basic",
              name: "Basic",
              currency: "USD",
              amount_minor: "2400",
              capacity: 3,
              preset_answers: {},
            },
          ],
        },
      ],
    },
  });
  saved([
    {
      id: "pack",
      kind: "package",
      slug: "synthetic",
      service: "",
      package: "pack",
      name: "Synthetic Game / Saved pack name",
      available: true,
    },
  ]);
  // Rows wait for the catalog read, so the name never changes in place.
  expect(screen.queryByRole("link", { name: "Saved pack name" })).toBeNull();
  expect(screen.getByText("Loading saved items…")).toBeInTheDocument();
  expect(
    await screen.findByRole("link", { name: "Current pack name" }),
  ).toHaveAttribute("href", "/games/synthetic/packages/pack");
  expect(screen.getByText("Synthetic Game · Boosting")).toBeVisible();
  expect(screen.getByText("USD 24.00")).toBeVisible();
  expect(get).toHaveBeenCalledOnce();
});
it("marks an unavailable item without a link or a price", () => {
  saved([
    {
      id: "account",
      kind: "account",
      slug: "synthetic",
      service: "",
      package: "listing",
      name: "Mythic account",
      available: false,
    },
  ]);
  expect(screen.queryByRole("link", { name: "Mythic account" })).toBeNull();
  expect(screen.getByText("Currently unavailable")).toBeVisible();
  expect(screen.queryByText(/USD/)).toBeNull();
  expect(
    screen.getByRole("button", { name: "Remove Mythic account" }),
  ).toBeEnabled();
});
it("offers games when nothing is saved", () => {
  saved([]);
  expect(
    screen.getByRole("heading", { name: "No saved offers yet." }),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "Explore games" })).toHaveAttribute(
    "href",
    "/games",
  );
  expect(
    screen.queryByRole("heading", { name: "Your saved offers" }),
  ).toBeNull();
});
it("moves focus to the empty state's title after removing the last item", async () => {
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  vi.mocked(command).mockResolvedValue(undefined);
  const item = {
    id: "last",
    kind: "game",
    slug: "synthetic",
    service: "",
    package: "",
    name: "Synthetic game",
    available: true,
  };
  const answer = (favorites: (typeof item)[], reload: () => void) => ({
    data: { favorites, next: "" },
    loading: false,
    error: null,
    reload,
  });
  const reload = vi.fn(() => {
    vi.mocked(useResource).mockReturnValue(answer([], reload));
  });
  vi.mocked(useResource).mockReturnValue(answer([item], reload));
  const view = render(
    <MemoryRouter>
      <Favorites />
    </MemoryRouter>,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Remove Synthetic game" }),
  );
  await waitFor(() => {
    expect(reload).toHaveBeenCalledOnce();
  });
  view.rerender(
    <MemoryRouter>
      <Favorites />
    </MemoryRouter>,
  );
  await waitFor(() =>
    expect(
      screen.getByRole("heading", { name: "No saved offers yet." }),
    ).toHaveFocus(),
  );
});
