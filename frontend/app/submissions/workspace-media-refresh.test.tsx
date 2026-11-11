import "../../tests/dialog";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get, post } from "../identity/api";
import { emptyConfiguration, emptyField } from "../catalog/model";
import type { UploadSnapshot } from "../media/video-upload";
import type { SlotMedia } from "../media/video-model";
import { forgetGrants } from "./sell-media";
import type { Submission } from "./model";
import type { SellingProgress } from "./selling-progress";
import SubmissionWorkspace from "./workspace";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("./seller-discount", () => ({ default: () => null }));
vi.mock("./record-parts", () => ({
  History: () => null,
  ReviewActions: () => null,
}));
vi.mock("../support/thread", () => ({ default: () => null }));
vi.mock("../resale/offers", () => ({ default: () => null }));
vi.mock("../media/download", async (original) => ({
  ...(await original<typeof import("../media/download")>()),
  imageGrant: vi.fn((id: string) =>
    Promise.resolve(`/api/v1/media/${id}/content?s=fixture`),
  ),
}));

// Control only upload transport completion. Workspace, useResource,
// useSellingProgress, SellAccountDialog and MediaSlot are the real components.
const jobs = vi.hoisted(() => ({
  list: [] as { emit: (next: Partial<UploadSnapshot>) => void }[],
}));
vi.mock("../media/picture-upload", async (original) => {
  const actual = await original<typeof import("../media/picture-upload")>();
  const { JobStore } = await import("../media/video-upload");
  class Picture extends JobStore {
    readonly kind = "picture";
    start = () => {
      this.set({ phase: "uploading" });
    };
    retry = vi.fn();
    retryCheck = vi.fn();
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
  return { ...actual, SellerPictureUpload: Picture };
});

const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
let record: Submission;
let progress: SellingProgress;
let now = 100;
const routers: ReturnType<typeof createMemoryRouter>[] = [];
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
function media(slot: SlotMedia["slot"], mediaID: string): SlotMedia {
  return {
    slot,
    id: mediaID,
    kind: "image",
    current: true,
    state: "ready",
    size: 1200,
    content_type: "image/png",
    bound_at: "2026-11-11T00:00:00Z",
  };
}
const refresh = () =>
  screen.getByRole("button", { name: "Refresh account sale" });
const readCount = (suffix = "") =>
  vi
    .mocked(get)
    .mock.calls.filter(([path]) => path === `/submissions/${id}${suffix}`)
    .length;
async function open(complete = true) {
  if (!complete) record.answers = {};
  const router = createMemoryRouter(
    [{ path: "/sell/:id", element: <SubmissionWorkspace /> }],
    { initialEntries: [`/sell/${id}?section=overview`] },
  );
  routers.push(router);
  render(<RouterProvider router={router} />);
  await waitFor(() => expect(refresh()).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Continue selling" }));
  return screen.findByRole("dialog", { name: "Sell your Review game account" });
}
async function readyUpload(label: string, mediaID: string) {
  const count = jobs.list.length;
  fireEvent.change(screen.getByLabelText(`${label}: Add picture`), {
    target: {
      files: [new File(["png"], "picture.png", { type: "image/png" })],
    },
  });
  await waitFor(() => {
    expect(jobs.list).toHaveLength(count + 1);
  });
  const job = jobs.list.at(count);
  if (!job) throw new Error("Upload did not start");
  await act(async () => {
    await Promise.resolve();
    job.emit({ phase: "ready", id: mediaID, percent: 100 });
  });
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      `/submissions/${id}/media`,
      expect.objectContaining({ media_id: mediaID }),
      expect.anything(),
    );
  });
}
beforeEach(() => {
  vi.mocked(get).mockReset();
  vi.mocked(post).mockReset();
  jobs.list.length = 0;
  forgetGrants();
  now = 100;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const configuration = emptyConfiguration("Review game");
  configuration.intake = {
    name: "Private intake",
    description: "Account details",
    fields: [
      {
        ...emptyField("region"),
        key: "region",
        label: "Region",
        type: "short_text",
        max_length: 80,
        stage: "order",
        required: true,
      },
    ],
    rules: [],
  };
  record = {
    submission: {
      id,
      version: 2,
      title: "Private review account",
      game: "Review game",
      state: "draft",
      created_at: "2026-11-11T00:00:00Z",
      updated_at: "2026-11-11T00:00:00Z",
    },
    offer: {
      id: "release",
      game_id: "game",
      slug: "review-game",
      version: 1,
      configuration,
      paused: false,
      created_at: "2026-11-11T00:00:00Z",
    },
    answers: { region: "Europe" },
    ownership_notes: "",
    ownership_declared: false,
    note: "",
    conversation_id: "thread",
    media: [],
  };
  progress = {
    submission_state: "draft",
    offer_state: "",
    offer_id: "offer",
    arrangement: "consignment",
    handover: { state: "missing", locked: false, received_at: null },
    listing_id: "",
    listing_state: "",
    payout_state: "recipient_pending",
    blockers: [],
  };
  vi.mocked(get).mockImplementation((path) => {
    if (path === `/submissions/${id}`) return Promise.resolve(record);
    if (path === `/submissions/${id}/selling-progress`)
      return Promise.resolve(progress);
    if (path === "/conversations/thread/messages?after=0")
      return Promise.resolve({ messages: [], next: 0, latest: 0 });
    throw new Error(`Unexpected read: ${path}`);
  });
});
afterEach(() => {
  for (const router of routers.splice(0)) router.dispose();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it.each(["clear", "replace"] as const)(
  "keeps a media acknowledgement through an older combined read, then honors a later %s despite another slot's delayed reply",
  async (later) => {
    await open();
    const profileReply = deferred<Submission>();
    const seasonsReply = deferred<Submission>();
    vi.mocked(post).mockImplementation((path, body) => {
      if (path !== `/submissions/${id}/media`)
        throw new Error(`Unexpected post: ${path}`);
      return (body as { slot: string }).slot === "profile"
        ? profileReply.promise
        : seasonsReply.promise;
    });
    await readyUpload("Profile", "profile-confirmed");
    await readyUpload("All seasons match & win rate", "seasons-confirmed");
    const staleRead = deferred<Submission>();
    vi.mocked(get).mockImplementation((path) =>
      path.endsWith("/selling-progress")
        ? Promise.resolve(progress)
        : staleRead.promise,
    );
    now = 200;
    // Dispatch the real refresh handler to exercise the shared async boundary.
    // Native modal inertness is a separate browser concern, not modeled by JSDOM.
    fireEvent.click(refresh());
    expect(refresh()).toBeDisabled();
    now = 300;
    await act(async () => {
      await Promise.resolve();
      profileReply.resolve({
        ...record,
        media: [media("profile", "profile-confirmed")],
      });
    });
    const profile = screen.getByRole("article", { name: "Profile" });
    await waitFor(() => expect(profile).toHaveAttribute("data-phase", "ready"));
    const confirmedPreview = within(profile)
      .getByRole("img")
      .getAttribute("src");
    now = 400;
    await act(async () => {
      await Promise.resolve();
      staleRead.resolve({ ...record, media: [] });
    });
    await waitFor(() => expect(refresh()).toBeEnabled());
    expect(profile).toHaveAttribute("data-phase", "ready");
    expect(within(profile).getByRole("img")).toHaveAttribute(
      "src",
      confirmedPreview,
    );

    const freshRead = deferred<Submission>();
    vi.mocked(get).mockImplementation((path) =>
      path.endsWith("/selling-progress")
        ? Promise.resolve(progress)
        : freshRead.promise,
    );
    now = 500;
    fireEvent.click(refresh());
    now = 600;
    await act(async () => {
      await Promise.resolve();
      freshRead.resolve({
        ...record,
        media: later === "clear" ? [] : [media("profile", "profile-newer")],
      });
    });
    await waitFor(() => expect(refresh()).toBeEnabled());
    const assertLater = () => {
      expect(profile).toHaveAttribute(
        "data-phase",
        later === "clear" ? "empty" : "ready",
      );
      if (later === "clear")
        expect(within(profile).queryByRole("img")).not.toBeInTheDocument();
      else
        expect(within(profile).getByRole("img")).toHaveAttribute(
          "src",
          "/api/v1/media/profile-newer/content?s=fixture",
        );
    };
    await waitFor(assertLater);
    now = 700;
    await act(async () => {
      await Promise.resolve();
      seasonsReply.resolve({
        ...record,
        media: [
          media("profile", "profile-confirmed"),
          media("seasons", "seasons-confirmed"),
        ],
      });
    });
    await waitFor(() =>
      expect(
        screen.getByRole("article", { name: "All seasons match & win rate" }),
      ).toHaveAttribute("data-phase", "ready"),
    );
    assertLater();
  },
);

it("keeps the actual dialog's unsent fields through partial failures and retries only the failed resource", async () => {
  const dialog = await open(false);
  const title = within(dialog).getByLabelText("Account title (required)");
  fireEvent.change(title, { target: { value: "My unsent title" } });
  const recordRead = deferred<Submission>();
  vi.mocked(get).mockImplementation((path) =>
    path.endsWith("/selling-progress")
      ? Promise.resolve(progress)
      : recordRead.promise,
  );
  fireEvent.click(refresh());
  await act(async () => {
    await Promise.resolve();
    recordRead.reject(new Error("Record offline"));
  });
  expect(dialog).not.toBeVisible();
  const beforeRecordRetry = [
    readCount(),
    readCount("/selling-progress"),
  ] as const;
  vi.mocked(get).mockResolvedValue(record);
  fireEvent.click(screen.getByRole("button", { name: "Retry submission" }));
  await waitFor(() => expect(dialog).toBeVisible());
  expect(title).toHaveValue("My unsent title");
  expect([readCount(), readCount("/selling-progress")]).toEqual([
    beforeRecordRetry[0] + 1,
    beforeRecordRetry[1],
  ]);

  const progressRead = deferred<SellingProgress>();
  vi.mocked(get).mockImplementation((path) =>
    path.endsWith("/selling-progress")
      ? progressRead.promise
      : Promise.resolve(record),
  );
  fireEvent.click(refresh());
  await act(async () => {
    await Promise.resolve();
    progressRead.reject(new Error("Progress offline"));
  });
  expect(dialog).toBeVisible();
  expect(title).toHaveValue("My unsent title");
  const beforeProgressRetry = [
    readCount(),
    readCount("/selling-progress"),
  ] as const;
  vi.mocked(get).mockResolvedValue(progress);
  fireEvent.click(screen.getByRole("button", { name: "Retry sale progress" }));
  await waitFor(() => expect(refresh()).toBeEnabled());
  expect([readCount(), readCount("/selling-progress")]).toEqual([
    beforeProgressRetry[0],
    beforeProgressRetry[1] + 1,
  ]);
  expect(title).toHaveValue("My unsent title");
  expect(post).not.toHaveBeenCalled();
});

it("does not let an older combined progress response overwrite the reload for a newer record version", async () => {
  await open(false);
  const recordRead = deferred<Submission>();
  const oldProgress = deferred<SellingProgress>();
  const newProgress = deferred<SellingProgress>();
  let progressReads = 0;
  vi.mocked(get).mockImplementation((path) => {
    if (path.endsWith("/selling-progress"))
      return ++progressReads === 1 ? oldProgress.promise : newProgress.promise;
    return recordRead.promise;
  });
  fireEvent.click(refresh());
  await act(async () => {
    await Promise.resolve();
    recordRead.resolve({
      ...record,
      submission: { ...record.submission, version: 3 },
    });
  });
  await waitFor(() => {
    expect(progressReads).toBe(2);
  });
  await act(async () => {
    await Promise.resolve();
    newProgress.resolve({
      ...progress,
      listing_id: "listing",
      listing_state: "published",
    });
  });
  await screen.findByRole("heading", { name: "Live in Accounts" });
  await waitFor(() => expect(refresh()).toBeEnabled());
  await act(async () => {
    await Promise.resolve();
    oldProgress.resolve({
      ...progress,
      listing_id: "listing",
      listing_state: "reserved",
    });
  });
  expect(
    screen.getByRole("heading", { name: "Live in Accounts" }),
  ).toBeVisible();
  expect(
    screen.queryByRole("heading", { name: "A buyer is checking out" }),
  ).not.toBeInTheDocument();
});
