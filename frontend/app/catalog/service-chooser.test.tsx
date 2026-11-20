import { render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { GamePage } from "./public";
import { emptyConfiguration, type Release } from "./model";

vi.mock("../ui/motion", () => ({ useMotionPreference: () => "reduced" }));

type State = "active" | "paused" | "off";
function game(states: Partial<Record<string, State>> = {}): Release {
  const chosen = new Map(Object.entries(states));
  return {
    id: "release",
    game_id: "game",
    slug: "example",
    version: 1,
    paused: false,
    created_at: "2026-11-10T00:00:00Z",
    configuration: {
      ...emptyConfiguration("Example"),
      reviewed: true,
      discovery: {
        capabilities: (["boost", "accounts", "shop", "news"] as const).map(
          (service) => ({
            service,
            state: chosen.get(service) ?? "active",
            description: "",
            reason: "",
          }),
        ),
        promotions: [],
      },
    },
  };
}
const figures = {
  game_id: "game",
  release_id: "release",
  as_of: "2026-11-10T00:00:00Z",
  stale_at: "2099-01-01T00:00:00Z",
  services: ["boost", "accounts", "shop", "news"],
  region_examples: [],
  offer_floor: 100,
  service_floors: { boost: 5, accounts: 1, shop: 100 },
  support_24_7: true,
};
function open(release: Release, response: () => Response) {
  const read = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(() => Promise.resolve(response()));
  const loader = vi.fn(() => release);
  const router = createMemoryRouter(
    [{ path: "/games/example", loader, Component: GamePage }],
    { initialEntries: ["/games/example"] },
  );
  const view = render(<RouterProvider router={router} />);
  return { read, loader, view };
}
function card(name: string) {
  const title = screen.getByRole("heading", { level: 3, name });
  const element = title.closest(".game-service-card");
  if (!(element instanceof HTMLElement)) throw new Error(`No ${name} card`);
  return within(element);
}
afterEach(() => vi.restoreAllMocks());

it("shows a count only on a service card whose shelf reaches ten, and support hours on the heading row", async () => {
  const { view } = open(game(), () => Response.json(figures));
  expect(await screen.findByText("At least 100 items")).toBeInTheDocument();
  expect(card("Shop").getByText("100+ items")).toBeInTheDocument();
  for (const name of ["Boosting", "Accounts", "News"])
    expect(card(name).queryByText(/At least/)).not.toBeInTheDocument();
  // The accessible name is the visible label; the arrow is decorative.
  const support = screen.getByRole("link", { name: "24/7 support" });
  expect(support).toHaveAttribute("href", "/support");
  expect(support).toHaveTextContent("24/7 support");
  expect(support.querySelector("svg[data-directional='true']")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  expect(view.container.textContent).not.toMatch(
    /in one place|at a glance|offers to explore|region|snapshot/i,
  );
});

it("applies the same gate to every counted service and never counts news or a paused card", async () => {
  open(game({ accounts: "paused" }), () =>
    Response.json({
      ...figures,
      service_floors: { boost: 10, accounts: 25, shop: 5 },
      support_24_7: false,
    }),
  );
  expect(await screen.findByText("At least 10 options")).toBeInTheDocument();
  expect(card("Shop").queryByText(/At least/)).not.toBeInTheDocument();
  expect(card("Accounts").queryByText(/At least/)).not.toBeInTheDocument();
  expect(card("News").queryByText(/At least/)).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /24\/7 support/ })).toBeNull();
  // The line stays reserved so the cards do not move.
  expect(
    document.querySelector(".game-services-support"),
  ).toBeEmptyDOMElement();
});

it("shows no count, link or status message when the figures cannot be read", async () => {
  const { read, view } = open(game(), () =>
    Response.json({ services: "invalid fixture" }),
  );
  await waitFor(() => {
    expect(read).toHaveBeenCalled();
  });
  expect(
    await screen.findByRole("heading", { name: "Choose a service" }),
  ).toBeVisible();
  expect(screen.queryByText(/At least/)).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /24\/7 support/ })).toBeNull();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(view.container.textContent).not.toMatch(/snapshot|unavailable/i);
});

it("withholds figures bound to another release and re-reads the game once", async () => {
  const { loader } = open(game(), () =>
    Response.json({ ...figures, release_id: "newer-release" }),
  );
  await waitFor(() => {
    expect(loader).toHaveBeenCalledTimes(2);
  });
  expect(screen.queryByText(/At least/)).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /24\/7 support/ })).toBeNull();
});

it("never asks for figures when no service is active", async () => {
  const { read } = open(
    game({ boost: "paused", accounts: "off", shop: "off", news: "off" }),
    () => Response.json(figures),
  );
  expect(
    await screen.findByRole("heading", { name: "Choose a service" }),
  ).toBeVisible();
  expect(read).not.toHaveBeenCalled();
  expect(screen.queryByText(/At least/)).not.toBeInTheDocument();
});
