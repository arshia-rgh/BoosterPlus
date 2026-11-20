import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { Icon } from "./icon";

it("mirrors only icons explicitly used for reading-direction navigation", () => {
  const { container, rerender } = render(<Icon name="arrow-left" />);
  expect(container.querySelector("svg")).not.toHaveAttribute(
    "data-directional",
  );
  rerender(
    <Icon
      name="arrow-left"
      directional
      label="Back to orders"
      className="back-icon"
    />,
  );
  expect(container.querySelector("svg")).toHaveAttribute(
    "data-directional",
    "true",
  );
  expect(container.querySelector("svg")).toHaveAttribute(
    "aria-label",
    "Back to orders",
  );
  expect(container.querySelector("svg")).toHaveClass("icon", "back-icon");
  rerender(<Icon name="arrow-square-out" label="Open external site" />);
  expect(container.querySelector("svg")).not.toHaveAttribute(
    "data-directional",
  );
});
