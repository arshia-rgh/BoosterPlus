import { useState } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get } from "../identity/api";
import type { UploadSnapshot } from "../media/video-upload";
import { BlocksEditor } from "./blocks";
import { ArticleContent } from "./content";
import { emptyBlock, emptyDefinition, type Block } from "./model";
import { WAIT_FOR_VIDEO, videoBlockIssue } from "./video-block";
import {
  FieldValidation,
  useFormValidation,
  type FieldIssue,
} from "../ui/form-validation";

type Fake = {
  emit: (next: Partial<UploadSnapshot>) => void;
  cancel: ReturnType<typeof vi.fn>;
};
const jobs = vi.hoisted(() => ({ list: [] as Fake[] }));
vi.mock("../media/video-upload", async (original) => {
  const actual = await original<typeof import("../media/video-upload")>();
  class FakeVideo extends actual.JobStore {
    start = vi.fn(() => {
      this.set({ phase: "uploading" });
    });
    pause = vi.fn();
    resume = vi.fn();
    retry = vi.fn();
    cancel = vi.fn(() => Promise.resolve());
    dispose = vi.fn();
    constructor(file: File) {
      super(file.size);
      jobs.list.push(this);
    }
    emit(next: Partial<UploadSnapshot>) {
      this.set(next);
    }
  }
  return {
    ...actual,
    VideoUpload: FakeVideo,
    checkVideoFile: vi.fn(() => Promise.resolve({ contentType: "video/mp4" })),
    probeVideoDuration: vi.fn(() => Promise.resolve(161000)),
    unfinishedVideo: vi.fn(() => Promise.resolve(null)),
  };
});
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(() =>
    Promise.resolve({
      url: "/api/v1/admin/media/videos/x/content?expires=1",
    }),
  ),
}));

const id = "11111111-1111-4111-8111-111111111111";
const urls = (["createObjectURL", "revokeObjectURL"] as const).map(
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
  vi.mocked(get).mockResolvedValue({
    id,
    purpose: "news",
    state: "ready",
    progress: 100,
    reject_code: "",
    size: 1000,
    content_type: "video/quicktime",
    container: "mov",
    duration_ms: 161000,
    width: 1920,
    height: 1080,
    video_codec: "hvc1",
    expires_at: "",
  });
});
afterEach(() => {
  for (const [name, descriptor] of urls) {
    if (descriptor) Object.defineProperty(URL, name, descriptor);
    else Reflect.deleteProperty(URL, name);
  }
  vi.clearAllMocks();
});

let latest: Block[] = [];
function Editor({ initial }: { initial: Block[] }) {
  const [value, setValue] = useState(initial);
  return (
    <BlocksEditor
      scope="article"
      value={value}
      change={(next) => {
        latest = next;
        setValue(next);
      }}
    />
  );
}

