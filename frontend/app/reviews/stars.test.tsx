import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ReviewStars } from "./stars";

it("draws Phosphor stars filled up to the rating beside the words (§6.7)", () => {
  const { container } = render(<ReviewStars rating={4} />);
  expect(screen.getByText("4 out of 5")).toBeVisible();
  const uses = [...container.querySelectorAll("use")].map(
    (use) => use.getAttribute("href")?.split("#")[1],
  );
  expect(uses).toEqual([
    "star-fill",
    "star-fill",
    "star-fill",
    "star-fill",
    "star",
  ]);
  expect(container.textContent).not.toContain("★");
  expect(container.querySelector(".review-stars-icons")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
});
