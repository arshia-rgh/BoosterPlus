import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ReviewStars } from "./stars";

it("draws only the given stars and says the rating in words (GameReviews board)", () => {
  const { container } = render(<ReviewStars rating={4} />);
  expect(screen.getByText("4 out of 5")).toHaveClass("ui-visually-hidden");
  const uses = [...container.querySelectorAll("use")].map(
    (use) => use.getAttribute("href")?.split("#")[1],
  );
  expect(uses).toEqual(["star-fill", "star-fill", "star-fill", "star-fill"]);
  expect(container.textContent).not.toContain("★");
});
