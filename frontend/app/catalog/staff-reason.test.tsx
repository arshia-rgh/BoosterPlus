import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it, vi } from "vitest";
import { BoostingPage, GamePage } from "./public";
import { emptyConfiguration, type Release } from "./model";

// Card #372: staff write pause reasons in English, so every place that shows
// one marks it lang="en"; the translated whole-game pause sentence is ours.
const reason = "Diamond top-ups are paused while we change suppliers.";
const capabilities = (["boost", "accounts", "shop", "news"] as const).map(
  (service) => ({
    service,
    state: "paused" as const,
    description: "",
    reason,
  }),
);
const data = vi.hoisted((): { release?: unknown } => ({}));
vi.mock("react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router")>()),
  useLoaderData: () => data.release,
}));
vi.mock("./use-catalog-figures", () => ({ useCatalogFigures: () => null }));

function show(release: Release, path: string, page = <GamePage />) {
  data.release = release;
  return render(
    <RouterProvider
      router={createMemoryRouter([{ path: "/games/:slug/*", element: page }], {
        initialEntries: [path],
      })}
    />,
  );
}

const staff: Release = {
  id: "r",
  game_id: "g",
  slug: "example",
  version: 1,
  paused: false,
  created_at: "2026-12-08T00:00:00Z",
  configuration: {
    ...emptyConfiguration("Example"),
    discovery: { capabilities },
  },
};

it.each([
  ["the hub's service rows", "/games/example", <GamePage key="hub" />],
  [
    "a service's unavailable panel",
    "/games/example/shop",
    <GamePage key="shop" />,
  ],
  [
    "the boosting panel",
    "/games/example/boosting",
    <BoostingPage key="boost" />,
  ],
])("marks a staff reason as English on %s", (_, path, page) => {
  show(staff, path, page);
  for (const text of screen.getAllByText(reason))
    expect(text).toHaveAttribute("lang", "en");
});

it("leaves the translated whole-game pause sentence unmarked on the hub", () => {
  show({ ...staff, paused: true }, "/games/example");
  const sentences = screen.getAllByText(
    "Services for this game are temporarily unavailable.",
  );
  for (const text of sentences) expect(text.closest("[lang]")).toBeNull();
  expect(screen.queryByText(reason)).toBeNull();
});
