import { movesMoney } from "../../tests/another-person";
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
import { useResource } from "../orders/resource";
import type { SellAccountDialogProps } from "./sell-dialog";
import type { Submission } from "./model";
import SubmissionWorkspace from "./workspace";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
// Round 12 (L3): the overview waits for the sale progress's first answer,
// so the mock answers (an empty progress) unless a test says otherwise.
const progressState = vi.hoisted(() => ({ answered: true, listingState: "" }));
vi.mock("./selling-progress", () => ({
  useSellingProgress: () => ({
    data: progressState.answered
      ? { listing_state: progressState.listingState }
      : null,
    error: null,
    loading: !progressState.answered,
    reload: vi.fn(),
  }),
  SaleProgress: () => <p>Sale progress</p>,
}));
vi.mock("./seller-discount", () => ({
  default: () => <p>Loading price details…</p>,
}));
vi.mock("./record-parts", () => ({
  History: () => <p>History</p>,
  ReviewActions: () => <p>Submission options</p>,
}));
vi.mock("../support/thread", () => ({
  default: () => <p>Private thread</p>,
}));
vi.mock("../resale/offers", () => ({ default: () => null }));
/* The dialog itself is covered in sell-dialog.test.tsx. */
vi.mock("./sell-dialog", async (original) => ({
  ...(await original<typeof import("./sell-dialog")>()),
  SellAccountDialog: (props: SellAccountDialogProps) => (
    <div
      role="dialog"
      aria-label="Sell dialog"
      data-step={props.initialStep ?? "account"}
      data-requested-at={props.valueRequestedAt}
    >
      <button
        type="button"
        onClick={() => {
          props.onClose(props.value);
        }}
      >
        Close stub
      </button>
      <button
        type="button"
        onClick={() => {
          if (props.value) props.onSubmitted(props.value);
        }}
      >
        Submit stub
      </button>
    </div>
  ),
}));
beforeEach(() => {
  vi.mocked(get).mockResolvedValue({ messages: [], next: 0, latest: 0 });
});
afterEach(() => {
  progressState.listingState = "";
  vi.clearAllMocks();
});

it("places submission options before the optional price panel while its read settles", () => {
  progressState.listingState = "draft";
  renderAt(`/sell/${id}?section=overview`, "submitted");
  expect(
    screen
      .getByText("Submission options")
      .compareDocumentPosition(screen.getByText("Loading price details…")),
  ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});

const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
function value(state: Submission["submission"]["state"]): Submission {
  return {
    submission: {
      id,
      version: 2,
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
    ownership_declared: false,
    note: state === "needs_information" ? "Add your current rank." : "",
    conversation_id: "thread",
    media: [],
  };
}
function renderAt(
  entry: string,
  state: Submission["submission"]["state"] = "draft",
  requestedAt?: number,
) {
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: value(state),
    requestedAt,
    error: null,
    loading: false,
    reload,
  });
  const router = createMemoryRouter(
    [
      { path: "/sell/:id", element: <SubmissionWorkspace /> },
      {
        path: "/admin/submissions/:id",
        element: <SubmissionWorkspace admin />,
      },
    ],
    { initialEntries: [entry] },
  );
  render(<RouterProvider router={router} />);
  return { router, reload };
}

