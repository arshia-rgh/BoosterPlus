import "../../tests/dialog";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AccountGallery, { galleryPictures } from "./gallery";

const video = {
  url: "/api/v1/videos/11111111-1111-4111-8111-111111111111",
  duration_ms: 161000,
};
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
function viewer() {
  return screen.getByRole("dialog", { hidden: true, name: "Account media" });
}

it("switches reviewed screenshots and clamps selection when a release changes", () => {
  const view = render(
    <AccountGallery images={["/first", "/second"]} title="Reviewed account" />,
  );
  fireEvent.click(screen.getByRole("button", { name: "View screenshot 2" }));
  expect(
    screen.getByRole("img", { name: "Reviewed account — reviewed view 2" }),
  ).toHaveAttribute("src", "/second");
  view.rerender(
    <AccountGallery images={["/revised"]} title="Reviewed account" />,
  );
  expect(
    screen.getByRole("img", { name: "Reviewed account — reviewed view 1" }),
  ).toHaveAttribute("src", "/revised");
  expect(screen.getByText("Reviewed screenshot 1 of 1")).toBeVisible();
});
it("handles absent and failed public images", () => {
  const view = render(<AccountGallery images={[]} title="Account" />);
  expect(screen.getByText("No screenshots provided")).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "View full screen" }),
  ).not.toBeInTheDocument();
  // Round 7 (R-070): a screenshot that fails leaves the gallery; with none
  // left the listing's fallback (the typographic card) takes its place,
  // with no "Reviewed screenshot" label, thumbnail or viewer.
  view.rerender(
    <AccountGallery
      images={["/failed"]}
      title="Account"
      fallback={<p>Typographic card</p>}
    />,
  );
  fireEvent.error(
    screen.getByRole("img", { name: "Account — reviewed view 1" }),
  );
  expect(screen.getByText("Typographic card")).toBeVisible();
  expect(screen.queryByText(/Reviewed screenshot/)).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "View full screen" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("Image unavailable")).not.toBeInTheDocument();
});

it("moves to the next screenshot when one fails and renumbers the rest", () => {
  render(
    <AccountGallery
      images={["/failed", "/b"]}
      title="Account"
      fallback={<p>Typographic card</p>}
    />,
  );
  fireEvent.error(
    screen.getByRole("img", { name: "Account — reviewed view 1" }),
  );
  expect(
    screen.getByRole("img", { name: "Account — reviewed view 1" }),
  ).toHaveAttribute("src", "/b");
  expect(screen.getByText("Reviewed screenshot 1 of 1")).toBeVisible();
  expect(screen.queryByText("Typographic card")).not.toBeInTheDocument();
});

it("treats the card thumbnail as card-only unless it is the only picture", () => {
  expect(galleryPictures(["/thumb", "/a", "/b"], true)).toEqual(["/a", "/b"]);
  expect(galleryPictures(["/thumb"], true)).toEqual(["/thumb"]);
  // Earlier listings without the flag keep every image, cover first.
  expect(galleryPictures(["/cover", "/a"])).toEqual(["/cover", "/a"]);
  render(
    <AccountGallery
      images={["/thumb", "/a", "/b"]}
      title="Mythic account"
      thumbnail
    />,
  );
  expect(
    screen.getAllByRole("button", { name: /^View screenshot/ }),
  ).toHaveLength(2);
  expect(
    screen.getByRole("img", { name: "Mythic account — reviewed view 1" }),
  ).toHaveAttribute("src", "/a");
  expect(screen.getByText("Reviewed screenshot 1 of 2")).toBeVisible();
});

it("adds the video as the last item and opens the viewer playing it from the play button", () => {
  render(
    <AccountGallery
      images={["/thumb", "/a"]}
      title="Mythic account"
      thumbnail
      video={video}
    />,
  );
  const choose = screen.getByRole("group", { name: "Choose screenshot" });
  const items = within(choose).getAllByRole("button");
  expect(items.map((item) => item.getAttribute("aria-label"))).toEqual([
    "View screenshot 1",
    "Video",
  ]);
  fireEvent.click(within(choose).getByRole("button", { name: "Video" }));
  expect(screen.getByText("Video · 2:41")).toBeVisible();
  expect(screen.getByText("2:41")).toBeVisible();
  expect(play).not.toHaveBeenCalled();
  const start = screen.getByRole("button", { name: "Play video" });
  fireEvent.click(start);
  expect(viewer()).toHaveAttribute("open");
  const player = viewer().querySelector("video");
  expect(player).toHaveAttribute("src", video.url);
  expect(player).toHaveAccessibleName("Mythic account — video");
  expect(within(viewer()).getByText("2 / 2")).toBeInTheDocument();
});

it("opens the viewer at the current picture from the figure and from View full screen", () => {
  render(
    <AccountGallery
      images={["/thumb", "/a", "/b"]}
      title="Mythic account"
      thumbnail
      video={{ ...video, duration_ms: 0 }}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "View screenshot 2" }));
  const figure = screen.getByRole("button", {
    name: "Open picture 2 in viewer",
  });
  fireEvent.click(figure);
  // A closed dialog has no accessible name, so keep the open element.
  const dialog = viewer();
  expect(dialog).toHaveAttribute("open");
  expect(within(dialog).getByText("2 / 3")).toBeInTheDocument();
  expect(dialog.querySelector(".media-viewer-item img")).toHaveAttribute(
    "src",
    "/b",
  );
  fireEvent.click(within(dialog).getByRole("button", { name: "Close viewer" }));
  expect(dialog).not.toHaveAttribute("open");
  // Video without known duration (list responses) still has a plain caption.
  fireEvent.click(screen.getByRole("button", { name: "Video" }));
  expect(screen.getByText("Video", { selector: "figcaption" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "View full screen" }));
  expect(within(viewer()).getByText("3 / 3")).toBeInTheDocument();
  expect(play).not.toHaveBeenCalled();
});

it("drops screenshots whose thumbnails failed before hydration (round 7)", () => {
  // No error event reaches React for an image that failed before it
  // hydrated: the browser reports it complete with no natural width.
  const complete = Object.getOwnPropertyDescriptor(
    HTMLImageElement.prototype,
    "complete",
  );
  Object.defineProperty(HTMLImageElement.prototype, "complete", {
    configurable: true,
    get: () => true,
  });
  try {
    render(
      <AccountGallery
        images={["/broken-a", "/broken-b"]}
        title="Mythic account"
        fallback={<p>Typographic card</p>}
      />,
    );
    expect(screen.getByText("Typographic card")).toBeVisible();
    expect(
      screen.queryByRole("button", { name: /^View screenshot/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Reviewed screenshot/)).not.toBeInTheDocument();
  } finally {
    if (complete)
      Object.defineProperty(HTMLImageElement.prototype, "complete", complete);
    else delete (HTMLImageElement.prototype as { complete?: boolean }).complete;
  }
});
