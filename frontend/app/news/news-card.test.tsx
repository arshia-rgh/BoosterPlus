import { fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it } from "vitest";
import { NewsCard } from "./news-card";
import { emptyDefinition } from "./model";

function show(asset: string, approved = false) {
  const card = (
    <NewsCard
      article={{
        id: "a1",
        game_slug: "mobile-legends",
        revision_id: "r1",
        definition: {
          ...emptyDefinition,
          title: "Season patch notes",
          slug: "season-patch-notes",
          kind: "patch",
          summary: "What changed this season.",
          asset,
          asset_alt: "Patch artwork",
        },
        published_at: "2026-11-01T10:00:00Z",
        updated_at: "2026-11-01T10:00:00Z",
        redirect: false,
      }}
      href="/news/a"
    />
  );
  return render(
    <RouterProvider
      router={createMemoryRouter(
        [
          {
            id: "routes/game-shell",
            path: "/",
            loader: () => null,
            element: card,
          },
        ],
        {
          hydrationData: {
            loaderData: {
              "routes/game-shell": {
                slug: "mobile-legends",
                art_approved: approved,
              },
            },
          },
        },
      )}
    />,
  );
}

it("shows the picture, type and date, title and summary, with one link (canvas News)", () => {
  const { container } = show("/catalog-assets/test.webp");
  expect(screen.getByRole("img", { name: "Patch artwork" })).toBeVisible();
  expect(container).toHaveTextContent(/Patch notes · .*Nov/);
  expect(container).toHaveTextContent("What changed this season.");
  expect(screen.getAllByRole("link")).toHaveLength(1);
  expect(
    screen.getByRole("heading", { level: 3, name: "Season patch notes" }),
  ).toBeVisible();
});

it("shows the game's art, or the PLAYORA mark, for a missing, shared or failed picture (R-073)", () => {
  const mark = (view: HTMLElement) =>
    view.querySelector('img.news-card-mark[alt=""]');
  for (const asset of ["", "/catalog-assets/game-mlbb-640.jpg"]) {
    const view = show(asset);
    expect(mark(view.container)).not.toBeNull();
    view.unmount();
  }
  const own = show("", true);
  expect(mark(own.container)).toBeNull();
  expect(own.container.querySelector("picture > img")).toHaveAttribute(
    "src",
    expect.stringContaining("mlbb-banner"),
  );
  own.unmount();
  const { container } = show("/catalog-assets/test.webp");
  fireEvent.error(screen.getByRole("img", { name: "Patch artwork" }));
  expect(mark(container)).not.toBeNull();
  expect(container).not.toHaveTextContent(/Artwork unavailable/i);
});
