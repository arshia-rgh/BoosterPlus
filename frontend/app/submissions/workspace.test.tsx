import { movesMoney } from "../../tests/another-person";
import "../../tests/dialog";
import { render, screen, waitFor } from "@testing-library/react";
import {
  createMemoryRouter,
  RouterProvider,
  type InitialEntry,
} from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get } from "../identity/api";
import { emptyConfiguration } from "../catalog/model";
import { useResource } from "../orders/resource";
import type { Submission } from "./model";
import { SaleHead, SellerRecord } from "./seller-record";
import SubmissionWorkspace from "./workspace";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
// Round 12 (L3): the page waits for the sale progress's first answer,
// so the mock answers (an empty progress) unless a test says otherwise.
const progressState = vi.hoisted(() => ({ answered: true }));
beforeEach(() => {
  vi.mocked(get).mockResolvedValue({ messages: [], next: 0, latest: 0 });
});
afterEach(() => {
  vi.clearAllMocks();
});

const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
function value(state: Submission["submission"]["state"]): Submission {
  return {
    submission: {
      id,
      version: 2,
      title: "Mythic account",
      game: "Mobile Legends",
      slug: "mobile-legends",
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
    ownership_statement: "authority",
    note: state === "needs_information" ? "Add your current rank." : "",
    conversation_id: "thread",
    media: [],
  };
}
function renderAt(
  entry: InitialEntry,
  state: Submission["submission"]["state"] = "draft",
  change: Partial<Submission> = {},
) {
  const reload = vi.fn();
  let record = { ...value(state), ...change };
  // As the real one, a read keeps its answer until the next read.
  const read = new Map<string, unknown>();
  const steady = (path: string, data: unknown) => {
    const key = path + JSON.stringify(data);
    if (!read.has(key)) read.set(key, data);
    return read.get(key);
  };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: steady(
      path,
      path.endsWith(id)
        ? record
        : path.endsWith("/selling-progress")
          ? progressState.answered
            ? {
                submission_state: record.submission.state,
                offer_state: "",
                offer_id: "",
                listing_id: "",
                listing_state: "",
                payout_state: "",
                blockers: [],
              }
            : null
          : path.endsWith("/offers")
            ? { offers: [] }
            : path.includes("/history")
              ? { events: [] }
              : { transfers: [] },
    ),
    error: null,
    loading: false,
    reload,
  }));
  const router = createMemoryRouter(
    [
      {
        path: "/sell/:id",
        element: <SubmissionWorkspace record={SellerRecord} head={SaleHead} />,
      },
      { path: "/support/:id", element: <p>Conversation</p> },
    ],
    { initialEntries: [entry] },
  );
  render(<RouterProvider router={router} />);
  /** What the next read of the record says. */
  const answer = (next: Submission["submission"]["state"]) => {
    record = { ...value(next), ...change };
  };
  return { router, reload, answer };
}

it("shows a read-only draft summary with a way back into the form and to the messages", () => {
  renderAt(`/sell/${id}?section=details`);
  expect(screen.getByRole("link", { name: "View messages" })).toHaveAttribute(
    "href",
    "/support/thread",
  );
  expect(
    screen.getByRole("region", { name: "Photos & video" }),
  ).toBeInTheDocument();
  // This fixture has no intake form or Profile yet: details come first.
  expect(
    screen.getByRole("link", { name: "Continue selling" }),
  ).toHaveAttribute(
    "href",
    `/sell/new?slug=mobile-legends&draft=${id}&step=account`,
  );
});

it("sends requested changes back to the form's first step", () => {
  renderAt(`/sell/${id}`, "needs_information");
  expect(
    screen.getByRole("link", { name: "Edit and resubmit" }),
  ).toHaveAttribute(
    "href",
    `/sell/new?slug=mobile-legends&draft=${id}&step=account`,
  );
});

it("confirms a new submission once, with focus on the confirmation", async () => {
  renderAt(
    { pathname: `/sell/${id}`, state: { sellSubmitted: true } },
    "submitted",
  );
  const notice = await screen.findByText("Submitted for review.");
  await waitFor(() => expect(notice.closest('[tabindex="-1"]')).toHaveFocus());
});

it("offers no way into the form once the account is in review", () => {
  renderAt(`/sell/${id}`, "submitted");
  expect(
    screen.queryByRole("link", { name: "Continue selling" }),
  ).not.toBeInTheDocument();
});

it("does not mark the seller's own payout section as moving money (#862)", () => {
  renderAt(`/sell/${id}?section=payout`, "accepted");
  expect(movesMoney()).toBe(false);
});

it("hides the authority line from a seller's draft summary only", () => {
  renderAt(`/sell/${id}?section=details`);
  expect(
    screen.queryByText("Authority has not been declared."),
  ).not.toBeInTheDocument();
});

it("shows the authority line once submitted", () => {
  renderAt(`/sell/${id}?section=details`, "submitted");
  expect(
    screen.getByText("Authority has not been declared."),
  ).toBeInTheDocument();
});

it.each([
  [
    "authority",
    "Seller declared: “I control this account and have authority to submit it for review”",
  ],
  ["transfer", "Seller declared: “I own this account and can transfer it.”"],
] as const)("shows the sentence this seller ticked (%s)", (statement, text) => {
  renderAt(`/sell/${id}?section=details`, "submitted", {
    ownership_declared: true,
    ownership_statement: statement,
  });
  expect(screen.getByText(text)).toBeInTheDocument();
});

it("keeps each question and answer in its own direction (#617)", () => {
  const offer = value("submitted").offer;
  offer.configuration.intake = {
    name: "Account",
    fields: [
      {
        key: "region",
        label: "Which region?",
        type: "short_text",
        stage: "order",
        required: true,
        max_length: 80,
        help: "",
        options: [],
      },
    ],
    rules: [],
  } as unknown as typeof offer.configuration.intake;
  renderAt(`/sell/${id}?section=details`, "submitted", {
    offer,
    answers: { region: "Europe" },
  });
  expect(screen.getByText("Which region?").tagName).toBe("BDI");
  expect(screen.getByText("Europe").tagName).toBe("BDI");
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
  expect(signIn).toHaveClass("btn");
  const actions = signIn.parentElement;
  expect(
    [...(actions?.querySelectorAll("a, button") ?? [])].map(
      (child) => child.textContent,
    ),
  ).toEqual([
    "Sign in to this workspace",
    // The busy label shares the button's cell.
    expect.stringContaining("Check submission access"),
    "Return to submissions",
  ]);
});

it("holds the page behind one skeleton until the sale progress answers (round 12, L3)", () => {
  progressState.answered = false;
  try {
    renderAt(`/sell/${id}?section=overview`, "submitted");
    expect(screen.getByText("Loading account sale…")).toBeInTheDocument();
    expect(screen.queryByText("Your account is in review")).toBeNull();
  } finally {
    progressState.answered = true;
  }
  renderAt(`/sell/${id}?section=overview`, "submitted");
  expect(screen.getByText("Your account is in review")).toBeInTheDocument();
});

it.each(["messages", "handover"])(
  "sends an older ?section=%s link to the conversation",
  async (section) => {
    const { router } = renderAt(`/sell/${id}?section=${section}`, "submitted");
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/support/thread");
    });
  },
);
