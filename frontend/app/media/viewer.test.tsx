import "../../tests/dialog";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MediaViewer, useMediaViewer, type ViewerItem } from "./viewer";

const pictures: ViewerItem[] = [
  {
    kind: "image",
    src: "/api/v1/artwork/a/wide",
    alt: "Mythic account — picture 1",
  },
  {
    kind: "image",
    src: "/api/v1/artwork/b/wide",
    alt: "Mythic account — picture 2",
  },
  {
    kind: "image",
    src: "/api/v1/artwork/c/wide",
    alt: "Mythic account — picture 3",
  },
];
const withVideo: ViewerItem[] = [
  ...pictures.slice(0, 2),
  {
    kind: "video",
    src: "/api/v1/videos/11111111-1111-4111-8111-111111111111",
    alt: "Mythic account — video",
    durationMs: 161000,
  },
];

function Gallery({
  items,
  start = 0,
  autoplay = false,
}: {
  items: ViewerItem[];
  start?: number;
  autoplay?: boolean;
}) {
  const viewer = useMediaViewer();
  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          viewer.open(start, { autoplay, opener: event.currentTarget });
        }}
      >
        View full screen
      </button>
      <MediaViewer {...viewer.props} items={items} label="Account media" />
    </>
  );
}
function dialog() {
  return screen.getByRole("dialog", { hidden: true });
}
function picture() {
  return dialog().querySelector<HTMLImageElement>(".media-viewer-item img");
}

