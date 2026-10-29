import { render, screen } from "@testing-library/react";
import { MemoryRouter, createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import Home, { meta as homeMeta, loader as homeLoader } from "./home";
import Games, { meta as gamesMeta } from "./games";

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
      <MemoryRouter>
        <Home />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("link", { name: /Try the game directory/i }),
    ).toHaveAttribute("href", "/games");
    expect(
      screen.getByRole("heading", { name: /Before you jump in/i }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", {
        name: /^(?:buy|pay|checkout|go to payment|complete payment)\b/i,
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Explore Crypto payment" }),
    ).toHaveAttribute("type", "button");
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
    expect(
      screen.getByRole("heading", { name: "The lineup is being prepared" }),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Published games and their available services will appear here.",
      ),
    ).toBeVisible();
    expect(gamesMeta()[0]).toEqual({ title: "Games — PLAYORA" });
  });
});

vi.mock("react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router")>()),
  useLoaderData: () => ({ games: [], next: "" }),
}));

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
  expect((await homeLoader()).start_rank).toBe("Warrior");
});

it("renders homepage share metadata only with configured public origin", async () => {
  vi.stubEnv("PUBLIC_SITE_ORIGIN", "https://playora.example");
  try {
    expect(homeMeta({ loaderData: await homeLoader() })).toContainEqual({
      property: "og:url",
      content: "https://playora.example/",
    });
  } finally {
    vi.unstubAllEnvs();
  }
});
