import { useState } from "react";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MediaSlot, useMediaActivity, type MediaSlotProps } from "./slot";
import { probeVideoDuration, type UploadSnapshot } from "./video-upload";

/* Controllable stand-ins for the real upload jobs. */
type Fake = {
  kind: "picture" | "video";
  file: File;
  emit: (next: Partial<UploadSnapshot>) => void;
  start: ReturnType<typeof vi.fn>;
  pause: ReturnType<typeof vi.fn>;
  resume: ReturnType<typeof vi.fn>;
  retry: ReturnType<typeof vi.fn>;
  retryCheck: ReturnType<typeof vi.fn>;
  cancel: ReturnType<typeof vi.fn>;
  dispose: ReturnType<typeof vi.fn>;
};
const jobs = vi.hoisted(() => ({ list: [] as Fake[] }));

vi.mock("./video-upload", async (original) => {
  const actual = await original<typeof import("./video-upload")>();
  class FakeJob extends actual.JobStore {
    start = vi.fn(() => {
      this.set({ phase: "uploading" });
    });
    pause = vi.fn();
    resume = vi.fn();
    retry = vi.fn();
    retryCheck = vi.fn();
    cancel = vi.fn(() => Promise.resolve());
    dispose = vi.fn();
    constructor(
      readonly kind: "picture" | "video",
      readonly file: File,
    ) {
      super(file.size);
      jobs.list.push(this);
    }
    emit(next: Partial<UploadSnapshot>) {
      this.set(next);
    }
  }
  class FakeVideo extends FakeJob {
    constructor(file: File) {
      super("video", file);
    }
  }
  return {
    ...actual,
    FakeJob,
    VideoUpload: FakeVideo,
    checkVideoFile: vi.fn(() => Promise.resolve({ contentType: "video/mp4" })),
    probeVideoDuration: vi.fn(() => Promise.resolve(161000)),
    unfinishedVideo: vi.fn(() => Promise.resolve(null)),
    discardVideo: vi.fn(() => Promise.resolve()),
  };
});
vi.mock("./picture-upload", async (original) => {
  const actual = await original<typeof import("./picture-upload")>();
  const upload = (await import("./video-upload")) as unknown as {
    FakeJob: new (kind: "picture" | "video", file: File) => object;
  };
  class FakePicture extends upload.FakeJob {
    constructor(file: File) {
      super("picture", file);
    }
  }
  return {
    ...actual,
    SellerPictureUpload: FakePicture,
    ArtworkPictureUpload: FakePicture,
  };
});

function latest() {
  const job = jobs.list.at(-1);
  if (!job) throw new Error("no upload started");
  return job;
}
function png(name = "profile.png") {
  return new File(["png"], name, { type: "image/png" });
}
function mp4() {
  return new File(["mp4"], "skins.mp4", { type: "video/mp4" });
}
function setup(props: Partial<MediaSlotProps> = {}) {
  const bind = vi.fn<MediaSlotProps["bind"]>(() => Promise.resolve());
  const announce = vi.fn<(message: string) => void>();
  const onActivity = vi.fn<NonNullable<MediaSlotProps["onActivity"]>>();
  const view = render(
    <MediaSlot
      title="Profile"
      tag="Required"
      help="Your in-game profile page."
      adapter={{ kind: "seller-picture", conversationId: "conversation" }}
      value={null}
      bind={bind}
      announce={announce}
      onActivity={onActivity}
      {...props}
    />,
  );
  return { bind, announce, onActivity, ...view };
}
async function choose(input: HTMLElement, file: File) {
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } });
    await Promise.resolve();
  });
}