it("adds a video block with description, attribution and optional caption", () => {
  render(<Editor initial={[{ ...emptyBlock("paragraph"), text: "Intro" }]} />);
  fireEvent.change(screen.getByLabelText("New block type"), {
    target: { value: "video" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add video block" }));
  expect(latest.at(1)?.kind).toBe("video");
  expect(screen.getByText("Block 2 · Video")).toBeInTheDocument();
  expect(screen.getByLabelText("Video: Add video")).toHaveAttribute(
    "type",
    "file",
  );
  expect(
    screen.getByText("MP4 or MOV, up to 256 MB and 10 min."),
  ).toBeVisible();
  fireEvent.change(screen.getByLabelText("Video description"), {
    target: { value: "A ranked match highlight" },
  });
  fireEvent.change(screen.getByLabelText("Video attribution / rights"), {
    target: { value: "Recorded by PLAYORA staff" },
  });
  fireEvent.change(screen.getByLabelText("Caption (optional)"), {
    target: { value: "Season finale" },
  });
  expect(latest.at(1)).toMatchObject({
    alt: "A ranked match highlight",
    source: "Recorded by PLAYORA staff",
    text: "Season finale",
    url: "",
  });
  // No generic "Text" field for video blocks.
  expect(screen.getAllByLabelText("Text")).toHaveLength(1);
});

it("explains uploading and checking issues, stores the public stream path and warns about codecs", async () => {
  render(<Editor initial={[emptyBlock("video")]} />);
  await act(async () => {
    fireEvent.change(screen.getByLabelText("Video: Add video"), {
      target: {
        files: [new File(["mp4"], "clip.mp4", { type: "video/mp4" })],
      },
    });
    await Promise.resolve();
  });
  await waitFor(() => {
    expect(jobs.list).toHaveLength(1);
  });
  expect(await screen.findByText(WAIT_FOR_VIDEO)).toBeVisible();
  act(() => {
    jobs.list[0]?.emit({ phase: "checking", percent: 100 });
  });
  expect(screen.getByText("Video is still being checked.")).toBeVisible();
  await act(async () => {
    jobs.list[0]?.emit({ phase: "ready", id, percent: 100 });
    await Promise.resolve();
  });
  await waitFor(() => {
    expect(latest.at(0)?.url).toBe(`/api/v1/videos/${id}`);
  });
  expect(get).toHaveBeenCalledWith(
    `/admin/media/videos/${id}/status`,
    expect.anything(),
  );
  // R1-10: the shorter codec note sits inside the video card.
  const warning = await screen.findByText(
    "This video isn’t H.264, so some browsers can’t play it. Upload an H.264 MP4.",
  );
  expect(warning).toHaveClass("media-slot-warning");
  expect(warning.closest(".media-slot")).not.toBeNull();
  expect(screen.getByLabelText("Replace Video")).toHaveAccessibleDescription(
    /This video isn’t H\.264/,
  );
  expect(screen.queryByText(/Video is still/)).not.toBeInTheDocument();
  expect(screen.queryByText(WAIT_FOR_VIDEO)).not.toBeInTheDocument();
});

it("keeps uploading after a refused save and asks to wait instead of repeating the save error", async () => {
  const refused: FieldIssue[] = [
    { path: "blocks.0.url", message: "Upload a video for this block." },
  ];
  function Refusing() {
    const [issues, setIssues] = useState<readonly FieldIssue[]>([]);
    const validation = useFormValidation(issues, () => undefined);
    return (
      <FieldValidation value={validation}>
        <Editor initial={[emptyBlock("video")]} />
        <button
          type="button"
          onClick={() => {
            setIssues(refused);
          }}
        >
          Save article draft
        </button>
      </FieldValidation>
    );
  }
  render(<Refusing />);
  await act(async () => {
    fireEvent.change(screen.getByLabelText("Video: Add video"), {
      target: {
        files: [new File(["mp4"], "clip.mp4", { type: "video/mp4" })],
      },
    });
    await Promise.resolve();
  });
  await waitFor(() => {
    expect(jobs.list).toHaveLength(1);
  });
  const job = jobs.list[0];
  if (!job) throw new Error("no upload");
  act(() => {
    job.emit({ phase: "uploading", percent: 42, sent: 42, total: 100 });
  });
  fireEvent.click(screen.getByRole("button", { name: "Save article draft" }));
  expect(screen.getAllByText(WAIT_FOR_VIDEO)).toHaveLength(1);
  expect(
    screen.queryByText("Upload a video for this block."),
  ).not.toBeInTheDocument();
  // The refused save does not touch the running upload.
  expect(job.cancel).not.toHaveBeenCalled();
  act(() => {
    job.emit({ percent: 79, sent: 79 });
  });
  expect(screen.getByText("Uploading 79%")).toBeInTheDocument();
  // Once the bytes are sent, a remaining save error shows on the slot again.
  act(() => {
    job.emit({ phase: "stopped", percent: 79 });
  });
  act(() => {
    job.emit({ phase: "rejected", message: "Too long." });
  });
  expect(
    screen.getByText("Upload a video for this block."),
  ).toBeInTheDocument();
});

it("maps upload and saved states to publish-blocking block issues", () => {
  expect(videoBlockIssue("uploading", undefined)).toBe(
    "Wait for the video to finish, then save.",
  );
  expect(videoBlockIssue("paused", undefined)).toBe(
    "Wait for the video to finish, then save.",
  );
  expect(videoBlockIssue("delayed", "ready")).toBe(
    "Video is still being checked.",
  );
  expect(videoBlockIssue("rejected", undefined)).toBe(
    "Video wasn’t accepted. Replace it.",
  );
  expect(videoBlockIssue("ready", "processing")).toBe(
    "Video is still being checked.",
  );
  expect(videoBlockIssue("ready", "rejected")).toBe(
    "Video wasn’t accepted. Replace it.",
  );
  expect(videoBlockIssue("ready", "ready")).toBe("");
  expect(videoBlockIssue("empty", undefined)).toBe("");
});

it("renders an article video with its description, caption and attribution, and a plain failure", () => {
  const { container } = render(
    <ArticleContent
      value={{
        ...emptyDefinition,
        title: "Video article",
        blocks: [
          {
            ...emptyBlock("video"),
            url: `/api/v1/videos/${id}`,
            alt: "A ranked match highlight",
            source: "Recorded by PLAYORA staff",
            text: "Season finale",
          },
          {
            ...emptyBlock("video"),
            url: "https://example.com/video.mp4",
            alt: "Unsafe",
            source: "Elsewhere",
          },
        ],
      }}
    />,
  );
  const videos = container.querySelectorAll("video");
  expect(videos).toHaveLength(1);
  const video = videos.item(0);
  expect(video).toHaveAttribute("src", `/api/v1/videos/${id}`);
  expect(video).toHaveAttribute("controls");
  expect(video).toHaveAttribute("preload", "metadata");
  expect(video).not.toHaveAttribute("autoplay");
  expect(video).not.toHaveAttribute("loop");
  expect(video).toHaveAccessibleName("A ranked match highlight");
  expect(
    screen.getByText("Season finale · Recorded by PLAYORA staff"),
  ).toBeVisible();
  expect(screen.getByText("Video unavailable.")).toBeVisible();
  fireEvent.error(video);
  expect(screen.getAllByText("Video unavailable.")).toHaveLength(2);
});