let play: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  play = vi
    .spyOn(HTMLMediaElement.prototype, "play")
    .mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {
    /* JSDOM has no media playback. */
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

it("opens as a modal at the chosen item, locks scrolling and focuses the stage", () => {
  render(<Gallery items={pictures} start={1} />);
  fireEvent.click(screen.getByRole("button", { name: "View full screen" }));
  expect(dialog()).toHaveAttribute("open");
  expect(dialog()).toHaveAccessibleName("Account media");
  expect(document.documentElement.style.overflow).toBe("hidden");
  expect(screen.getByText("2 / 3")).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Picture 2 of 3");
  expect(document.activeElement).toHaveAttribute(
    "aria-label",
    "Picture 2 of 3",
  );
  expect(picture()).toHaveAttribute("alt", "Mythic account — picture 2");
  expect(screen.getByRole("button", { name: "Picture 2" })).toHaveAttribute(
    "aria-current",
    "true",
  );
});

it("navigates with the keyboard and buttons without wrapping", () => {
  render(<Gallery items={pictures} />);
  fireEvent.click(screen.getByRole("button", { name: "View full screen" }));
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  fireEvent.keyDown(dialog(), { key: "ArrowRight" });
  expect(screen.getByRole("status")).toHaveTextContent("Picture 2 of 3");
  fireEvent.keyDown(dialog(), { key: "End" });
  expect(screen.getByRole("status")).toHaveTextContent("Picture 3 of 3");
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  fireEvent.keyDown(dialog(), { key: "ArrowRight" });
  expect(screen.getByText("3 / 3")).toBeInTheDocument();
  fireEvent.keyDown(dialog(), { key: "Home" });
  expect(screen.getByText("1 / 3")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(screen.getByText("2 / 3")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Picture 3" }));
  expect(screen.getByText("3 / 3")).toBeInTheDocument();
  fireEvent.keyDown(dialog(), { key: "ArrowLeft" });
  expect(screen.getByText("2 / 3")).toBeInTheDocument();
});

it("zooms by steps between fit and 4× and resets on navigation", () => {
  render(<Gallery items={pictures} />);
  fireEvent.click(screen.getByRole("button", { name: "View full screen" }));
  const zoomOut = screen.getByRole("button", { name: "Zoom out" });
  const fit = screen.getByRole("button", { name: "Fit to screen" });
  const zoomIn = screen.getByRole("button", { name: "Zoom in" });
  expect(zoomOut).toBeDisabled();
  expect(fit).toBeDisabled();
  fireEvent.keyDown(dialog(), { key: "+" });
  expect(picture()?.style.transform).toContain("scale(1.5)");
  fireEvent.keyDown(dialog(), { key: "=" });
  expect(picture()?.style.transform).toContain("scale(2)");
  fireEvent.keyDown(dialog(), { key: "-" });
  expect(picture()?.style.transform).toContain("scale(1.5)");
  fireEvent.keyDown(dialog(), { key: "0" });
  expect(picture()?.style.transform).toContain("scale(1)");
  for (let step = 0; step < 8; step++) fireEvent.click(zoomIn);
  expect(picture()?.style.transform).toContain("scale(4)");
  expect(zoomIn).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(picture()?.style.transform).toContain("scale(1)");
});

it("toggles 2× on a desktop click and zooms with Ctrl + wheel only", () => {
  render(<Gallery items={pictures} />);
  fireEvent.click(screen.getByRole("button", { name: "View full screen" }));
  const image = picture();
  if (!image) throw new Error("picture missing");
  fireEvent.pointerDown(image, { pointerId: 1, pointerType: "mouse" });
  fireEvent.pointerUp(image, { pointerId: 1, pointerType: "mouse" });
  fireEvent.click(image);
  expect(picture()?.style.transform).toContain("scale(2)");
  fireEvent.click(image);
  expect(picture()?.style.transform).toContain("scale(1)");
  const stage = image.closest(".media-viewer-stage");
  if (!stage) throw new Error("stage missing");
  fireEvent.wheel(stage, { deltaY: -100 });
  expect(picture()?.style.transform).toContain("scale(1)");
  fireEvent.wheel(stage, { deltaY: -100, ctrlKey: true });
  expect(picture()?.style.transform).not.toContain("scale(1)");
});

// Pointer capture retargets the click to the stage; a press on the picture
// still zooms, while a press on the backdrop still closes.
it("zooms when a captured click started on the picture and closes from the backdrop", () => {
  render(<Gallery items={pictures} />);
  fireEvent.click(screen.getByRole("button", { name: "View full screen" }));
  const image = picture();
  const stage = image?.closest(".media-viewer-stage");
  if (!image || !stage) throw new Error("viewer missing");
  fireEvent.pointerDown(image, { pointerId: 1, pointerType: "mouse" });
  fireEvent.pointerUp(stage, { pointerId: 1, pointerType: "mouse" });
  fireEvent.click(stage);
  expect(dialog()).toHaveAttribute("open");
  expect(picture()?.style.transform).toContain("scale(2)");
  fireEvent.pointerDown(stage, { pointerId: 2, pointerType: "mouse" });
  fireEvent.pointerUp(stage, { pointerId: 2, pointerType: "mouse" });
  fireEvent.click(stage);
  expect(dialog()).not.toHaveAttribute("open");
});

it("navigates by swipe only at fit on touch screens", () => {
  render(<Gallery items={pictures} />);
  fireEvent.click(screen.getByRole("button", { name: "View full screen" }));
  const image = picture();
  if (!image) throw new Error("picture missing");
  fireEvent.pointerDown(image, {
    pointerId: 2,
    pointerType: "touch",
    clientX: 300,
    clientY: 200,
  });
  fireEvent.pointerMove(image, {
    pointerId: 2,
    pointerType: "touch",
    clientX: 150,
    clientY: 205,
  });
  fireEvent.pointerUp(image, {
    pointerId: 2,
    pointerType: "touch",
    clientX: 150,
    clientY: 205,
  });
  expect(screen.getByText("2 / 3")).toBeInTheDocument();
});

it("plays a video only when opened from it and ignores arrows inside the player", () => {
  render(<Gallery items={withVideo} start={2} autoplay />);
  fireEvent.click(screen.getByRole("button", { name: "View full screen" }));
  const video = screen.getByLabelText("Mythic account — video");
  expect(video.tagName).toBe("VIDEO");
  expect(video).toHaveAttribute("controls");
  expect(video).toHaveAttribute("preload", "metadata");
  expect(video).toHaveAttribute("playsinline");
  // Focus moving to the native player is covered by the browser journeys
  // (JSDOM does not treat media elements as focusable).
  expect(play).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("status")).toHaveTextContent("Video, 3 of 3");
  expect(screen.queryByRole("button", { name: "Zoom in" })).toBeNull();
  fireEvent.keyDown(video, { key: "ArrowLeft" });
  expect(screen.getByText("3 / 3")).toBeInTheDocument();
  fireEvent.keyDown(dialog(), { key: "ArrowLeft" });
  expect(screen.getByText("2 / 3")).toBeInTheDocument();
  fireEvent.keyDown(dialog(), { key: "ArrowRight" });
  // Arriving at the video by navigation never autoplays.
  expect(play).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "Video" })).toHaveAttribute(
    "aria-current",
    "true",
  );
});