it("keeps a running upload and its private file intact when the language changes", async () => {
  const en = await loadResources("en", ["media"]);
  const ar = await loadResources("ar", ["media"]);
  const props: MediaSlotProps = {
    title: "Authored video שלום",
    adapter: {
      kind: "video",
      purpose: "seller",
      submissionId: "private-reference",
    },
    value: null,
    bind: vi.fn(async () => {}),
  };
  const view = render(
    <I18nProvider locale="en" resources={en}>
      <MediaSlot {...props} />
    </I18nProvider>,
  );
  const input =
    view.container.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error("Missing file input");
  const file = new File(["mp4"], "private-name-שלום.mp4", {
    type: "video/mp4",
  });
  await choose(input, file);
  const job = latest();
  expect(job.start).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "Pause" })).toBeVisible();
  view.rerender(
    <I18nProvider locale="ar" resources={ar}>
      <MediaSlot {...props} />
    </I18nProvider>,
  );
  expect(jobs.list).toHaveLength(1);
  expect(job.file).toBe(file);
  expect(job.dispose).not.toHaveBeenCalled();
  expect(job.start).toHaveBeenCalledTimes(1);
  expect(
    screen.queryByRole("button", { name: "Pause" }),
  ).not.toBeInTheDocument();
  expect(screen.getByText("Authored video שלום")).toBeVisible();
  expect(props.bind).not.toHaveBeenCalled();
});

