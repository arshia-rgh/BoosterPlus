import "../../tests/dialog";
import { useState } from "react";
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
import type { SellAccountDialogProps } from "./sell-dialog";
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
// Exercise the workspace's mount boundary; the real dialog is checked in the
// selling-flow browser fixture and its own component suite.
vi.mock("./sell-dialog", async (original) => ({
  ...(await original<typeof import("./sell-dialog")>()),
  SellAccountDialog: function Draft(props: SellAccountDialogProps) {
    const [draft, setDraft] = useState(props.value?.ownership_notes ?? "");
    return (
      <div role="dialog" aria-label="Sell dialog">
        <input
          aria-label="Unsent details"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
          }}
        />
      </div>
    );
  },
}));

const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
let record: Submission;
let progress: SellingProgress;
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
function renderWorkspace(
  state: Submission["submission"]["state"] = "draft",
  admin = false,
) {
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
      { path: "/sell/:id", element: <SubmissionWorkspace /> },
      {
        path: "/admin/submissions/:id",
        element: <SubmissionWorkspace admin />,
      },
    ],
    {
      initialEntries: [
        `/${admin ? "admin/submissions" : "sell"}/${id}?section=overview`,
      ],
    },
  );
  return render(<RouterProvider router={router} />);
}
beforeEach(() => {
  recordFailure = false;
  progressFailure = false;
  record = {
    submission: {
      id,
      version: 2,
      title: "Mythic account",
      game: "Mobile Legends",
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
    if (recordFailure) return Promise.reject(new Error("Record offline"));
    return Promise.resolve({ ...record });
  });
});
afterEach(() => {
  vi.clearAllMocks();
});

it.each([
  ["draft", "Continue selling"],
  ["needs_information", "Edit and resubmit"],
  ["approved_pending_terms", "Review sale proposal"],
  ["accepted", null],
] as const)(
  "gives the %s seller one quiet combined refresh and preserves the next step",
  async (state, next) => {
    renderWorkspace(state);
    const refresh = await screen.findByRole("button", {
      name: "Refresh account sale",
    });
    await waitFor(() => expect(refresh).toBeEnabled());
    expect(screen.getAllByRole("button", { name: /Refresh/ })).toHaveLength(1);
    expect(refresh).toHaveClass("secondary");
    if (next) {
      const action = screen.getByRole(
        state === "approved_pending_terms" ? "link" : "button",
        { name: next },
      );
      expect(action).toHaveClass("button");
      expect(action).not.toHaveClass("secondary");
    } else
      expect(
        screen.getByRole("link", { name: "Message the team" }),
      ).not.toHaveClass("button");
    const before = [recordReads(), progressReads()] as const;
    fireEvent.click(refresh);
    await waitFor(() => expect(refresh).toBeEnabled());
    expect([recordReads(), progressReads()]).toEqual(before.map((n) => n + 1));
  },
);

it("keeps the combined refresh busy until both independent reads finish", async () => {
  renderWorkspace();
  const refresh = await screen.findByRole("button", {
    name: "Refresh account sale",
  });
  await waitFor(() => expect(refresh).toBeEnabled());
  let finishRecord: ((value: Submission) => void) | undefined;
  let finishProgress: ((value: SellingProgress) => void) | undefined;
  vi.mocked(get).mockImplementation(
    (path) =>
      new Promise((resolve) => {
        if (path.endsWith("/selling-progress")) finishProgress = resolve;
        else finishRecord = resolve;
      }),
  );
  fireEvent.click(refresh);
  expect(refresh).toBeDisabled();
  await act(async () => {
    finishRecord?.({ ...record });
    await Promise.resolve();
  });
  expect(refresh).toBeDisabled();
  await act(async () => {
    finishProgress?.({ ...progress });
    await Promise.resolve();
  });
  expect(refresh).toBeEnabled();
});

it("shows only progress recovery after a partial failure and retries only that resource", async () => {
  renderWorkspace();
  const refresh = await screen.findByRole("button", {
    name: "Refresh account sale",
  });
  await waitFor(() => expect(refresh).toBeEnabled());
  progressFailure = true;
  fireEvent.click(refresh);
  const retry = await screen.findByRole("button", {
    name: "Retry sale progress",
  });
  expect(
    screen.getByRole("heading", { name: "Sale progress unavailable" }),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Continue selling" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Retry submission" }),
  ).not.toBeInTheDocument();
  const before = [recordReads(), progressReads()] as const;
  progressFailure = false;
  fireEvent.click(retry);
  await screen.findByRole("button", { name: "Continue selling" });
  expect([recordReads(), progressReads()]).toEqual([before[0], before[1] + 1]);
});

it("preserves an open unsent editor through combined refresh, record failure and record-only recovery", async () => {
  renderWorkspace();
  fireEvent.click(
    await screen.findByRole("button", { name: "Continue selling" }),
  );
  fireEvent.change(screen.getByRole("textbox", { name: "Unsent details" }), {
    target: { value: "My unsent account details" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Refresh account sale" }));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Refresh account sale" }),
    ).toBeEnabled(),
  );
  expect(screen.getByRole("textbox", { name: "Unsent details" })).toHaveValue(
    "My unsent account details",
  );
  recordFailure = true;
  fireEvent.click(screen.getByRole("button", { name: "Refresh account sale" }));
  const retry = await screen.findByRole("button", { name: "Retry submission" });
  expect(
    screen.getByRole("region", { name: "Submission connection recovery" }),
  ).toBeVisible();
  expect(
    screen.getByRole("dialog", { name: "Sell dialog", hidden: true }),
  ).not.toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Retry sale progress" }),
  ).not.toBeInTheDocument();
  const before = [recordReads(), progressReads()] as const;
  recordFailure = false;
  fireEvent.click(retry);
  await waitFor(() =>
    expect(screen.getByRole("dialog", { name: "Sell dialog" })).toBeVisible(),
  );
  expect(screen.getByRole("textbox", { name: "Unsent details" })).toHaveValue(
    "My unsent account details",
  );
  expect([recordReads(), progressReads()]).toEqual([before[0] + 1, before[1]]);
});

it("retains the independent staff record and progress controls", async () => {
  renderWorkspace("submitted", true);
  const recordRefresh = await screen.findByRole("button", {
    name: "Refresh submission",
  });
  const progressRefresh = await screen.findByRole("button", {
    name: "Refresh sale progress",
  });
  vi.mocked(get).mockClear();
  fireEvent.click(progressRefresh);
  await waitFor(() => expect(progressRefresh).toBeEnabled());
  expect(vi.mocked(get).mock.calls.map(([path]) => path)).toEqual([
    `/admin/submissions/${id}/selling-progress`,
  ]);
  vi.mocked(get).mockClear();
  fireEvent.click(recordRefresh);
  await waitFor(() => expect(recordRefresh).toBeEnabled());
  expect(vi.mocked(get).mock.calls.map(([path]) => path)).toEqual([
    `/admin/submissions/${id}`,
  ]);
});
