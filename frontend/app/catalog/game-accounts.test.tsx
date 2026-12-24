import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { get } from "../identity/api";
import { GameAccounts } from "./game-accounts";
import { emptyConfiguration, releaseSchema } from "./model";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
beforeEach(() => {
  vi.mocked(get).mockReset();
});

it("shows no list for a paused game, only the alert and the request", async () => {
  const release = releaseSchema.parse({
    id: "00000000-0000-4000-8000-000000000145",
    game_id: "00000000-0000-4000-8000-000000000146",
    slug: "mobile-legends",
    version: 1,
    created_at: "2026-10-18T00:00:00Z",
    configuration: emptyConfiguration("Mobile Legends"),
    paused: true,
  });
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/accounts",
        element: <GameAccounts />,
        loader: () => release,
        HydrateFallback: () => null,
      },
    ],
    { initialEntries: [`/games/${release.slug}/accounts`] },
  );
  render(<RouterProvider router={router} />);
  expect(
    await screen.findByRole("button", { name: "Save account alert" }),
  ).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Request an account" }),
  ).toHaveAttribute("href", `/support?account_request=${release.slug}`);
  expect(screen.queryByRole("search")).not.toBeInTheDocument();
  expect(get).not.toHaveBeenCalled();
});
