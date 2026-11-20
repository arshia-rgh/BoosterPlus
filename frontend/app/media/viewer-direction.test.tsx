import "../../tests/dialog";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { MediaViewer, useMediaViewer, type ViewerItem } from "./viewer";

const pictures: ViewerItem[] = ["First", "Second", "Third"].map((alt) => ({
  kind: "image",
  src: `/${alt}.webp`,
  alt,
}));
function Gallery() {
  const viewer = useMediaViewer();
  return (
    <>
      <button
        onClick={(event) => {
          viewer.open(0, { opener: event.currentTarget });
        }}
      >
        Open gallery
      </button>
      <MediaViewer {...viewer.props} items={pictures} label="Gallery" />
    </>
  );
}
beforeEach(() => {
  document.documentElement.setAttribute("dir", "rtl");
});
afterEach(() => {
  document.documentElement.removeAttribute("dir");
});

it("uses left for the next gallery item in RTL without reversing the images", () => {
  render(<Gallery />);
  fireEvent.click(screen.getByRole("button", { name: "Open gallery" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.keyDown(dialog, { key: "ArrowLeft" });
  expect(screen.getByRole("status")).toHaveTextContent("Picture 2 of 3");
  fireEvent.keyDown(dialog, { key: "ArrowRight" });
  expect(screen.getByRole("status")).toHaveTextContent("Picture 1 of 3");
  fireEvent.keyDown(dialog, { key: "End" });
  expect(screen.getByRole("status")).toHaveTextContent("Picture 3 of 3");
});

it("a rightward touch swipe advances RTL media only at fit", () => {
  render(<Gallery />);
  fireEvent.click(screen.getByRole("button", { name: "Open gallery" }));
  const image = screen
    .getByRole("dialog")
    .querySelector(".media-viewer-item img");
  if (!image) throw new Error("Missing gallery image");
  fireEvent.pointerDown(image, {
    pointerId: 2,
    pointerType: "touch",
    clientX: 100,
    clientY: 200,
  });
  fireEvent.pointerMove(image, {
    pointerId: 2,
    pointerType: "touch",
    clientX: 260,
    clientY: 205,
  });
  fireEvent.pointerUp(image, {
    pointerId: 2,
    pointerType: "touch",
    clientX: 260,
    clientY: 205,
  });
  expect(screen.getByRole("status")).toHaveTextContent("Picture 2 of 3");
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "+" });
  fireEvent.pointerDown(image, {
    pointerId: 3,
    pointerType: "touch",
    clientX: 100,
    clientY: 200,
  });
  fireEvent.pointerMove(image, {
    pointerId: 3,
    pointerType: "touch",
    clientX: 260,
    clientY: 205,
  });
  fireEvent.pointerUp(image, {
    pointerId: 3,
    pointerType: "touch",
    clientX: 260,
    clientY: 205,
  });
  expect(screen.getByRole("status")).toHaveTextContent("Picture 2 of 3");
});
