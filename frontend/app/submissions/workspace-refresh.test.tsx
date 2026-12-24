import "../../tests/dialog";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get } from "../identity/api";
import { emptyConfiguration } from "../catalog/model";
import type { Submission } from "./model";
import type { SellingProgress } from "./selling-progress";
import { reconnectedEvent } from "../identity/portal";
import { SaleHead, SellerRecord } from "./seller-record";
import SubmissionWorkspace from "./workspace";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("./seller-discount", () => ({ default: () => null }));

const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
let record: Submission;
let progress: SellingProgress;
let offers: unknown[] = [];
let recordFailure = false;
let progressFailure = false;
const recordReads = () =>
  vi.mocked(get).mock.calls.filter(([path]) => path === `/submissions/${id}`)
    .length;
const progressReads = () =>
  vi
    .mocked(get)
    .mock.calls.filter(
      ([path]) => path === `/submissions/${id}/selling-progress`,
    ).length;
function renderWorkspace(state: Submission["submission"]["state"] = "draft") {
  record.submission.state = state;
  progress.submission_state = state;
  progress.offer_state =
    state === "approved_pending_terms"
      ? "offered"
      : state === "accepted"
        ? "accepted"
        : "";
  const router = createMemoryRouter(
    [
      {
        path: "/sell/:id",
        element: <SubmissionWorkspace record={SellerRecord} head={SaleHead} />,
      },
    ],
    {
      initialEntries: [`/sell/${id}?section=overview`],
    },
  );
  return render(<RouterProvider router={router} />);
}
beforeEach(() => {
  offers = [];
  recordFailure = false;
  progressFailure = false;
  record = {
    submission: {
      id,
      version: 2,
      title: "Mythic account",
      game: "Mobile Legends",
      slug: "mobile-legends",
      state: "draft",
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
    if (path.endsWith("/selling-progress")) {
      if (progressFailure) return Promise.reject(new Error("Progress offline"));
      return Promise.resolve({ ...progress });
    }
    if (path.endsWith("/offers")) return Promise.resolve({ offers });
    if (path.includes("/history")) return Promise.resolve({ events: [] });
    if (recordFailure) return Promise.reject(new Error("Record offline"));
    return Promise.resolve({ ...record });
  });
});
afterEach(() => {
  vi.clearAllMocks();
});

/** The visitor comes back, or the connection does: everything is read again. */
const comeBack = () => {
  act(() => {
    window.dispatchEvent(new Event(reconnectedEvent));
  });
};

it.each([
  ["draft", "Continue selling"],
  ["needs_information", "Edit and resubmit"],
] as const)(
  "reads the %s sale again on return, without a refresh button, and keeps the next step",
  async (state, next) => {
    renderWorkspace(state);
    const action = await screen.findByRole("link", { name: next });
    expect(action).toHaveAttribute("data-variant", "primary");
    expect(screen.queryByRole("button", { name: /Refresh/ })).toBeNull();
    const before = [recordReads(), progressReads()] as const;
    comeBack();
    await waitFor(() => {
      expect([recordReads(), progressReads()]).toEqual(
        before.map((n) => n + 1),
      );
    });
    expect(screen.getByRole("link", { name: next })).toBeVisible();
  },
);

it("reads the record again when staff moved the sale on", async () => {
  renderWorkspace("submitted");
  await screen.findByText("Your account is in review");
  progress.submission_state = "needs_information";
  record = {
    ...record,
    note: "Add your current rank.",
    submission: {
      ...record.submission,
      state: "needs_information",
      version: 3,
    },
  };
  comeBack();
  expect(await screen.findByText("Add your current rank.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Edit and resubmit" })).toBeVisible();
});

it("shows only progress recovery after a partial failure and keeps the rest of the page", async () => {
  progressFailure = true;
  renderWorkspace();
  const retry = await screen.findByRole("button", { name: "Try again" });
  expect(screen.getByText(/We could not check the next step\./)).toBeVisible();
  expect(
    screen.queryByRole("link", { name: "Continue selling" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByText("We couldn’t load this sale."),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Private account details" }),
  ).toBeVisible();
  progressFailure = false;
  fireEvent.click(retry);
  await screen.findByRole("link", { name: "Continue selling" });
});

it("keeps the page's title and way back, without the sale's details, while it can't be read", async () => {
  renderWorkspace();
  await screen.findByRole("link", { name: "Continue selling" });
  recordFailure = true;
  comeBack();
  const retry = await screen.findByRole("button", { name: "Try again" });
  expect(screen.getByText("We couldn’t load this sale.")).toBeVisible();
  expect(
    screen.getAllByRole("heading", { level: 1, name: "Account submission" }),
  ).toHaveLength(1);
  expect(screen.getByRole("link", { name: "Selling" })).toHaveAttribute(
    "href",
    "/sell",
  );
  expect(screen.queryByText(/Mythic account/)).toBeNull();
  expect(document.querySelector(".offer-art")).toBeNull();
  expect(
    screen.queryByText(/We could not check the next step/),
  ).not.toBeInTheDocument();
  const before = [recordReads(), progressReads()] as const;
  recordFailure = false;
  fireEvent.click(retry);
  expect(await screen.findByText(/Mythic account/)).toBeVisible();
  expect([recordReads(), progressReads()]).toEqual([before[0] + 1, before[1]]);
});
