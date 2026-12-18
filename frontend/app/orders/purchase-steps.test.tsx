import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { StepList } from "./purchase-steps";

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
