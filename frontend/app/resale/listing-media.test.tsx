import "../../tests/dialog";
import { useEffect, useState } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FieldValidation } from "../ui/form-validation";
import { useActionValidation } from "../ui/action-validation";
import { imageGrant, videoGrant } from "../media/download";
import type { UploadSnapshot } from "../media/video-upload";
import type { SlotMedia } from "../media/video-model";
import { ListingMediaEditor, type SellerOriginals } from "./listing-media";
import { forgetGrants } from "../submissions/sell-media";
import { listingMediaIssues } from "./validation";
import { productSchema, type Listing, type Product } from "./model";

/* Controllable stand-ins for the real upload jobs (as in media/slot.test). */
type Fake = { emit: (next: Partial<UploadSnapshot>) => void };
const jobs = vi.hoisted(() => ({ list: [] as Fake[] }));
vi.mock("../media/video-upload", async (original) => {
  const actual = await original<typeof import("../media/video-upload")>();
  class FakeJob extends actual.JobStore {
    start = vi.fn(() => {
      this.set({ phase: "uploading" });
    });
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
    FakeJob,
    VideoUpload: FakeJob,
    unfinishedVideo: vi.fn(() => Promise.resolve(null)),
  };
});
vi.mock("../media/picture-upload", async (original) => {
  const actual = await original<typeof import("../media/picture-upload")>();
  const upload = (await import("../media/video-upload")) as unknown as {
    FakeJob: new (file: File) => object;
  };
  return { ...actual, ArtworkPictureUpload: upload.FakeJob };
});
vi.mock("../media/download", async (original) => ({
  ...(await original<typeof import("../media/download")>()),
  imageGrant: vi.fn((id: string) =>
    Promise.resolve(`/api/v1/admin/media/${id}/content?signature=s`),
  ),
  videoGrant: vi.fn((id: string, action: string) =>
    Promise.resolve(
      `/api/v1/admin/media/videos/${id}/content?disposition=${action}`,
    ),
  ),
}));

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const base: Product = productSchema.parse({
  title: "Mythic account",
  description: "Reviewed account description",
  region: "Europe",
  rank: "Mythic",
  attributes: [],
  media_ids: [],
  currency: "USD",
  amount_minor: "1050",
  sale_terms: "Sale terms",
  transfer_requirements: "Transfer terms",
  dispute_terms: "Dispute terms",
  acknowledgement_terms: "Acknowledgement terms",
  dispute_hours: 24,
  delivery_min_hours: 1,
  delivery_max_hours: 24,
});
let latest: Product = base;
function Harness({
  initial,
  seller,
  video,
  owned = false,
}: {
  initial: Product;
  seller?: SellerOriginals;
  video?: Listing["video"];
  owned?: boolean;
}) {
  const [product, setProduct] = useState(initial);
  const validation = useActionValidation();
  useEffect(() => {
    latest = product;
  });
  return (
    <FieldValidation value={validation.validation}>
      <button
        type="button"
        onClick={() => {
          validation.check(listingMediaIssues(product));
        }}
      >
        Check media
      </button>
      <ListingMediaEditor
        listingId="listing"
        product={product}
        update={setProduct}
        seller={seller}
        video={video}
        owned={owned}
        visible
      />
    </FieldValidation>
  );
}
function slot(name: string) {
  return screen.getByRole("article", { name });
}
async function choose(input: HTMLElement, file: File) {
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } });
    await Promise.resolve();
  });
}
const png = () => new File(["png"], "edited.png", { type: "image/png" });

beforeEach(() => {
  jobs.list.length = 0;
  latest = base;
  forgetGrants();
});
afterEach(() => {
  vi.clearAllMocks();
});

it("orders pictures earlier and later, keeps focus and removes without confirmation", async () => {
  render(
    <Harness
      initial={{
        ...base,
        thumbnail_id: uuid(1),
        picture_ids: [uuid(2), uuid(3), uuid(4)],
      }}
    />,
  );
  expect(screen.getByText("Shown on account cards.")).toBeVisible();
  expect(
    screen.getByText("Shown on the account page in this order."),
  ).toBeVisible();
  expect(
    within(slot("Card picture")).getByAltText("Card picture preview"),
  ).toHaveAttribute("src", `/api/v1/admin/artwork/${uuid(1)}/card`);
  expect(
    within(slot("Picture 1")).getByAltText("Picture 1 preview"),
  ).toHaveAttribute("src", `/api/v1/admin/artwork/${uuid(2)}/wide`);
  expect(
    screen.getByRole("button", { name: "Move picture 1 earlier" }),
  ).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Move picture 3 later" }),
  ).toBeDisabled();
  // R1-04: the video card is 16:9.
  expect(slot("Video")).toHaveAttribute("data-aspect", "16:9");
  expect(screen.getByRole("button", { name: "Upload images" })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Move picture 1 later" }));
  expect(latest.picture_ids).toEqual([uuid(3), uuid(2), uuid(4)]);
  await waitFor(() => {
    expect(
      screen.getByRole("button", { name: "Move picture 2 later" }),
    ).toHaveFocus();
  });
  fireEvent.click(screen.getByRole("button", { name: "Remove picture 3" }));
  await waitFor(() => {
    expect(latest.picture_ids).toEqual([uuid(3), uuid(2)]);
  });
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Upload images" })).toHaveFocus();
  });
});

