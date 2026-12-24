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
import { APIError, actionVerifiedEvent, get, post } from "../identity/api";
import { emptyConfiguration, emptyField } from "../catalog/model";
import type { UploadSnapshot } from "../media/video-upload";
import type { SlotMedia } from "../media/video-model";
import { forgetGrants } from "./sell-media";
import type { Submission } from "./model";
import type { SellingProgress } from "./selling-progress";
import { reconnectedEvent } from "../identity/portal";
import { NewSubmission } from "./pages";
import { SaleHead, SellerRecord } from "./seller-record";
import SubmissionWorkspace from "./workspace";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("./seller-discount", () => ({ default: () => null }));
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
/** The visitor comes back, or the connection does: everything is read again. */
const refresh = () => {
  act(() => {
    window.dispatchEvent(new Event(reconnectedEvent));
    // The form's own page reads the draft again after an identity check.
    window.dispatchEvent(
      new CustomEvent(actionVerifiedEvent, { detail: { portal: "customer" } }),
    );
  });
};
const settled = () => act(async () => Promise.resolve());
/** The page's other reads, which these tests never change. */
const quiet = (path: string) =>
  path.endsWith("/offers")
    ? { offers: [] }
    : path.includes("/history")
      ? { events: [] }
      : path.startsWith("/catalog/games?")
        ? { games: [], next: "" }
        : path.startsWith("/catalog/games/")
          ? record.offer
          : undefined;