it("shows a read-only draft summary with Continue selling and renamed Messages", () => {
  renderAt(`/sell/${id}?section=details`);
  expect(screen.getByRole("link", { name: "Messages" })).toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: "Messages & photos" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("region", { name: "Photos & video" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("dialog", { name: "Sell dialog" }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Continue selling" }));
  expect(
    screen.getByRole("dialog", { name: "Sell dialog" }),
  ).toBeInTheDocument();
});

it("opens the editor from edit=1 and clears it on close", async () => {
  const { router, reload } = renderAt(
    `/sell/${id}?section=details&edit=1`,
    "needs_information",
  );
  expect(
    screen.getByRole("button", { name: "Edit and resubmit" }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Close stub" }));
  await waitFor(() => {
    expect(router.state.location.search).toBe("?section=details");
  });
  expect(
    screen.queryByRole("dialog", { name: "Sell dialog" }),
  ).not.toBeInTheDocument();
  expect(reload).toHaveBeenCalled();
});

it("lands on the overview with a focused confirmation after submitting", async () => {
  const { router } = renderAt(`/sell/${id}?section=details&edit=1`);
  fireEvent.click(screen.getByRole("button", { name: "Submit stub" }));
  const notice = await screen.findByText("Submitted for review.");
  await waitFor(() => expect(notice).toHaveFocus());
  expect(router.state.location.search).toBe("?section=overview");
});

it("does not open the editor once the account is in review", () => {
  renderAt(`/sell/${id}?section=details&edit=1`, "submitted");
  expect(
    screen.queryByRole("dialog", { name: "Sell dialog" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Continue selling" }),
  ).not.toBeInTheDocument();
});

it.each([
  [`/admin/submissions/${id}?section=payout`, true],
  [`/admin/submissions/${id}?section=agreement`, false],
  [`/sell/${id}?section=payout`, false],
])(
  "marks only the staff payout section as moving money: %s (#862)",
  async (path, money) => {
    const { router } = renderAt(path, "submitted");
    expect(movesMoney()).toBe(money);
    // The section stays mounted once visited, but the page no longer shows it.
    await act(() => router.navigate({ search: "?section=details" }));
    expect(movesMoney()).toBe(false);
  },
);
it("puts Seller media at the top of the admin account details", () => {
  renderAt(`/admin/submissions/${id}?section=details`, "submitted");
  // D2: the record's sections are h2 under its h1.
  const headings = screen
    .getAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent);
  expect(headings.indexOf("Seller media")).toBeGreaterThanOrEqual(0);
  expect(headings.indexOf("Seller media")).toBeLessThan(
    headings.indexOf("Private account details"),
  );
  expect(screen.getAllByText("Not provided").length).toBeGreaterThanOrEqual(4);
});

it("hides the authority line from a seller's draft summary only", () => {
  renderAt(`/sell/${id}?section=details`);
  expect(
    screen.queryByText("Authority has not been declared."),
  ).not.toBeInTheDocument();
});

it("shows the authority line once submitted, and always to staff", () => {
  renderAt(`/sell/${id}?section=details`, "submitted");
  expect(
    screen.getByText("Authority has not been declared."),
  ).toBeInTheDocument();
});

it("shows the authority line to staff for a draft", () => {
  renderAt(`/admin/submissions/${id}?section=details`, "draft");
  expect(
    screen.getByText("Authority has not been declared."),
  ).toBeInTheDocument();
});

it("reopens an incomplete draft on Account", () => {
  renderAt(`/sell/${id}?section=details&edit=1`);
  // This fixture has no intake form or Profile yet: details come first.
  expect(screen.getByRole("dialog", { name: "Sell dialog" })).toHaveAttribute(
    "data-step",
    "account",
  );
});

it("stacks the access-changed actions with Sign in first", async () => {
  renderAt(`/sell/${id}?section=details`);
  window.dispatchEvent(
    new CustomEvent("boosterplus:session-changed", {
      detail: { portal: "customer" },
    }),
  );
  const signIn = await screen.findByRole("link", {
    name: "Sign in to this workspace",
  });
  expect(signIn).toHaveClass("button");
  const actions = signIn.parentElement;
  expect(actions).toHaveClass("sell-recovery-actions");
  expect(
    [...(actions?.children ?? [])].map((child) => child.textContent),
  ).toEqual([
    "Sign in to this workspace",
    "Check submission access",
    "Return to submissions",
  ]);
});

it("passes the workspace read start to the open seller dialog for media freshness", () => {
  renderAt(`/sell/${id}?section=details&edit=1`, "draft", 456);
  expect(screen.getByRole("dialog", { name: "Sell dialog" })).toHaveAttribute(
    "data-requested-at",
    "456",
  );
});

it("holds the overview behind one skeleton until the sale progress answers (round 12, L3)", () => {
  progressState.answered = false;
  try {
    renderAt(`/admin/submissions/${id}?section=overview`, "submitted");
    expect(screen.getByText("Loading account sale…")).toBeInTheDocument();
    expect(screen.queryByText("Sale progress")).not.toBeInTheDocument();
  } finally {
    progressState.answered = true;
  }
  renderAt(`/admin/submissions/${id}?section=overview`, "submitted");
  expect(screen.getByText("Sale progress")).toBeInTheDocument();
});
