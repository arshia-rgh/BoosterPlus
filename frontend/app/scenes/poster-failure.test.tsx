import { fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { posterFailed, ScenePoster } from "./poster";

// R-030: a failed poster never shows the broken-image glyph.
afterEach(() => {
  vi.restoreAllMocks();
});

function image(container: HTMLElement) {
  const img = container.querySelector("img");
  if (!img) throw new Error("no poster img");
  return img;
}

it("marks the poster failed when its picture errors", () => {
  const { container } = render(
    <ScenePoster name="hero-mlbb" sizes="100vw" priority />,
  );
  const img = image(container);
  expect(img).not.toHaveAttribute("data-poster-failed");
  fireEvent.error(img);
  expect(img).toHaveAttribute("data-poster-failed", "true");
  expect(container.querySelector("picture")).toHaveAttribute(
    "data-poster-failed",
    "true",
  );
});

it("catches an error that happened before hydration (finished, no pixels)", () => {
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(
    0,
  );
  const { container } = render(<ScenePoster name="hub-mlbb" sizes="100vw" />);
  expect(image(container)).toHaveAttribute("data-poster-failed", "true");
});

it("leaves a loaded poster and a deferred one without sources alone", () => {
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
  const width = vi
    .spyOn(HTMLImageElement.prototype, "naturalWidth", "get")
    .mockReturnValue(1200);
  const loaded = render(<ScenePoster name="hero-mlbb" sizes="100vw" />);
  expect(image(loaded.container)).not.toHaveAttribute("data-poster-failed");
  width.mockReturnValue(0);
  const deferred = render(
    <ScenePoster name="story-boost" sizes="100vw" deferred />,
  );
  const img = image(deferred.container);
  expect(img).not.toHaveAttribute("src");
  expect(img).not.toHaveAttribute("data-poster-failed");
  expect(posterFailed(img)).toBe(false);
});

it("starts fresh for a different poster", () => {
  const { container, rerender } = render(
    <ScenePoster name="story-boost" sizes="100vw" />,
  );
  fireEvent.error(image(container));
  expect(image(container)).toHaveAttribute("data-poster-failed", "true");
  rerender(<ScenePoster name="story-shop" sizes="100vw" />);
  expect(image(container)).not.toHaveAttribute("data-poster-failed");
});