function openAt(entry: string) {
  const router = createMemoryRouter(
    [
      { path: "/sell/new", element: <NewSubmission /> },
      {
        path: "/sell/:id",
        element: <SubmissionWorkspace record={SellerRecord} head={SaleHead} />,
      },
    ],
    { initialEntries: [entry] },
  );
  routers.push(router);
  render(<RouterProvider router={router} />);
}
/** The form of the saved draft, at one of its steps. */
async function open(step: "account" | "media") {
  openAt(`/sell/new?slug=mobile-legends&draft=${id}&step=${step}`);
  return screen.findByRole("region", { name: "Sell your Review game account" });
}
async function readyUpload(label: string, mediaID: string) {
  const count = jobs.list.length;
  fireEvent.change(screen.getByLabelText(`${label}: Choose file`), {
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
      slug: "mobile-legends",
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
    ownership_statement: "authority",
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
    if (quiet(path)) return Promise.resolve(quiet(path));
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
    await open("media");
    const profileReply = deferred<Submission>();
    const seasonsReply = deferred<Submission>();
    vi.mocked(post).mockImplementation((path, body) => {
      if (path !== `/submissions/${id}/media`)
        throw new Error(`Unexpected post: ${path}`);
      return (body as { slot: string }).slot === "profile"
        ? profileReply.promise
        : seasonsReply.promise;
    });
    await readyUpload("Profile screenshot", "profile-confirmed");
    await readyUpload("All seasons match & win rate", "seasons-confirmed");
    const staleRead = deferred<Submission>();
    vi.mocked(get).mockImplementation((path) =>
      quiet(path)
        ? Promise.resolve(quiet(path))
        : path.endsWith("/selling-progress")
          ? Promise.resolve(progress)
          : staleRead.promise,
    );
    now = 200;
    refresh();
    now = 300;
    await act(async () => {
      await Promise.resolve();
      profileReply.resolve({
        ...record,
        media: [media("profile", "profile-confirmed")],
      });
    });
    const profile = screen.getByRole("article", { name: "Profile screenshot" });
    await waitFor(() => expect(profile).toHaveAttribute("data-phase", "ready"));
    const confirmedPreview = within(profile)
      .getByRole("img")
      .getAttribute("src");
    now = 400;
    await act(async () => {
      await Promise.resolve();
      staleRead.resolve({ ...record, media: [] });
    });
    await settled();
    expect(profile).toHaveAttribute("data-phase", "ready");
    expect(within(profile).getByRole("img")).toHaveAttribute(
      "src",
      confirmedPreview,
    );

    const freshRead = deferred<Submission>();
    vi.mocked(get).mockImplementation((path) =>
      quiet(path)
        ? Promise.resolve(quiet(path))
        : path.endsWith("/selling-progress")
          ? Promise.resolve(progress)
          : freshRead.promise,
    );
    now = 500;
    refresh();
    now = 600;
    await act(async () => {
      await Promise.resolve();
      freshRead.resolve({
        ...record,
        media: later === "clear" ? [] : [media("profile", "profile-newer")],
      });
    });
    await settled();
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

it("keeps the form's unsent fields through a failed read", async () => {
  const form = await open("account");
  const title = within(form).getByLabelText(
    "Title for your listing (required)",
  );
  fireEvent.change(title, { target: { value: "My unsent title" } });
  const recordRead = deferred<Submission>();
  vi.mocked(get).mockImplementation((path) =>
    quiet(path)
      ? Promise.resolve(quiet(path))
      : path.endsWith("/selling-progress")
        ? Promise.resolve(progress)
        : recordRead.promise,
  );
  refresh();
  await act(async () => {
    await Promise.resolve();
    recordRead.reject(new Error("Record offline"));
  });
  expect(form).not.toBeVisible();
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(quiet(path) ?? record),
  );
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(form).toBeVisible());
  expect(title).toHaveValue("My unsent title");
  expect(post).not.toHaveBeenCalled();
});

it("does not let an older combined progress response overwrite the reload for a newer record version", async () => {
  openAt(`/sell/${id}`);
  await screen.findByRole("link", { name: "Continue selling" });
  const recordRead = deferred<Submission>();
  const oldProgress = deferred<SellingProgress>();
  const newProgress = deferred<SellingProgress>();
  let progressReads = 0;
  vi.mocked(get).mockImplementation((path) => {
    if (quiet(path)) return Promise.resolve(quiet(path));
    if (path.endsWith("/selling-progress"))
      return ++progressReads === 1 ? oldProgress.promise : newProgress.promise;
    return recordRead.promise;
  });
  refresh();
  await act(async () => {
    await Promise.resolve();
    recordRead.resolve({
      ...record,
      submission: { ...record.submission, version: 3, state: "accepted" },
    });
  });
  await waitFor(() => {
    expect(progressReads).toBe(2);
  });
  await act(async () => {
    await Promise.resolve();
    newProgress.resolve({
      ...progress,
      submission_state: "accepted",
      listing_id: "listing",
      listing_state: "published",
    });
  });
  await screen.findByRole("heading", { name: "Live in Accounts" });
  await settled();
  await act(async () => {
    await Promise.resolve();
    oldProgress.resolve({
      ...progress,
      submission_state: "accepted",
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

it("never keeps one draft's answers under another draft's address", async () => {
  const other = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const second = deferred<Submission>();
  const reads = vi.mocked(get).getMockImplementation();
  vi.mocked(get).mockImplementation((path, ...rest) =>
    path === `/submissions/${other}`
      ? second.promise
      : (reads?.(path, ...rest) ?? Promise.reject(new Error(path))),
  );
  await open("account");
  expect(screen.getByLabelText(/^Title for your listing/)).toHaveValue(
    "Private review account",
  );
  await act(async () => {
    await routers
      .at(-1)
      ?.navigate(`/sell/new?slug=mobile-legends&draft=${other}&step=account`);
  });
  // Nothing of the first draft waits while the second one loads.
  expect(screen.queryByLabelText(/^Title for your listing/)).toBeNull();
  await act(async () => {
    second.resolve({
      ...record,
      submission: { ...record.submission, id: other, title: "Second account" },
    });
    await second.promise;
  });
  expect(await screen.findByLabelText(/^Title for your listing/)).toHaveValue(
    "Second account",
  );
});

it("does not bring a draft back after access to it was refused", async () => {
  await open("account");
  const refused = new APIError("Access denied");
  refused.status = 403;
  let answer: Error = refused;
  vi.mocked(get).mockImplementation((path) =>
    quiet(path) ? Promise.resolve(quiet(path)) : Promise.reject(answer),
  );
  refresh();
  await waitFor(() => {
    expect(screen.queryByLabelText(/^Title for your listing/)).toBeNull();
  });
  answer = new Error("offline");
  fireEvent.click(await screen.findByRole("button", { name: /try again/i }));
  await settled();
  await settled();
  expect(screen.queryByLabelText(/^Title for your listing/)).toBeNull();
  expect(document.body.innerHTML).not.toContain("Private review account");
});

it("offers the current draft on return when it changed elsewhere", async () => {
  await open("account");
  const title = screen.getByLabelText(/^Title for your listing/);
  fireEvent.change(title, { target: { value: "Typed here" } });
  record = {
    ...record,
    submission: { ...record.submission, version: 3, title: "Saved elsewhere" },
  };
  // The page reads its draft again when the seller comes back to it.
  act(() => {
    window.dispatchEvent(new Event(reconnectedEvent));
  });
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Discard this draft and load current details",
    }),
  );
  expect(title).toHaveValue("Saved elsewhere");
});

it("asks before leaving during an upload, and says how to stop it", async () => {
  await open("media");
  fireEvent.change(screen.getByLabelText("Profile screenshot: Choose file"), {
    target: { files: [new File(["png"], "p.png", { type: "image/png" })] },
  });
  // The page asks from the moment it shows the upload itself (#992).
  await screen.findByRole("progressbar", { name: "Uploading 1 of 1" });
  const router = routers.at(-1);
  act(() => {
    void router?.navigate(`/sell/${id}`);
  });
  const prompt = await screen.findByRole("alertdialog");
  expect(prompt).toHaveTextContent("press Cancel on its file");
  expect(
    within(prompt).getByRole("button", { name: "Leave without saving" }),
  ).toBeDisabled();
  expect(router?.state.location.pathname).toBe("/sell/new");
});