// Local previews only need stable object URL identifiers in JSDOM.
const objectURLs = (["createObjectURL", "revokeObjectURL"] as const).map(
  (name) => [name, Object.getOwnPropertyDescriptor(URL, name)] as const,
);
beforeEach(() => {
  jobs.list.length = 0;
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: vi.fn(() => "blob:local-video"),
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
});
afterEach(() => {
  for (const [name, descriptor] of objectURLs) {
    if (descriptor) Object.defineProperty(URL, name, descriptor);
    else Reflect.deleteProperty(URL, name);
  }
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

it("shows the empty card as a labelled chooser with its required tag and help", () => {
  setup();
  const input = screen.getByLabelText("Profile: Add picture");
  expect(input).toHaveAttribute("type", "file");
  expect(input).toHaveAttribute("accept", "image/jpeg,image/png,image/webp");
  expect(screen.getByText("Add picture")).toBeInTheDocument();
  expect(screen.getByText("Required")).toBeInTheDocument();
  expect(input).toHaveAccessibleDescription(/Your in-game profile page\./);
  expect(screen.queryByRole("button", { name: "Upload image" })).toBeNull();
});

it("rejects unsupported pictures before any upload starts", async () => {
  const { container, announce } = setup();
  await choose(
    screen.getByLabelText("Profile: Add picture"),
    new File(["<svg/>"], "x.svg", { type: "image/svg+xml" }),
  );
  expect(
    screen.getAllByText("Choose a JPEG, PNG or WebP picture.").length,
  ).toBeGreaterThan(0);
  expect(container.querySelector(".media-slot")).toHaveAttribute(
    "data-phase",
    "invalid",
  );
  expect(jobs.list).toHaveLength(0);
  expect(announce).toHaveBeenCalledWith("Choose a JPEG, PNG or WebP picture.");
  const large = png();
  Object.defineProperty(large, "size", { value: 5 * 1024 * 1024 });
  await choose(screen.getByLabelText("Profile: Add picture"), large);
  expect(
    screen.getAllByText("Picture is larger than 4 MB.").length,
  ).toBeGreaterThan(0);
});

it("uploads on selection, announces progress at 25 % steps and binds when ready", async () => {
  const { bind, announce, onActivity } = setup();
  await choose(screen.getByLabelText("Profile: Add picture"), png());
  await vi.waitFor(() => {
    expect(jobs.list).toHaveLength(1);
  });
  const job = latest();
  expect(job.start).toHaveBeenCalled();
  expect(await screen.findByText("Uploading 0%")).toBeInTheDocument();
  expect(onActivity).toHaveBeenLastCalledWith("sending", "uploading");
  act(() => {
    job.emit({ percent: 30, sent: 1 });
  });
  expect(screen.getByText("Uploading 30%")).toBeInTheDocument();
  act(() => {
    job.emit({ percent: 42 });
  });
  expect(
    screen.getByRole("progressbar", { name: "Profile upload progress" }),
  ).toHaveAttribute("value", "42");
  const progress = announce.mock.calls
    .map(([message]) => message)
    .filter((message) => message.includes("% uploaded"));
  expect(progress).toEqual(["Profile 25% uploaded"]);
  act(() => {
    job.emit({ phase: "checking", percent: 100 });
  });
  expect(screen.getByText("Checking file")).toBeInTheDocument();
  expect(onActivity).toHaveBeenLastCalledWith("checking", "checking");
  await act(async () => {
    job.emit({ phase: "ready", id: "media-1", percent: 100 });
    await Promise.resolve();
  });
  expect(bind).toHaveBeenCalledWith("media-1");
  expect(await screen.findByText("Ready ✓")).toBeInTheDocument();
  expect(announce).toHaveBeenCalledWith("Profile ready");
  expect(screen.getByLabelText("Replace Profile")).toBeEnabled();
  expect(screen.getByText("Replace")).toBeInTheDocument();
  expect(onActivity).toHaveBeenLastCalledWith("idle", "ready");
});

it("keeps the old picture while replacing and restores it on cancel", async () => {
  setup({
    value: { id: "old", kind: "image", src: "data:image/png;base64,b2xk" },
  });
  expect(screen.getByAltText("Profile preview")).toHaveAttribute(
    "src",
    "data:image/png;base64,b2xk",
  );
  await choose(screen.getByLabelText("Replace Profile"), png("new.png"));
  await vi.waitFor(() => {
    expect(jobs.list).toHaveLength(1);
  });
  expect(await screen.findByText("Replacing… 0%")).toBeInTheDocument();
  expect(screen.getByAltText("Profile preview")).toHaveAttribute(
    "src",
    "data:image/png;base64,b2xk",
  );
  fireEvent.click(screen.getByRole("button", { name: "Cancel replacement" }));
  await vi.waitFor(() => {
    expect(latest().cancel).toHaveBeenCalled();
  });
  expect(await screen.findByText("Ready ✓")).toBeInTheDocument();
});

it("removes a ready file without confirmation and keeps it when removal is uncertain", async () => {
  const bind = vi.fn<MediaSlotProps["bind"]>(() =>
    Promise.reject(new Error("offline")),
  );
  const { announce, rerender } = setup({
    bind,
    value: { id: "old", kind: "image", src: "data:image/png;base64,b2xk" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  expect(await screen.findByText("Removal not confirmed.")).toBeInTheDocument();
  expect(bind).toHaveBeenCalledWith("");
  bind.mockResolvedValue(undefined);
  fireEvent.click(screen.getByRole("button", { name: "Retry removal" }));
  expect(await screen.findByText("Add picture")).toBeInTheDocument();
  expect(announce).toHaveBeenCalledWith("Profile removed");
  rerender(
    <MediaSlot
      title="Profile"
      adapter={{ kind: "seller-picture", conversationId: "conversation" }}
      value={null}
      bind={bind}
    />,
  );
  expect(screen.getByText("Add picture")).toBeInTheDocument();
});

it("renders every video state with its actions", async () => {
  setup({
    title: "Video of Elite and higher skins",
    tag: undefined,
    help: "MP4 or MOV, up to 256 MB and 10 min.",
    adapter: { kind: "video", purpose: "seller", submissionId: "s1" },
  });
  const input = screen.getByLabelText(
    "Video of Elite and higher skins: Add video",
  );
  expect(input).toHaveAttribute(
    "accept",
    "video/mp4,video/quicktime,.mp4,.mov",
  );
  await choose(input, mp4());
  await vi.waitFor(() => {
    expect(jobs.list).toHaveLength(1);
  });
  const job = latest();
  act(() => {
    job.emit({
      phase: "uploading",
      percent: 42,
      sent: 76 * 1024 * 1024,
      total: 182 * 1024 * 1024,
    });
  });
  expect(screen.getByText("Uploading 42%")).toBeInTheDocument();
  expect(screen.getByText("76 of 182 MB")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  expect(job.pause).toHaveBeenCalled();
  act(() => {
    job.emit({ phase: "paused" });
  });
  expect(screen.getByText("Paused · 42%")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Resume" }));
  expect(job.resume).toHaveBeenCalled();
  act(() => {
    job.emit({ phase: "waiting" });
  });
  expect(screen.getByText("Waiting for connection · 42%")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
  act(() => {
    job.emit({ phase: "delayed", percent: 100 });
  });
  expect(
    screen.getByText("Check delayed. We’ll keep trying."),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry check" }));
  expect(job.retryCheck).toHaveBeenCalled();
  act(() => {
    job.emit({ phase: "stopped", percent: 42 });
  });
  expect(screen.getByText("Upload stopped at 42%.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(job.retry).toHaveBeenCalled();
  act(() => {
    job.emit({ phase: "rejected", message: "Too long." });
  });
  expect(screen.getByText("Not accepted.")).toBeInTheDocument();
  expect(screen.getByText("Too long.")).toBeInTheDocument();
  expect(screen.getByText("Choose another")).toBeInTheDocument();
  expect(
    screen.getByLabelText(
      "Choose another file for Video of Elite and higher skins",
    ),
  ).toBeEnabled();
});

it("shows the ready video with its duration and plays the local file inline", async () => {
  const play = vi
    .spyOn(HTMLMediaElement.prototype, "play")
    .mockResolvedValue(undefined);
  setup({
    title: "Video",
    adapter: { kind: "video", purpose: "listing", resumeScope: "listing-1" },
  });
  await choose(screen.getByLabelText("Video: Add video"), mp4());
  await vi.waitFor(() => {
    expect(jobs.list).toHaveLength(1);
  });
  await act(async () => {
    latest().emit({ phase: "ready", id: "video-1", percent: 100 });
    await Promise.resolve();
  });
  expect(await screen.findByText("2:41")).toBeInTheDocument();
  expect(screen.getByLabelText("Video — video")).toHaveAttribute(
    "src",
    "blob:local-video",
  );
  fireEvent.click(screen.getByRole("button", { name: "Play Video" }));
  await vi.waitFor(() => {
    expect(play).toHaveBeenCalled();
  });
  expect(screen.getByLabelText("Video — video")).toHaveAttribute("controls");
});

it("refuses videos longer than ten minutes when the browser can read the duration", async () => {
  vi.mocked(probeVideoDuration).mockResolvedValueOnce(11 * 60 * 1000);
  setup({
    title: "Video",
    adapter: { kind: "video", purpose: "news", resumeScope: "article" },
  });
  await choose(screen.getByLabelText("Video: Add video"), mp4());
  expect(
    (await screen.findAllByText("Video is longer than 10 min.")).length,
  ).toBeGreaterThan(0);
  expect(jobs.list).toHaveLength(0);
});

it("aggregates sending and checking activity for close guards", () => {
  let latestActivity: ReturnType<typeof useMediaActivity> | undefined;
  function Harness() {
    const activity = useMediaActivity();
    latestActivity = activity;
    return (
      <>
        <button
          type="button"
          onClick={() => {
            activity.report("video")("sending");
          }}
        >
          send
        </button>
        <button
          type="button"
          onClick={() => {
            activity.report("video")("checking");
            activity.report("profile")("idle");
          }}
        >
          check
        </button>
      </>
    );
  }
  render(<Harness />);
  expect(latestActivity?.busy).toBe(false);
  fireEvent.click(screen.getByText("send"));
  expect(latestActivity?.sending).toBe(true);
  fireEvent.click(screen.getByText("check"));
  expect(latestActivity?.sending).toBe(false);
  expect(latestActivity?.checking).toBe(true);
  expect(latestActivity?.busy).toBe(true);
});

it("shows a client error once, under the title, never in the status line", async () => {
  const { container } = setup();
  await choose(
    screen.getByLabelText("Profile: Add picture"),
    new File(["<svg/>"], "x.svg", { type: "image/svg+xml" }),
  );
  expect(
    screen.getAllByText("Choose a JPEG, PNG or WebP picture."),
  ).toHaveLength(1);
  expect(container.querySelector(".media-slot-error")).toHaveTextContent(
    "Choose a JPEG, PNG or WebP picture.",
  );
  expect(container.querySelector(".media-slot-status")).toBeEmptyDOMElement();
  expect(
    screen.getByLabelText("Profile: Add picture"),
  ).toHaveAccessibleDescription(/Choose a JPEG, PNG or WebP picture\./);
});

it("separates percent and amount once and shows the glyph and file name until a frame decodes", async () => {
  const { container } = setup({
    title: "Video",
    tag: undefined,
    adapter: { kind: "video", purpose: "seller", submissionId: "s1" },
  });
  await choose(screen.getByLabelText("Video: Add video"), mp4());
  await vi.waitFor(() => {
    expect(jobs.list).toHaveLength(1);
  });
  act(() => {
    latest().emit({
      phase: "uploading",
      percent: 42,
      sent: 5.3 * 1024 * 1024,
      total: 12.5 * 1024 * 1024,
    });
  });
  expect(container.querySelector(".media-slot-status")).toHaveTextContent(
    "Uploading 42% · 5.3 of 12.5 MB",
  );
  // No decodable frame yet: the hidden player keeps loading behind the glyph.
  const player = screen.getByLabelText("Video — video");
  expect(player).not.toHaveAttribute("data-frame");
  expect(container.querySelector(".media-slot-filename")).toHaveTextContent(
    "skins.mp4",
  );
  fireEvent.loadedData(player);
  expect(player).toHaveAttribute("data-frame", "true");
  expect(container.querySelector(".media-slot-placeholder")).toBeNull();
  act(() => {
    latest().emit({ phase: "paused" });
  });
  expect(container.querySelector(".media-slot-status")).toHaveTextContent(
    "Paused · 42% · 5.3 of 12.5 MB",
  );
});

it("shows a rejected video with the warning glyph and file name", async () => {
  const { container } = setup({
    title: "Video",
    tag: undefined,
    adapter: { kind: "video", purpose: "seller", submissionId: "s1" },
  });
  await choose(screen.getByLabelText("Video: Add video"), mp4());
  await vi.waitFor(() => {
    expect(jobs.list).toHaveLength(1);
  });
  act(() => {
    latest().emit({ phase: "rejected", message: "Too long." });
  });
  const placeholder = container.querySelector(".media-slot-placeholder");
  expect(placeholder).not.toBeNull();
  expect(placeholder?.querySelector("svg path")).toHaveAttribute(
    "d",
    "M14 3.5 26 24H2Z",
  );
  expect(placeholder).toHaveTextContent("skins.mp4");
});

it("places a staff warning under the title and links it to the chooser", () => {
  const { container } = setup({
    title: "Video",
    tag: undefined,
    aspect: "16:9",
    adapter: { kind: "video", purpose: "listing", resumeScope: "listing-1" },
    warning:
      "This video isn’t H.264, so some browsers can’t play it. Upload an H.264 MP4.",
  });
  const card = container.querySelector(".media-slot");
  expect(card).toHaveAttribute("data-aspect", "16:9");
  const warning = screen.getByText(
    "This video isn’t H.264, so some browsers can’t play it. Upload an H.264 MP4.",
  );
  expect(warning).toHaveClass("media-slot-warning");
  expect(card?.querySelector(".media-slot-head")?.nextElementSibling).toBe(
    warning,
  );
  expect(screen.getByLabelText("Video: Add video")).toHaveAccessibleDescription(
    /This video isn’t H\.264/,
  );
});

it("reports the ready preview for review thumbnails and dims an uncertain removal", async () => {
  const onPreview = vi.fn<(src: string | undefined) => void>();
  const bind = vi.fn<MediaSlotProps["bind"]>(() =>
    Promise.reject(new Error("offline")),
  );
  const { container } = setup({
    bind,
    onPreview,
    value: { id: "old", kind: "image", src: "data:image/png;base64,b2xk" },
  });
  expect(onPreview).toHaveBeenLastCalledWith("data:image/png;base64,b2xk");
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  expect(await screen.findByText("Removal not confirmed.")).toBeInTheDocument();
  expect(container.querySelector(".media-slot")).toHaveAttribute(
    "data-phase",
    "removal_uncertain",
  );
  expect(onPreview).toHaveBeenLastCalledWith(undefined);
});

it("puts extra actions on their own row and hides Ready chips when read-only", () => {
  const { container, rerender } = setup({
    value: { id: "old", kind: "image", src: "data:image/png;base64,b2xk" },
    actions: (
      <button type="button" className="media-slot-action">
        Move up
      </button>
    ),
  });
  const rows = container.querySelectorAll(".media-slot-actions");
  expect(rows).toHaveLength(2);
  expect(rows.item(1)).toHaveClass("media-slot-actions-extra");
  expect(rows.item(1)).toHaveTextContent("Move up");
  expect(screen.getByText("Ready ✓")).toBeInTheDocument();
  rerender(
    <MediaSlot
      title="Profile"
      adapter={{ kind: "seller-picture", conversationId: "conversation" }}
      value={{ id: "old", kind: "image", src: "data:image/png;base64,b2xk" }}
      bind={() => undefined}
      readOnly
    />,
  );
  expect(screen.queryByText("Ready ✓")).toBeNull();
});

it("shows conversion without a frozen size and announces it at 25 % steps (MEDIA211)", async () => {
  const { announce } = setup({
    title: "Video",
    adapter: { kind: "video", purpose: "news", resumeScope: "article" },
  });
  await choose(screen.getByLabelText("Video: Add video"), mp4());
  await vi.waitFor(() => {
    expect(jobs.list).toHaveLength(1);
  });
  const job = latest();
  act(() => {
    job.emit({
      phase: "preparing",
      optimizing: true,
      percent: 18,
      total: 182_000_000,
    });
  });
  expect(screen.getByText("Optimizing for streaming… 18%")).toBeInTheDocument();
  expect(screen.queryByText(/ of 182 MB/)).not.toBeInTheDocument();
  act(() => {
    job.emit({ percent: 55 });
  });
  act(() => {
    job.emit({
      optimizing: false,
      phase: "uploading",
      percent: 0,
      total: 2_000_000,
    });
  });
  expect(screen.getByText("Uploading 0%")).toBeInTheDocument();
  const messages = announce.mock.calls.map(([message]) => message);
  expect(messages).toContain("Video: optimizing video for streaming");
  expect(messages.filter((message) => message.includes("% optimized"))).toEqual(
    ["Video 50% optimized"],
  );
});

it.each(["clear", "revert", "rejected"])(
  "honors an authoritative parent %s after a local upload is acknowledged",
  async (change) => {
    const previous = {
      id: "previous",
      kind: "image" as const,
      src: "data:image/png;base64,b2xk",
    };
    let update!: (value: MediaSlotProps["value"]) => void;
    function Host() {
      const [value, setValue] = useState<MediaSlotProps["value"]>(
        change === "revert" ? previous : null,
      );
      update = setValue;
      return (
        <MediaSlot
          title="Profile"
          adapter={{ kind: "seller-picture", conversationId: "conversation" }}
          authoritativeValue
          value={value}
          bind={(id) => {
            setValue(id ? { id, kind: "image", state: "ready" } : null);
          }}
        />
      );
    }
    const view = render(<Host />);
    await choose(
      screen.getByLabelText(
        change === "revert" ? "Replace Profile" : "Profile: Add picture",
      ),
      png(),
    );
    // The job starts once the file is read, outside act; React renders the
    // uploading phase after that, so wait for the phase itself (card #687).
    await vi.waitFor(() => {
      expect(jobs.list).toHaveLength(1);
      expect(view.container.querySelector(".media-slot")).toHaveAttribute(
        "data-phase",
        "uploading",
      );
    });
    expect(
      screen.getByRole("progressbar", { name: "Profile upload progress" }),
    ).toBeInTheDocument();
    if (change === "revert")
      expect(screen.getByAltText("Profile preview")).toHaveAttribute(
        "src",
        previous.src,
      );
    await act(async () => {
      latest().emit({ phase: "ready", id: "new-media", percent: 100 });
      await Promise.resolve();
    });
    expect(await screen.findByText("Ready ✓")).toBeInTheDocument();
    act(() => {
      update(
        change === "clear"
          ? null
          : change === "revert"
            ? previous
            : { id: "new-media", kind: "image", state: "rejected" },
      );
    });
    if (change === "clear") {
      expect(screen.getByLabelText("Profile: Add picture")).toBeEnabled();
      expect(screen.queryByText("Ready ✓")).toBeNull();
      expect(view.container.querySelector(".media-slot")).toHaveAttribute(
        "data-phase",
        "empty",
      );
    } else if (change === "revert") {
      expect(screen.getByAltText("Profile preview")).toHaveAttribute(
        "src",
        previous.src,
      );
    } else {
      expect(view.container.querySelector(".media-slot")).toHaveAttribute(
        "data-phase",
        "rejected",
      );
      expect(
        screen.getByLabelText("Choose another file for Profile"),
      ).toBeEnabled();
      expect(screen.queryByText("Ready ✓")).toBeNull();
    }
  },
);
