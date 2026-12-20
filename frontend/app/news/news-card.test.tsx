import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import { NewsCard, readMinutes } from "./news-card";
import { emptyDefinition } from "./model";

function article(asset: string, words = 0) {
  return {
    id: "a1",
    game_slug: "mobile-legends",
    revision_id: "r1",
    definition: {
      ...emptyDefinition,
      title: "Season patch notes",
      slug: "season-patch-notes",
      kind: "patch" as const,
      summary: Array.from({ length: words }, () => "word").join(" "),
      asset,
      asset_alt: "Patch artwork",
    },
    published_at: "2026-11-01T10:00:00Z",
    updated_at: "2026-11-01T10:00:00Z",
    redirect: false,
  };
}
function show(asset: string, words = 0) {
  return render(
    <MemoryRouter>
      <NewsCard article={article(asset, words)} href="/news/a" />
    </MemoryRouter>,
  );
}

it("is a text-led card without the article's own image: plate, title, date and read time (R-073)", () => {
  for (const asset of ["", "/catalog-assets/game-mlbb-640.jpg"]) {
    const view = show(asset, 900);
    const card = view.container.querySelector(".news-card");
    expect(card).toHaveAttribute("data-text-led");
    expect(card?.querySelector("img")).toBeNull();
    // P-2 and AE3: the plate shows the category, so the headline is
    // printed once, in the title under the plate.
    expect(card?.querySelector(".tile-plate")).toHaveTextContent("Patch notes");
    const title = card?.querySelector(".immersive-title")?.textContent ?? "";
    expect(card?.querySelector(".tile-plate")).not.toHaveTextContent(title);
    expect(card).toHaveTextContent("5 min read");
    expect(card).not.toHaveTextContent(/Artwork unavailable/i);
    // Card #642: the date's and read time's figures are sans and tabular,
    // never Geist Mono.
    expect(card?.querySelector(".mono")).toBeNull();
    const figures = [...(card?.querySelectorAll(".tabular") ?? [])].map(
      (el) => el.textContent,
    );
    expect(figures).toContain("5");
    expect(figures.every((text) => /^\d+$/.test(text))).toBe(true);
    view.unmount();
  }
});

it("shows the article's own image, and turns text-led if it fails to load", () => {
  const view = show("/catalog-assets/test.webp");
  const image = screen.getByRole("img", { name: "Patch artwork" });
  expect(view.container.querySelector(".news-card")).not.toHaveAttribute(
    "data-text-led",
  );
  fireEvent.error(image);
  expect(view.container.querySelector(".news-card")).toHaveAttribute(
    "data-text-led",
  );
  expect(view.container).not.toHaveTextContent(/Artwork unavailable/i);
});

it("reads at about 200 words a minute, at least one", () => {
  expect(readMinutes(article("", 0))).toBe(1);
  expect(readMinutes(article("", 1000))).toBe(5);
});
