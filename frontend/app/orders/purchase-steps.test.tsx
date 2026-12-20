import { act, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { BoostRequestSteps, StepList } from "./purchase-steps";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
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

it("keeps its tab stop while a step link inside has focus (card #684)", async () => {
  const resized: (() => void)[] = [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resized.push(callback);
      }
      observe() {}
      disconnect() {}
    },
  );
  const width = vi
    .spyOn(HTMLElement.prototype, "scrollWidth", "get")
    .mockReturnValue(208);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(208);
  render(
    <MemoryRouter>
      <BoostRequestSteps
        current="Review"
        back={{ Goal: { onClick: vi.fn() } }}
      />
      <button type="button">After</button>
    </MemoryRouter>,
  );
  const list = screen.getByRole("list", { name: "Configure your boost" });
  expect(list).not.toHaveAttribute("tabindex");
  // Focusing the clipped "Goal" link shows its label and starts the row
  // scrolling: the stop must not appear behind the focus.
  within(list).getByRole("button", { name: "Goal (go back)" }).focus();
  width.mockReturnValue(344);
  act(() => {
    for (const callback of resized) callback();
  });
  expect(list).not.toHaveAttribute("tabindex");
  // Once focus has left, the row is measured again.
  act(() => {
    screen.getByRole("button", { name: "After" }).focus();
  });
  await waitFor(() => {
    expect(list).toHaveAttribute("tabindex", "0");
  });
});