it("renews an expired private video and offers a retry after repeated failures", async () => {
  const renew = vi
    .fn<() => Promise<string>>()
    .mockResolvedValueOnce("/api/v1/admin/media/videos/v/content?renewed=1")
    .mockRejectedValueOnce(new Error("offline"))
    .mockRejectedValueOnce(new Error("still offline"));
  render(
    <Gallery
      items={[
        {
          kind: "video",
          src: "/api/v1/admin/media/videos/v/content?first=1",
          alt: "Seller video",
          renew,
        },
      ]}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "View full screen" }));
  fireEvent.error(screen.getByLabelText("Seller video"));
  await vi.waitFor(() => {
    expect(screen.getByLabelText("Seller video")).toHaveAttribute(
      "src",
      "/api/v1/admin/media/videos/v/content?renewed=1",
    );
  });
  fireEvent.error(screen.getByLabelText("Seller video"));
  expect(await screen.findByText("Video can’t play here.")).toBeInTheDocument();
  // The focused player was replaced: focus moves to Try again, not the page.
  await vi.waitFor(() => {
    expect(screen.getByRole("button", { name: "Try again" })).toHaveFocus();
  });
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(dialog().querySelector(".media-viewer-stage")).toHaveFocus();
  await vi.waitFor(() => {
    expect(screen.getByRole("button", { name: "Try again" })).toHaveFocus();
  });
  expect(renew).toHaveBeenCalledTimes(3);
});

it("shows a plain failure when a picture cannot load", () => {
  render(<Gallery items={pictures} />);
  fireEvent.click(screen.getByRole("button", { name: "View full screen" }));
  const image = picture();
  if (!image) throw new Error("picture missing");
  fireEvent.error(image);
  expect(screen.getByText("Picture unavailable")).toBeInTheDocument();
});

it("closes from the button and returns focus to the opener", async () => {
  render(<Gallery items={pictures} />);
  const opener = screen.getByRole("button", { name: "View full screen" });
  fireEvent.click(opener);
  fireEvent.click(screen.getByRole("button", { name: "Close viewer" }));
  await act(async () => {
    await Promise.resolve();
  });
  expect(dialog()).not.toHaveAttribute("open");
  expect(document.documentElement.style.overflow).toBe("");
  expect(document.activeElement).toBe(opener);
});

it("closes on a backdrop click but not on the picture", async () => {
  render(<Gallery items={pictures} />);
  fireEvent.click(screen.getByRole("button", { name: "View full screen" }));
  const image = picture();
  const item = image?.parentElement;
  if (!image || !item) throw new Error("picture missing");
  fireEvent.click(image);
  expect(dialog()).toHaveAttribute("open");
  fireEvent.click(item);
  await act(async () => {
    await Promise.resolve();
  });
  expect(dialog()).not.toHaveAttribute("open");
});

it("replaces a failed strip thumbnail with the neutral picture glyph", () => {
  render(<Gallery items={pictures} />);
  fireEvent.click(screen.getByRole("button", { name: "View full screen" }));
  const thumb = screen.getByRole("button", { name: "Picture 2", hidden: true });
  const image = thumb.querySelector("img");
  if (!image) throw new Error("thumbnail missing");
  fireEvent.error(image);
  // The button keeps its name; the broken image is gone.
  expect(thumb.querySelector("img")).toBeNull();
  expect(thumb.querySelector(".media-viewer-thumb-failed svg")).not.toBeNull();
  expect(screen.getByRole("button", { name: "Picture 2", hidden: true })).toBe(
    thumb,
  );
  // Other thumbnails are unaffected.
  expect(
    screen
      .getByRole("button", { name: "Picture 1", hidden: true })
      .querySelector("img"),
  ).not.toBeNull();
});

it("keeps the Close label in its own element so narrow screens show only ×", () => {
  render(<Gallery items={pictures} />);
  fireEvent.click(screen.getByRole("button", { name: "View full screen" }));
  const close = screen.getByRole("button", {
    name: "Close viewer",
    hidden: true,
  });
  expect(close.querySelector(".media-viewer-close-text")).toHaveTextContent(
    "Close",
  );
  expect(close.querySelector('[aria-hidden="true"]')).toHaveTextContent("×");
});

it("hides the counter and navigation for a single picture and shows its caption", () => {
  render(
    <Gallery
      items={[
        {
          kind: "image",
          src: "/api/v1/artwork/a/wide",
          alt: "Only picture",
          caption: "Exact credit",
        },
      ]}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "View full screen" }));
  expect(screen.getByText("Exact credit")).toBeInTheDocument();
  expect(dialog().querySelector(".media-viewer-counter")).toBeNull();
  expect(dialog().querySelector(".media-viewer-bottom")).toBeNull();
  expect(picture()).toHaveAttribute("alt", "Only picture");
});
