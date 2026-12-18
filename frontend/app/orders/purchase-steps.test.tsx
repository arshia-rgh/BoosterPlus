import { render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { BoostRequestSteps, StepList } from "./purchase-steps";

afterEach(() => {
  vi.restoreAllMocks();
});

function steps() {
  render(
    <StepList
      name="Sign-in steps"
      labels={["Email", "Code", "Authenticator"]}
      current="Authenticator"
    />,
  );
  return screen.getByRole("list", { name: "Sign-in steps" });
}

it("is a tab stop only while the row scrolls (card #586)", () => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(208);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(344);
  expect(steps()).toHaveAttribute("tabindex", "0");
});

it("adds no idle tab stop when the row fits", () => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(416);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(416);
  expect(steps()).not.toHaveAttribute("tabindex");
});

const css = readFileSync("app/orders/purchase-steps.css", "utf8");
const phone = css.slice(
  css.indexOf("@media not (min-width: 768px)"),
  css.indexOf("@media (min-width: 768px)"),
);
const wide = css.slice(css.indexOf("@media (min-width: 768px)"));

it("exposes one back control per step on a phone (card #660)", () => {
  render(
    <MemoryRouter>
      <BoostRequestSteps
        current="Review"
        back={{ Goal: { onClick: vi.fn() }, Details: { onClick: vi.fn() } }}
      />
    </MemoryRouter>,
  );
  const list = screen.getByRole("list", { name: "Configure your boost" });
  const compact = document.querySelector<HTMLElement>(
    ".purchase-steps-compact-back",
  );
  if (!compact) throw new Error("no compact back link");
  // The phone's back control is the compact one above the list.
  within(compact).getByRole("button", { name: "Details (go back)" });
  // The list's copy of it is wide-only; phones read the plain step name.
  expect(
    within(list)
      .getByRole("button", { name: "Details (go back)" })
      .closest(".purchase-steps-wide"),
  ).not.toBeNull();
  expect(list.querySelector(".purchase-steps-narrow")).toHaveTextContent(
    /^Details$/,
  );
  // Earlier steps keep their one link at every width.
  expect(
    within(list)
      .getByRole("button", { name: "Goal (go back)" })
      .closest(".purchase-steps-wide"),
  ).toBeNull();
  // Below 768 the wide copy is removed; from 768 the compact link and the
  // plain name are.
  expect(phone).toMatch(/\.purchase-steps-wide\s*\{\s*display: none;/);
  expect(wide).toMatch(
    /\.purchase-steps-compact-back,\s*\.purchase-steps-narrow\s*\{\s*display: none;/,
  );
});
