import "../../tests/dialog";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get, post } from "../identity/api";
import { imageGrant, videoGrant } from "../media/download";
import { emptyConfiguration } from "../catalog/model";
import type { SlotMedia } from "../media/video-model";
import type { Submission } from "./model";
import {
  AdminSellerMedia,
  SellerMediaSummary,
  forgetGrants,
  mediaMeta,
} from "./sell-media";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("../media/download", async (original) => {
  const actual = await original<typeof import("../media/download")>();
  return {
    ...actual,
    imageGrant: vi.fn((id: string) =>
      Promise.resolve(`/api/v1/admin/media/${id}/content?signature=s`),
    ),
    videoGrant: vi.fn((id: string, action: string) =>
      Promise.resolve(`/api/v1/admin/media/videos/${id}/content?${action}=1`),
    ),
  };
});
beforeEach(() => {
  forgetGrants();
  vi.mocked(get).mockResolvedValue({ messages: [], next: 0, latest: 0 });
});
afterEach(() => {
  vi.clearAllMocks();
});

const media = (changes: Partial<SlotMedia>): SlotMedia => ({
  slot: "profile",
  kind: "image",
  id: "profile",
  current: true,
  state: "ready",
  size: 1258291,
  content_type: "image/jpeg",
  bound_at: "2026-10-29T00:00:00Z",
  width: 1080,
  height: 2400,
  ...changes,
});
function submission(
  items: SlotMedia[],
  state: Submission["submission"]["state"] = "submitted",
): Submission {
  return {
    submission: {
      id: "submission",
      version: 3,
      title: "Mythic account",
      game: "Mobile Legends",
      state,
      created_at: "2026-10-29T00:00:00Z",
      updated_at: "2026-10-29T00:00:00Z",
    },
    offer: {
      id: "release",
      game_id: "game",
      slug: "mobile-legends",
      version: 1,
      configuration: emptyConfiguration("Mobile Legends"),
      paused: false,
      created_at: "2026-10-29T00:00:00Z",
    },
    answers: {},
    ownership_notes: "",
    ownership_declared: true,
    note: "",
    conversation_id: "thread",
    media: items,
  };
}

it("formats picture and video facts for staff", () => {
  expect(mediaMeta(media({}))).toBe("JPEG · 1.2 MB · 1080 × 2400");
  expect(
    mediaMeta(
      media({
        kind: "video",
        slot: "video",
        content_type: "video/mp4",
        size: 182 * 1024 * 1024,
        duration_ms: 161000,
      }),
    ),
  ).toBe("MP4 · 182 MB · 2:41");
});

it("shows every seller slot with previews, states, replaced files and one-click downloads", async () => {
  // The inline player requests its own preview grant inside media/download.
  vi.mocked(post).mockResolvedValue({
    url: "/api/v1/admin/media/videos/video/content?preview=1",
  });
  render(
    <AdminSellerMedia
      value={submission([
        media({}),
        media({ id: "old-profile", current: false }),
        media({
          slot: "seasons",
          id: "old-seasons",
          current: false,
          state: "processing",
        }),
        media({ slot: "other", id: "other", state: "rejected" }),
        media({
          slot: "video",
          kind: "video",
          id: "video",
          content_type: "video/mp4",
          size: 182 * 1024 * 1024,
          duration_ms: 161000,
          width: 0,
          height: 0,
        }),
      ])}
    />,
  );
  expect(
    screen.getByRole("heading", { name: "Seller media" }),
  ).toBeInTheDocument();
  const profile = screen.getAllByRole("article", { name: "Profile" })[0];
  if (!profile) throw new Error("missing profile");
  expect(
    await within(profile).findByRole("img", {
      name: "Profile — seller picture",
    }),
  ).toHaveAttribute("src", "/api/v1/admin/media/profile/content?signature=s");
  expect(profile).toHaveTextContent("JPEG · 1.2 MB · 1080 × 2400");
  expect(
    within(
      screen.getByRole("article", { name: "All seasons match & win rate" }),
    ).getByText("Not provided"),
  ).toBeInTheDocument();
  const other = screen.getByRole("article", { name: "Any other" });
  expect(within(other).getByText("Not accepted")).toBeInTheDocument();
  expect(
    within(other).queryByRole("button", { name: /Download/ }),
  ).not.toBeInTheDocument();
  const video = screen.getByRole("article", {
    name: "Video of Elite and higher skins",
  });
  expect(video).toHaveTextContent("MP4 · 182 MB · 2:41");
  expect(
    await within(video).findByLabelText(
      "Video of Elite and higher skins — seller video",
    ),
  ).toHaveAttribute(
    "src",
    "/api/v1/admin/media/videos/video/content?preview=1",
  );
  expect(post).toHaveBeenCalledWith(
    "/admin/media/videos/video/preview",
    {},
    expect.anything(),
    expect.anything(),
  );
  // R1-06: replaced files follow the current ones in one closed disclosure.
  expect(screen.getAllByRole("article")).toHaveLength(4);
  const replaced = screen
    .getByText("Replaced files (2)")
    .closest<HTMLElement>(".disclosure");
  if (!replaced) throw new Error("Missing replaced files");
  expect(replaced).not.toHaveAttribute("data-open");
  expect(within(replaced).getAllByText("Replaced")).toHaveLength(2);
  expect(
    within(replaced).getByRole("button", {
      name: "View Profile (replaced)",
      hidden: true,
    }),
  ).toBeInTheDocument();
  expect(
    within(replaced).getByRole("button", {
      name: "Download Profile (replaced)",
      hidden: true,
    }),
  ).toBeInTheDocument();
  // A replaced file still being checked: "Not ready", no preview or actions.
  const checking = within(replaced)
    .getByText("All seasons match & win rate")
    .closest("li");
  if (!checking) throw new Error("Missing checking row");
  expect(checking).toHaveTextContent("Not ready");
  expect(within(checking).queryByRole("button", { hidden: true })).toBeNull();
  expect(within(checking).queryByRole("img", { hidden: true })).toBeNull();
  // R1-08: no Ready chips in read-only seller panels.
  expect(screen.queryByText("Ready ✓")).toBeNull();
  fireEvent.click(
    within(video).getByRole("button", {
      name: "Download Video of Elite and higher skins",
    }),
  );
  await waitFor(() => {
    expect(videoGrant).toHaveBeenCalledWith("video", "download", "admin");
  });
  fireEvent.click(
    within(profile).getByRole("button", { name: "Download Profile" }),
  );
  await waitFor(() => {
    expect(imageGrant).toHaveBeenCalledWith("profile");
  });
});

