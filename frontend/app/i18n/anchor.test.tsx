import { render, screen } from "@testing-library/react";
import { it, expect } from "vitest";
import { Anchor, MemoryRouter } from "../portal-router";

it("keeps standalone preview anchors usable and preserves explicit language in routed anchors", () => {
  const view = render(
    <Anchor href="/games/demo" target="_blank">
      Preview
    </Anchor>,
  );
  expect(screen.getByRole("link", { name: "Preview" })).toHaveAttribute(
    "href",
    "/games/demo",
  );
  view.rerender(
    <MemoryRouter initialEntries={["/admin?lang=ar"]}>
      <Anchor href="/games/demo" target="_blank">
        Preview
      </Anchor>
    </MemoryRouter>,
  );
  expect(screen.getByRole("link", { name: "Preview" })).toHaveAttribute(
    "href",
    "/games/demo?lang=ar",
  );
  expect(screen.getByRole("link", { name: "Preview" })).toHaveAttribute(
    "target",
    "_blank",
  );
});

it("gives plain storefront anchors the page's language prefix, but never API links", () => {
  render(
    <MemoryRouter basename="/ru" initialEntries={["/ru/games"]}>
      <Anchor href="/games/demo">Game</Anchor>
      <Anchor href="/">Home</Anchor>
      <Anchor href="/api/v1/files/1">File</Anchor>
    </MemoryRouter>,
  );
  expect(screen.getByRole("link", { name: "Game" })).toHaveAttribute(
    "href",
    "/ru/games/demo",
  );
  expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute(
    "href",
    "/ru",
  );
  expect(screen.getByRole("link", { name: "File" })).toHaveAttribute(
    "href",
    "/api/v1/files/1",
  );
});
