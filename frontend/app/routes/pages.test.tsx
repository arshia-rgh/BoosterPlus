import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import Home, { meta as homeMeta, loader as homeLoader } from "./home";
import Games, { meta as gamesMeta } from "./games";
import { defaultHome } from "../site/content";

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("prelaunch catalog", () => {
  it("provides a real game navigation link without offering unavailable checkout", () => {
    render(
      <RouterProvider
        router={createMemoryRouter(
          [
            {
              id: "home",
              path: "/",
              loader: () => ({ ...defaultHome, defaultContent: true }),
              element: <Home />,
            },
          ],
          {
            hydrationData: {
              loaderData: { home: { ...defaultHome, defaultContent: true } },
            },
          },
        )}
      />,
    );
    // With no game listed, the hero leads to the directory (card #559).
    expect(
      screen.getByRole("link", { name: /See all games/i }),
    ).toHaveAttribute("href", "/games");
    expect(screen.getByRole("heading", { name: "Questions" })).toBeVisible();
    expect(
      screen.queryByRole("button", {
        name: /^(?:buy|pay|checkout|go to payment|complete payment)\b/i,
      }),
    ).not.toBeInTheDocument();
    expect(homeMeta()[0]).toEqual({
      title: "PLAYORA Games | Game Top-Ups, Boosting & Accounts",
    });
  });
  it("shows an unavailable catalog without invented prices", () => {
    render(
      <RouterProvider
        router={createMemoryRouter([{ path: "/games", element: <Games /> }], {
          initialEntries: ["/games"],
        })}
      />,
    );
    expect(screen.getByRole("heading", { name: "No games yet" })).toBeVisible();
    expect(
      screen.getByText(
        "Published games and their available services will appear here.",
      ),
    ).toBeVisible();
    expect(gamesMeta()[0]).toEqual({ title: "Games — PLAYORA" });
  });
});

vi.mock("react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router")>();
  return {
    ...actual,
    // The Games route here has no loader: it gets an empty listing. A route
    // with data (Home) reads its own.
    useLoaderData: () =>
      actual.useLoaderData<unknown>() ?? { games: [], next: "" },
  };
});

it("loads published homepage content through the server boundary", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          kind: "home",
          version: 0,
          release_id: "",
          label: "",
          loaderData: {},
          updated_at: "2026-01-01T00:00:00Z",
        }),
      ),
    ),
  );
  expect(
    (await homeLoader({ request: new Request("https://playoragames.com/") }))
      .start_rank,
  ).toBe("Warrior");
});

it("renders homepage share metadata only with configured public origin", async () => {
  vi.stubEnv("PUBLIC_SITE_ORIGIN", "https://playora.example");
  try {
    expect(
      homeMeta({
        loaderData: await homeLoader({
          request: new Request("https://playoragames.com/"),
        }),
      }),
    ).toContainEqual({
      property: "og:url",
      content: "https://playora.example/",
    });
  } finally {
    vi.unstubAllEnvs();
  }
});