it("opens the viewer with every ready seller item at the chosen one", async () => {
  render(
    <AdminSellerMedia
      value={submission([
        media({}),
        media({ slot: "seasons", id: "seasons" }),
        media({
          slot: "video",
          kind: "video",
          id: "video",
          content_type: "video/mp4",
          duration_ms: 1000,
        }),
      ])}
    />,
  );
  fireEvent.click(
    within(
      screen.getByRole("article", { name: "All seasons match & win rate" }),
    ).getByRole("button", { name: "View All seasons match & win rate" }),
  );
  const viewer = await screen.findByRole("dialog", {
    name: "Mythic account seller media",
  });
  expect(viewer).toHaveTextContent("2 / 3");
});

it("keeps unsubmitted drafts private and notes legacy screenshots", async () => {
  const { rerender } = render(
    <AdminSellerMedia value={submission([], "draft")} />,
  );
  expect(
    screen.queryByRole("heading", { name: "Seller media" }),
  ).not.toBeInTheDocument();
  // A draft's conversation is not read either.
  expect(get).not.toHaveBeenCalled();
  vi.mocked(get).mockResolvedValue({
    messages: [
      {
        purpose: "message",
        id: "m",
        sequence: 1,
        sender_label: "Seller",
        sender_role: "customer",
        visibility: "public",
        body: "Screenshots",
        attachments: ["image"],
        created_at: "2026-10-29T00:00:00Z",
      },
    ],
    next: 0,
    latest: 1,
  });
  rerender(<AdminSellerMedia value={submission([])} />);
  expect(
    await screen.findByText("Earlier screenshots are in Messages."),
  ).toBeInTheDocument();
  expect(get).toHaveBeenCalledWith(
    "/admin/conversations/thread/messages?after=0",
    expect.anything(),
  );
  expect(screen.getAllByText("Not provided")).toHaveLength(4);
});

it("shows sellers their own slots without staff actions", async () => {
  render(<SellerMediaSummary value={submission([media({})], "submitted")} />);
  expect(
    await screen.findByRole("img", { name: "Profile — seller picture" }),
  ).toBeInTheDocument();
  expect(imageGrant).toHaveBeenCalledWith("profile", false);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(screen.getAllByText("Not provided")).toHaveLength(3);
  // R2-09: empty read-only slots are compact dashed cards, not empty previews.
  const empty = screen.getByRole("article", {
    name: "All seasons match & win rate",
  });
  expect(empty).toHaveClass("sell-media-empty");
  expect(empty.querySelector(".media-slot-preview")).toBeNull();
  expect(document.querySelectorAll(".sell-media-empty")).toHaveLength(3);
});

it("keeps a historical accepted record without video factual and read-only", () => {
  render(<SellerMediaSummary value={submission([media({})], "accepted")} />);
  const card = screen.getByRole("article", {
    name: "Video of Elite and higher skins",
  });
  expect(card).toHaveTextContent("Not provided");
  expect(card).not.toHaveTextContent("Required");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});