it("binds an uploaded picture by artwork id and takes no more than four", async () => {
  render(
    <Harness
      initial={{
        ...base,
        thumbnail_id: uuid(1),
        picture_ids: [uuid(2), uuid(3), uuid(4)],
      }}
    />,
  );
  // Two files, one free place: the first is taken and the limit is named.
  const chooser = document.querySelector<HTMLInputElement>(
    'input[type="file"][multiple]',
  );
  if (!chooser) throw new Error("Missing the picture chooser");
  await act(async () => {
    fireEvent.change(chooser, { target: { files: [png(), png()] } });
    await Promise.resolve();
  });
  await waitFor(() => {
    expect(jobs.list).toHaveLength(1);
  });
  expect(screen.getByText("Keep up to 4 pictures.")).toBeVisible();
  await act(async () => {
    jobs.list[0]?.emit({
      phase: "ready",
      id: `/api/v1/artwork/${uuid(5)}/wide`,
      percent: 100,
    });
    await Promise.resolve();
  });
  await waitFor(() => {
    expect(latest.picture_ids).toEqual([uuid(2), uuid(3), uuid(4), uuid(5)]);
  });
  expect(screen.getByRole("button", { name: "Upload images" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  expect(listingMediaIssues(latest)).toEqual([]);
});

it("requires a card picture when pictures are set and shows it on its slot", async () => {
  render(<Harness initial={{ ...base, picture_ids: [uuid(2)] }} />);
  fireEvent.click(screen.getByRole("button", { name: "Check media" }));
  expect(
    await within(slot("Card picture")).findByText("Add a card picture."),
  ).toBeVisible();
  expect(screen.getByLabelText("Card picture: Add picture")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await waitFor(() => {
    expect(screen.getByLabelText("Card picture: Add picture")).toHaveFocus();
  });
});

it("keeps earlier pictures with Remove only and replaces them once staff add listing media", async () => {
  render(
    <Harness
      owned
      initial={{
        ...base,
        media_ids: [uuid(7), uuid(8), uuid(9)],
        cover_media_id: uuid(8),
      }}
    />,
  );
  const earlier = screen.getByRole("region", { name: "Earlier pictures (3)" });
  const items = within(earlier).getAllByRole("listitem");
  expect(items[0]).toHaveTextContent("Earlier picture 1 · Card picture");
  expect(
    within(earlier).getByAltText("Earlier gallery item 1"),
  ).toHaveAttribute("src", `/api/v1/admin/artwork/${uuid(8)}/thumb`);
  // No ordering or "use as" controls for the earlier gallery.
  expect(within(earlier).queryByRole("button", { name: /Move/ })).toBeNull();
  fireEvent.click(
    within(earlier).getByRole("button", { name: "Remove earlier picture 1" }),
  );
  expect(latest.media_ids).toEqual([uuid(7), uuid(9)]);
  expect(latest.cover_media_id).toBe(uuid(7));
  await choose(screen.getByLabelText("Card picture: Add picture"), png());
  // The preview is read before the upload job starts.
  await waitFor(() => {
    expect(jobs.list).toHaveLength(1);
  });
  await act(async () => {
    jobs.list[0]?.emit({
      phase: "ready",
      id: `/api/v1/artwork/${uuid(1)}/wide`,
      percent: 100,
    });
    await Promise.resolve();
  });
  await waitFor(() => {
    expect(latest.thumbnail_id).toBe(uuid(1));
  });
  expect(latest.media_ids).toEqual([]);
  expect(latest.cover_media_id).toBe("");
  expect(
    screen.queryByRole("region", { name: /Earlier pictures/ }),
  ).not.toBeInTheDocument();
});

it("shows seller originals for viewing and download only, with missing slots", async () => {
  const media: SlotMedia[] = [
    {
      slot: "profile",
      kind: "image",
      id: "profile-1",
      current: true,
      state: "ready",
      size: 1258291,
      content_type: "image/jpeg",
      bound_at: "",
    },
    {
      slot: "video",
      kind: "video",
      id: "video-1",
      current: true,
      state: "ready",
      size: 0,
      content_type: "video/mp4",
      bound_at: "",
      duration_ms: 161000,
    },
    {
      slot: "profile",
      kind: "image",
      id: "profile-0",
      current: false,
      state: "ready",
      size: 0,
      content_type: "image/png",
      bound_at: "",
    },
  ];
  render(<Harness initial={base} seller={{ media }} />);
  // R1-06: the count is the seller's current files only (replaced excluded).
  const panel = screen
    .getByText("Seller originals (2)")
    .closest<HTMLElement>(".disclosure");
  if (!panel) throw new Error("Missing seller originals disclosure");
  expect(panel).not.toHaveAttribute("data-open");
  fireEvent.click(within(panel).getByText("Seller originals (2)"));
  expect(within(panel).getAllByText("Not provided")).toHaveLength(2);
  // R1-08: the facts sit inside each card; read-only originals have no Ready chip.
  expect(
    within(
      within(panel).getByRole("article", { name: "Profile screenshot" }),
    ).getByText("JPEG · 1.2 MB"),
  ).toBeVisible();
  expect(within(panel).getByText("MP4 · 2:41")).toBeVisible();
  expect(within(panel).queryByText("Ready ✓")).toBeNull();
  expect(
    within(panel).getByRole("button", { name: "Download Profile screenshot" }),
  ).toBeVisible();
  // Replaced files: one closed, subordinate disclosure with compact rows.
  const replaced = within(panel)
    .getByText("Replaced files (1)")
    .closest<HTMLElement>(".disclosure");
  if (!replaced) throw new Error("Missing replaced files");
  expect(replaced).not.toHaveAttribute("data-open");
  expect(within(replaced).getByText("Replaced")).toHaveClass("media-slot-tag");
  // No shortcut that turns a seller original into listing media.
  expect(within(panel).queryByText(/use/i)).toBeNull();
  await waitFor(() => {
    expect(
      within(panel)
        .getByRole("button", { name: "View Profile screenshot" })
        .querySelector("img"),
    ).toHaveAttribute(
      "src",
      "/api/v1/admin/media/profile-1/content?signature=s",
    );
  });
  // Re-renders never repeat a preview grant for the same file.
  expect(
    vi.mocked(imageGrant).mock.calls.filter(([value]) => value === "profile-1"),
  ).toHaveLength(1);
  fireEvent.click(
    within(
      within(panel).getByRole("article", {
        name: "Skins video",
      }),
    ).getByRole("button", { name: "View Skins video" }),
  );
  const viewer = await screen.findByRole("dialog", {
    name: "Seller originals",
  });
  // Each View names its slot, like the submission panel.
  expect(
    within(panel).getByRole("button", {
      name: "View Profile screenshot (replaced)",
      hidden: true,
    }),
  ).toBeInTheDocument();
  expect(within(viewer).getByText("2 / 3")).toBeInTheDocument();
  expect(imageGrant).toHaveBeenCalledWith("profile-0", true);
  expect(videoGrant).toHaveBeenCalledWith("video-1", "preview", "admin");
});

it("warns when the listing video is not H.264", () => {
  const id = uuid(9);
  const view = render(
    <Harness
      initial={{ ...base, thumbnail_id: uuid(1), video_id: id }}
      video={{
        id,
        state: "ready",
        duration_ms: 161000,
        width: 1920,
        height: 1080,
        video_codec: "hvc1",
        size: 40_000_000,
      }}
    />,
  );
  // R1-10: the shorter warning sits inside the Video card, under its title.
  expect(
    within(slot("Video")).getByText(
      "This video isn’t H.264, so some browsers can’t play it. Upload an H.264 MP4.",
    ),
  ).toHaveClass("media-slot-warning");
  view.unmount();
  render(
    <Harness
      initial={{ ...base, thumbnail_id: uuid(1), video_id: id }}
      video={{
        id,
        state: "ready",
        duration_ms: 161000,
        width: 1920,
        height: 1080,
        video_codec: "avc1",
        size: 40_000_000,
      }}
    />,
  );
  expect(screen.queryByText(/This video isn’t H\.264/)).not.toBeInTheDocument();
  expect(
    screen.getByText(/Plays on the account page\. MP4 or MOV, up to 256 MB/),
  ).toBeVisible();
});
