import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import Surface from "./surface";

it("renders content on a plain surface with no ambient glow or entrance motion", () => {
  const animate = vi.fn();
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value: animate,
  });
  const view = render(
    <Surface kind="browse">
      <h1>Always visible</h1>
    </Surface>,
  );
  expect(view.container.firstChild).toHaveClass(
    "experience",
    "browse-experience",
  );
  expect(view.container.querySelector(".experience-glow")).toBeNull();
  expect(animate).not.toHaveBeenCalled();
  expect(screen.getByRole("heading")).toBeVisible();
  Reflect.deleteProperty(Element.prototype, "animate");
});
