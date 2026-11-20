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
