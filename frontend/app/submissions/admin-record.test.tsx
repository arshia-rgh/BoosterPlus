import { movesMoney } from "../../tests/another-person";
import "../../tests/dialog";
import {
  cleanup,
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ContextType } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { emptyConfiguration } from "../catalog/model";
import { APIError, get, post } from "../identity/api";
import { reconnectedEvent } from "../identity/portal";
import { AuthorizedIdentity } from "../identity/frame";
import { PageHeader, PageTitleProvider } from "../ui/page-header";
import { AdminSubmissionRecord, SubmissionActions } from "./admin-record";
import { fixtureDefaults } from "../../tests/fixtures/seller-offer/data";
import type { Transfer } from "../payments/cases-model";
import type { Offer, SellerTerms } from "../resale/model";
import type { Submission } from "./model";
import type { SellingProgress } from "./selling-progress";
import SubmissionWorkspace from "./workspace";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("../support/thread", () => ({
  default: ({ visible }: { visible: boolean }) => (
    <p data-visible={visible}>Private thread</p>
  ),
}));
let role = "owner";
const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const seller = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
let failure: Error | undefined;
let record: Submission;
let progress: Partial<SellingProgress>;
let offers: Offer[];
let transfers: Partial<Transfer>[];
const terms: SellerTerms = {
  ...fixtureDefaults.seller_consignment,
  currency: "usd",
  network: "wallet",
  amount: "216.000000",
  commission: {
    version: "account_commission_v1",
    base_minor: "24000",
    fee_minor: "2400",
    net_minor: "21600",
    rate: "1",
    rate_source: "PLAYORA USD wallet",
    quoted_at: "2026-12-01T00:00:00Z",
    net_amount: "216.000000",
  },
};
const offer = (change: Partial<Offer> = {}): Offer => ({
  id: "offer",
  submission_id: id,
  version: 1,
  state: "offered",
  terms,
  expires_at: "2099-01-01T00:00:00Z",
  accepted_at: null,
  control_verified_at: null,
  created_at: "2026-12-02T00:00:00Z",
  ...change,
});
const reads = () => vi.mocked(get).mock.calls.map(([path]) => path);

function open(
  state: Submission["submission"]["state"] = "submitted",
  search = "",
  from: object | null = null,
) {
  record.submission.state = state;
  const router = createMemoryRouter(
    [
      {
        path: "/admin/submissions/:id",
        element: (
          <SubmissionWorkspace
            admin
            record={AdminSubmissionRecord}
            actions={SubmissionActions}
          />
        ),
      },
      { path: "/admin/accounts/:id", element: <p>Listing page</p> },
    ],
    {
      initialEntries: [
        { pathname: `/admin/submissions/${id}`, search, state: from },
      ],
    },
  );
  render(
    <AuthorizedIdentity
      value={
        {
          session: {
            portal: "admin",
            mfa_required: false,
            capabilities: ["account", "admin"],
            user: { id: "staff", portal: "admin", role },
          },
        } as ContextType<typeof AuthorizedIdentity>
      }
    >
      <PageTitleProvider>
        <PageHeader title="Review account submission" afterSlot />
        <RouterProvider router={router} />
      </PageTitleProvider>
    </AuthorizedIdentity>,
  );
  return router;
}
beforeEach(() => {
  failure = undefined;
  role = "owner";
  progress = {};
  offers = [];
  transfers = [];
  vi.mocked(post).mockReset();
  record = {
    submission: {
      id,
      version: 2,
      title: "هل هذا حسابي؟",
      game: "Mobile Legends",
      slug: "mobile-legends",
      state: "submitted",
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
    seller: { id: seller, name: "Sample seller" },
  };
  vi.mocked(get).mockReset();
  vi.mocked(get).mockImplementation((path: string) => {
    if (failure && path === `/admin/submissions/${id}`)
      return Promise.reject(failure);
    if (path === `/admin/submissions/${id}`)
      return Promise.resolve(structuredClone(record));
    if (path.includes("/history"))
      return Promise.resolve({
        events: [
          {
            version: 1,
            action: "submit",
            state: "submitted",
            message: "",
            actor_role: "seller",
            created_at: "2026-10-29T00:00:00Z",
          },
          {
            version: 2,
            action: "clarify",
            state: "needs_information",
            message: "Which rank?",
            actor_role: "staff",
            created_at: "2026-10-30T00:00:00Z",
          },
        ],
      });
    if (path.includes("/selling-progress"))
      return Promise.resolve({
        submission_state: record.submission.state,
        offer_state: "",
        offer_id: "",
        arrangement: "",
        handover: { state: "missing", locked: false, received_at: null },
        listing_id: "",
        listing_state: "",
        payout_state: "",
        blockers: [],
        ...progress,
      });
    if (path.endsWith("/offers")) return Promise.resolve({ offers });
    if (path.includes("/events")) return Promise.resolve({ events: [] });
    if (path.endsWith("/payouts"))
      return Promise.resolve({ payouts: [], transfers });
    if (path.endsWith("/account-agreement-defaults"))
      return Promise.resolve(fixtureDefaults);
    return Promise.resolve({ games: [], next: "" });
  });
});

it("shows the page's buttons while the record still loads, so nothing moves", async () => {
  vi.mocked(get).mockReturnValue(new Promise(() => undefined));
  open();
  expect(await screen.findByText("Loading account sale…")).toBeVisible();
  for (const name of ["Finance workspace", "Submission queue"])
    expect(screen.getByRole("link", { name })).toBeVisible();
  expect(
    screen.getByRole("button", { name: /Refresh submission/ }),
  ).toBeVisible();
});
it("shows the account, its seller and the undecided review on one page", async () => {
  open();
  expect(
    await screen.findByRole("link", { name: "Sample seller" }),
  ).toHaveAttribute("href", `/admin/customers/${seller}`);
  expect(
    screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent),
  ).toEqual([
    "Account details",
    "Messages",
    "Review decision",
    "Submission history",
  ]);
  expect(screen.getByRole("heading", { name: "Seller media" })).toBeVisible();
  expect(screen.getByText("Authority has not been declared.")).toBeVisible();
  // Authored text keeps its own direction (#617).
  expect(screen.getByText(record.submission.title).tagName).toBe("BDI");
});

it("links a seller who never set a name as No name", async () => {
  record.seller = { id: seller, name: "" };
  open();
  expect(await screen.findByRole("link", { name: "No name" })).toHaveAttribute(
    "href",
    `/admin/customers/${seller}`,
  );
});

it("reads seller notes made only of spaces as not provided", async () => {
  record.ownership_notes = "   ";
  open();
  const notes = await screen.findByRole("heading", { name: "Seller notes" });
  expect(notes.nextElementSibling).toHaveTextContent("Not provided");
});

it("shows the authority line for a draft, with no decision to make", async () => {
  open("draft");
  expect(
    await screen.findByText("Authority has not been declared."),
  ).toBeVisible();
  expect(
    screen.queryByRole("heading", { name: "Review decision" }),
  ).not.toBeInTheDocument();
});

it("shows staff the sentence the seller ticked", async () => {
  record.ownership_declared = true;
  record.ownership_statement = "transfer";
  open("submitted");
  expect(
    await screen.findByText(
      "Seller declared: “I own this account and can transfer it.”",
    ),
  ).toBeVisible();
});

it("takes the submit time from the server, however long the history is", async () => {
  record.submitted_at = "2026-11-05T09:30:00Z";
  open();
  const term = await screen.findByText("Submitted", { selector: "dt" });
  expect(term.nextElementSibling?.querySelector("time")).toHaveAttribute(
    "datetime",
    "2026-11-05T09:30:00Z",
  );
});

it("never presents the server's own note as a request for changes", async () => {
  record.note =
    "Account submitted for private review. No purchase or payout agreement exists yet.";
  open("submitted");
  await screen.findByText("Account details");
  expect(screen.queryByText("Requested changes")).not.toBeInTheDocument();
  expect(screen.queryByText(record.note, { exact: false })).toBeNull();
});

it("repeats the seller-visible reason with the status", async () => {
  record.note = "Add your current rank.";
  open("needs_information");
  expect(
    await screen.findByText("Reason given: Add your current rank."),
  ).toBeVisible();
});

it.each([
  ["submitted", false],
  ["accepted", true],
] as const)(
  "marks the page as moving money only once a sale is accepted: %s (#862)",
  async (state, money) => {
    open(state);
    await screen.findByText("Account details");
    expect(movesMoney()).toBe(money);
  },
);

it.each([
  ["payout", "payout"],
  ["agreement", "agreement"],
  ["handover", "messages"],
])(
  "brings the card an old ?section=%s link names into view",
  async (link, card) => {
    const seen = vi.fn();
    Element.prototype.scrollIntoView = function (this: Element) {
      seen(this.getAttribute("data-section"));
    };
    offers = [offer({ state: "accepted" })];
    progress = { offer_state: "accepted", listing_state: "sold" };
    open("accepted", `?section=${link}`);
    await waitFor(() => {
      expect(seen).toHaveBeenCalledWith(card);
    });
    expect(document.activeElement).toHaveAttribute("data-section", card);
  },
);

it("says which side acted in each line of the history", async () => {
  open();
  const lines = within(
    (await screen.findByText("Which rank?")).closest("ol") as HTMLElement,
  ).getAllByRole("listitem");
  expect(lines[0]).toHaveTextContent(/Reason given: Which rank\? · Staff/);
  expect(lines[1]).toHaveTextContent(/Seller ·/);
  expect(screen.queryByText(/Unknown/)).not.toBeInTheDocument();
});

it("keeps the inventory filters on the way back to the listing", async () => {
  progress.listing_id = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  const router = open("accepted", "", { inventorySearch: "state=draft" });
  fireEvent.click(await screen.findByRole("link", { name: "Account listing" }));
  await screen.findByText("Listing page");
  expect(router.state.location.state).toMatchObject({
    inventorySearch: "state=draft",
    submissionID: id,
  });
});

it("shows no old status, and the cards below only once their place is known", async () => {
  const answer = vi.mocked(get).getMockImplementation();
  vi.mocked(get).mockImplementation((path, ...rest) =>
    path.endsWith("/selling-progress")
      ? new Promise(() => undefined)
      : (answer?.(path, ...rest) ?? Promise.reject(new Error("Unmocked"))),
  );
  open("accepted");
  expect(
    (await screen.findAllByText("Loading account sale progress"))[0],
  ).toBeVisible();
  expect(screen.queryByText("Seller agreement accepted")).toBeNull();
  expect(screen.queryByText("Submission history")).toBeNull();
  expect(screen.queryByText("Private thread")).toBeNull();
});

it("keeps the messages when it is approved before the progress is in", async () => {
  const answer = vi.mocked(get).getMockImplementation();
  vi.mocked(get).mockImplementation((path, ...rest) =>
    path.endsWith("/selling-progress")
      ? new Promise(() => undefined)
      : (answer?.(path, ...rest) ?? Promise.reject(new Error("Unmocked"))),
  );
  open("submitted");
  const thread = await screen.findByText("Private thread");
  record.submission.state = "approved_pending_terms";
  record.submission.version++;
  fireEvent.click(screen.getByRole("button", { name: "Refresh submission" }));
  expect(
    await screen.findByText("Loading account sale progress"),
  ).toBeVisible();
  expect(thread).toBeVisible();
});

it("still shows the status and the cards below when the progress can't be read", async () => {
  const answer = vi.mocked(get).getMockImplementation();
  vi.mocked(get).mockImplementation((path, ...rest) =>
    path.endsWith("/selling-progress")
      ? Promise.reject(
          Object.assign(new APIError("Unavailable"), { status: 503 }),
        )
      : (answer?.(path, ...rest) ?? Promise.reject(new Error("Unmocked"))),
  );
  open("accepted");
  expect(await screen.findByText("Submission history")).toBeVisible();
  expect(screen.getByText("Seller agreement accepted")).toBeVisible();
  expect(screen.getByText("Private thread")).toBeVisible();
});

it("refreshes the record, its progress and its history with one press", async () => {
  open();
  await screen.findByText("Submitted for review");
  const refresh = screen.getByRole("button", { name: "Refresh submission" });
  vi.mocked(get).mockClear();
  fireEvent.click(refresh);
  await waitFor(() => {
    expect(reads().toSorted()).toEqual([
      `/admin/submissions/${id}`,
      `/admin/submissions/${id}/history?after=0`,
      `/admin/submissions/${id}/offers`,
      `/admin/submissions/${id}/selling-progress`,
    ]);
  });
});

it("hides the details behind one notice while they can't be refreshed (#919)", async () => {
  open();
  await screen.findByText("Private thread");
  const refresh = screen.getByRole("button", { name: "Refresh submission" });
  failure = Object.assign(new APIError("Unavailable"), { status: 503 });
  fireEvent.click(refresh);
  const retry = await screen.findByRole("button", { name: "Try again" });
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(
    screen.getByRole("heading", { name: "Review account submission" }),
  ).toBeVisible();
  expect(retry).toHaveAttribute("data-variant", "secondary");
  expect(screen.getByText("Private thread")).not.toBeVisible();
  // The links to other pages stay; what belongs to the record goes.
  for (const name of ["Finance workspace", "Submission queue"])
    expect(screen.getByRole("link", { name })).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Refresh submission" }),
  ).toBeNull();
  expect(screen.queryByText("Submission connection recovery")).toBeNull();
  failure = undefined;
  fireEvent.click(retry);
  await waitFor(() => {
    expect(screen.getByText("Private thread")).toBeVisible();
  });
});

it("keeps the chat on screen while the record is only read again (#970)", async () => {
  open();
  const chat = await screen.findByText("Private thread");
  expect(chat).toHaveAttribute("data-visible", "true");
  const refresh = screen.getByRole("button", { name: "Refresh submission" });
  const answer = vi.mocked(get).getMockImplementation();
  let finish: (() => void) | undefined;
  vi.mocked(get).mockImplementation((path, ...rest) =>
    path === `/admin/submissions/${id}`
      ? new Promise((resolve, reject) => {
          finish = () => {
            (answer?.(path, ...rest) as Promise<never>).then(resolve, reject);
          };
        })
      : (answer?.(path, ...rest) as never),
  );
  fireEvent.click(refresh);
  await waitFor(() => {
    expect(finish).toBeDefined();
  });
  expect(chat).toHaveAttribute("data-visible", "true");
  failure = Object.assign(new APIError("Unavailable"), { status: 503 });
  await act(async () => {
    finish?.();
    await Promise.resolve();
  });
  await waitFor(() => {
    expect(chat).toHaveAttribute("data-visible", "false");
  });
});

it("clears the page when access changes, with a way back", async () => {
  open();
  await screen.findByText("Private thread");
  act(() => {
    window.dispatchEvent(
      new CustomEvent("boosterplus:session-changed", {
        detail: { portal: "admin" },
      }),
    );
  });
  expect(await screen.findByText("Submission access removed")).toBeVisible();
  expect(screen.queryByText("Private thread")).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Check submission access" }),
  ).toBeVisible();
});

/** The card that says what happens next, in place of the decision. */
const next = async (title: string) => {
  const heading = await screen.findByRole("heading", { level: 2, name: title });
  return within(heading.closest("section") as HTMLElement);
};
const listingID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

it.each([
  ["approved_pending_terms", {}, "Prepare a sale proposal", "Next step"],
  [
    "approved_pending_terms",
    { offer_state: "expired" },
    "Send a new proposal",
    "Next step",
  ],
  [
    "approved_pending_terms",
    { offer_state: "offered" },
    "Waiting for the seller",
    "Right now",
  ],
  ["accepted", {}, "Prepare the public listing", "Next step"],
  [
    "accepted",
    { listing_id: listingID, listing_state: "draft" },
    "Finish and publish the listing",
    "Next step",
  ],
  [
    "accepted",
    { listing_id: listingID, listing_state: "published" },
    "Live in Accounts",
    "Right now",
  ],
  [
    "accepted",
    { listing_id: listingID, listing_state: "reserved" },
    "A buyer is checking out",
    "Right now",
  ],
  [
    "accepted",
    { listing_id: listingID, listing_state: "withdrawn" },
    "This listing is paused",
    "Right now",
  ],
  [
    "accepted",
    { listing_id: listingID, listing_state: "sold" },
    "This account has sold",
    "Right now",
  ],
  [
    "accepted",
    {
      listing_id: listingID,
      listing_state: "sold",
      payout_state: "confirmed",
    },
    "The seller has been paid",
    "Right now",
  ],
] as const)(
  "says what happens next: %s %o → %s",
  async (state, change, title, eyebrow) => {
    progress = change;
    if (progress.offer_state === "offered") offers = [offer()];
    open(state);
    expect((await next(title)).getByText(eyebrow)).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Review decision" }),
    ).not.toBeInTheDocument();
  },
);

it.each([
  ["owner", "wallet_pending", "Seller proceeds await approval"],
  ["owner", "recipient_pending", "Review the historical seller obligation"],
  ["administrator", "verified", "Seller payout is needed before publication"],
] as const)(
  "sends a payment that holds back publication to Seller earnings (%s, %s)",
  async (as, payout_state, title) => {
    role = as;
    progress = {
      arrangement: "buy_first",
      listing_id: listingID,
      listing_state: "draft",
      payout_state,
      blockers: ["seller_payment", "publication"],
    };
    open("accepted");
    const card = await next(title);
    expect(
      card.getByRole("link", { name: "Review in Seller earnings" }),
    ).toHaveAttribute("href", expect.stringContaining("/admin/finance"));
  },
);

it("lists what is left before the account can go live, each with its own tab", async () => {
  progress = {
    listing_id: listingID,
    listing_state: "draft",
    blockers: ["handover", "listing_images", "listing_terms"],
  };
  open("accepted");
  const card = await next("Finish and publish the listing");
  expect(
    card
      .getAllByRole("listitem")
      .map((item) => within(item).getByRole("link").getAttribute("href")),
  ).toEqual([
    `/admin/accounts/${listingID}?section=images`,
    `/admin/accounts/${listingID}?section=terms`,
  ]);
  // Below 768 the same list reads, but does not open an editor.
  for (const link of card.getAllByRole("link"))
    expect(link.closest("[data-edit-entry]")).not.toBeNull();
});

it("closes a rejected submission with its reason and no action", async () => {
  record.note = "The screenshots don't match.";
  open("rejected");
  const card = await next("This account sale is closed");
  expect(card.getByText(/Reason given:/)).toHaveTextContent(
    "The screenshots don't match.",
  );
  expect(card.queryByRole("button")).toBeNull();
  expect(card.queryByRole("link")).toBeNull();
});

it("offers the proposal form only to those who may send one", async () => {
  role = "support";
  open("approved_pending_terms");
  await next("Prepare a sale proposal");
  expect(
    screen.queryByRole("button", { name: "Propose exact seller terms" }),
  ).toBeNull();
  expect(
    screen.queryByRole("link", { name: "Prepare sale proposal" }),
  ).toBeNull();
});

it("replaces the form with the sent terms, and says so in a focused note", async () => {
  open("approved_pending_terms");
  const use = await screen.findByRole("button", {
    name: "Use approved consignment terms",
  });
  await waitFor(() => {
    expect(use).toBeEnabled();
  });
  fireEvent.click(use);
  fireEvent.change(screen.getByLabelText("USD base price"), {
    target: { value: "240" },
  });
  vi.mocked(post).mockImplementation(() => {
    offers = [offer()];
    progress = { offer_state: "offered", offer_id: "offer" };
    return Promise.resolve(offer());
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Propose exact seller terms" }),
  );
  const note = await screen.findByText(
    "Terms sent. The seller reviews the net wallet credit and terms before accepting.",
  );
  await waitFor(() => {
    expect(note.closest('[tabindex="-1"]')).toHaveFocus();
  });
  expect(
    await screen.findByRole("heading", { name: "Seller agreement" }),
  ).toBeVisible();
  await next("Waiting for the seller");
  expect(
    screen.queryByRole("button", { name: "Propose exact seller terms" }),
  ).toBeNull();
  // The seller answers: the note is no longer news.
  offers = [offer({ state: "declined" })];
  progress = { offer_state: "declined", offer_id: "offer" };
  window.dispatchEvent(new Event(reconnectedEvent));
  await waitFor(() => {
    expect(screen.queryByText(/^Terms sent\./)).toBeNull();
  });
});

it("treats a proposal past its time as earlier, and lets staff send another", async () => {
  offers = [offer({ expires_at: "2026-12-10T00:00:00Z", state: "expired" })];
  progress = { offer_state: "expired", offer_id: "offer" };
  open("approved_pending_terms");
  const card = await next("Send a new proposal");
  expect(card.getByText(/The last proposal expired on/)).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "Earlier proposals" }),
  ).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Propose exact seller terms" }),
  ).toBeInTheDocument();
});

it("counts a new proposal as sent while progress still tells of the expired one", async () => {
  offers = [
    offer({ id: "new" }),
    offer({ expires_at: "2026-12-10T00:00:00Z", state: "expired" }),
  ];
  progress = { offer_state: "expired", offer_id: "offer" };
  open("approved_pending_terms");
  await next("Waiting for the seller");
  expect(document.body).toHaveTextContent(/Expired 10 Dec/);
  expect(document.body).not.toHaveTextContent(/Expired .*2099/);
  expect(
    screen.queryByRole("button", { name: "Propose exact seller terms" }),
  ).toBeNull();
});

it.each(["accepted", "approved_pending_terms"] as const)(
  "never calls a proposal expired that was accepted a moment ago (%s)",
  async (state) => {
    offers = [offer()];
    progress = { offer_state: "accepted", offer_id: "offer" };
    open(state);
    await next("Prepare the public listing");
    expect(screen.queryByText(/Expired/)).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Propose exact seller terms" }),
    ).toBeNull();
  },
);

it("dates a decline only from the proposal that was declined", async () => {
  offers = [
    offer({ id: "new" }),
    offer({
      id: "old",
      state: "declined",
      ended_at: "2026-11-20T00:00:00Z",
    }),
  ];
  progress = { offer_state: "declined", offer_id: "new" };
  open("approved_pending_terms");
  const card = await next("Send a new proposal");
  expect(card.queryByText(/20 Nov/)).toBeNull();
});

it.each(["submitted", "needs_information"] as const)(
  "lets only the owner take back a proposal on hold (%s)",
  async (state) => {
    offers = [offer({ version: 3 })];
    progress = { offer_state: "offered", offer_id: "offer" };
    open(state);
    const list = await screen.findByRole("region", {
      name: "Earlier proposals",
    });
    const button = within(list).getByRole("button", {
      name: "Withdraw proposal",
    });
    expect(button.closest("[data-edit-entry]")).not.toBeNull();
    expect(button.closest('[data-money-card="true"]')).not.toBeNull();
    fireEvent.click(button);
    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveTextContent(
      "You can send a new one after you approve the review.",
    );
    fireEvent.change(within(dialog).getByLabelText("Decision note"), {
      target: { value: "The account changed." },
    });
    vi.mocked(post).mockImplementation(() => {
      offers = [offer({ version: 4, state: "withdrawn" })];
      progress = { offer_state: "", offer_id: "offer" };
      return Promise.resolve(offers[0]);
    });
    const confirm = dialog.querySelector('[data-variant="destructive"]');
    if (!confirm) throw new Error("Missing confirm");
    fireEvent.click(confirm);
    const note = await screen.findByText("PLAYORA withdrew the proposal");
    await waitFor(() => {
      expect(note.closest('[tabindex="-1"]')).toHaveFocus();
    });
    expect(post).toHaveBeenCalledWith(
      "/admin/seller-offers/offer/withdraw",
      { version: 3, note: "The account changed.", accept: false },
      expect.anything(),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "Withdraw proposal" }),
      ).toBeNull();
    });
    expect(screen.getByText("PLAYORA withdrew the proposal")).toBeVisible();
    cleanup();
    role = "administrator";
    offers = [offer()];
    progress = { offer_state: "offered", offer_id: "offer" };
    open(state);
    await screen.findByText(/On hold/);
    expect(
      screen.queryByRole("button", { name: "Withdraw proposal" }),
    ).toBeNull();
  },
);

it("warns whoever approves that the proposal on hold can be accepted again", async () => {
  const warning =
    "The seller can accept the proposal on hold as soon as you approve.";
  const more =
    " If the terms should change, ask the owner to withdraw the proposal first.";
  for (const [reader, text] of [
    ["owner", warning],
    ["administrator", warning + more],
  ] as const) {
    role = reader;
    offers = [offer()];
    progress = { offer_state: "offered", offer_id: "offer" };
    open("submitted");
    expect(
      (await screen.findByText(warning, { exact: false })).textContent,
    ).toBe(text);
    expect(
      screen.getByRole("button", { name: "Approve review pending terms" }),
    ).toHaveAccessibleDescription(text);
    cleanup();
  }
});

it.each([
  ["it has expired", "submitted", { expires_at: "2026-12-05T00:00:00Z" }],
  ["it was replaced", "submitted", { state: "expired" }],
  ["it was withdrawn", "submitted", { state: "withdrawn" }],
  ["the seller still has to answer", "needs_information", {}],
  ["the review is approved", "approved_pending_terms", {}],
  ["the submission is rejected", "rejected", {}],
] as const)(
  "has no warning about a proposal on hold when %s",
  async (_, state, change) => {
    offers = [offer(change)];
    open(state);
    await screen.findByText("USD 216.00");
    expect(screen.queryByText(/as soon as you approve/)).toBeNull();
    const approve = screen.queryByRole("button", {
      name: "Approve review pending terms",
    });
    if (state === "submitted")
      expect(approve).not.toHaveAccessibleDescription();
    else expect(approve).toBeNull();
  },
);

it("keeps the seller's payout to a summary; staff decide it in Seller earnings", async () => {
  offers = [offer({ state: "accepted" })];
  progress = {
    listing_id: listingID,
    listing_state: "sold",
    payout_state: "verified",
  };
  transfers = [
    {
      id: "transfer",
      state: "verified",
      amount: "216.000000",
      currency: "usd",
      network: "wallet",
      due_at: "2026-12-24T10:00:00Z",
      beneficiary_id: seller,
      seller_agreement: { id: "offer", accepted_at: "", terms },
    },
  ];
  open("accepted");
  const card = within(
    (await screen.findByRole("heading", { name: "Payout" })).closest(
      "section",
    ) as HTMLElement,
  );
  expect(await card.findByText("USD 216.00")).toBeVisible();
  expect(card.getByText("Pending")).toBeVisible();
  expect(
    card.getByText("Due").parentElement?.querySelector("time"),
  ).toHaveAttribute("datetime", "2026-12-24T10:00:00Z");
  expect(card.queryByRole("button")).toBeNull();
  expect(
    card.getByRole("link", { name: "Review in Seller earnings" }),
  ).toBeVisible();
});

it.each([
  ["after the last one expired", true],
  ["with no proposal yet", false],
])("keeps what staff typed when a later read fails, %s", async (_, expired) => {
  if (expired) {
    offers = [offer({ expires_at: "2026-12-10T00:00:00Z" })];
    progress = { offer_state: "expired", offer_id: "offer" };
  }
  open("approved_pending_terms");
  const use = await screen.findByRole("button", {
    name: "Use approved consignment terms",
  });
  await waitFor(() => {
    expect(use).toBeEnabled();
  });
  fireEvent.click(use);
  fireEvent.change(screen.getByLabelText("USD base price"), {
    target: { value: "240" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Change the review decision" }),
  );
  fireEvent.change(screen.getByLabelText("Seller-visible review reason"), {
    target: { value: "Half a rea" },
  });
  const answer = vi.mocked(get).getMockImplementation();
  vi.mocked(get).mockImplementation((path, ...rest) =>
    path.endsWith("/selling-progress") || path.endsWith("/offers")
      ? Promise.reject(
          Object.assign(new APIError("Unavailable"), { status: 503 }),
        )
      : (answer?.(path, ...rest) ?? Promise.reject(new Error("Unmocked"))),
  );
  window.dispatchEvent(new Event(reconnectedEvent));
  expect(
    await screen.findByText(/We could not check the next step/),
  ).toBeVisible();
  expect(screen.getByLabelText("USD base price")).toHaveValue("240");
  expect(screen.getByLabelText("Seller-visible review reason")).toHaveValue(
    "Half a rea",
  );
});

it("shows the rest of the page when one part can't be read, with its own retry", async () => {
  const answer = vi.mocked(get).getMockImplementation();
  vi.mocked(get).mockImplementation((path, ...rest) =>
    path.endsWith("/selling-progress") || path.endsWith("/offers")
      ? Promise.reject(
          Object.assign(new APIError("Unavailable"), { status: 503 }),
        )
      : (answer?.(path, ...rest) ?? Promise.reject(new Error("Unmocked"))),
  );
  open("accepted");
  expect(
    await screen.findByText(/We could not check the next step/),
  ).toBeVisible();
  expect(
    screen.getByText("We couldn’t load the seller agreement."),
  ).toBeVisible();
  expect(screen.getByText("Private thread")).toBeVisible();
});

it("drops the review note once the sale moves on, also after an earlier proposal", async () => {
  offers = [offer({ state: "declined" })];
  progress = { offer_state: "declined", offer_id: "offer" };
  open("submitted");
  fireEvent.change(
    await screen.findByLabelText("Seller-visible review reason"),
    { target: { value: "Approved again." } },
  );
  vi.mocked(post).mockImplementation(() => {
    record.submission.state = "approved_pending_terms";
    return Promise.resolve(structuredClone(record));
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Approve review pending terms" }),
  );
  const note = await waitFor(() => {
    const found = document.querySelector(".submission-result");
    expect(found).toHaveTextContent(/approved/i);
    return found;
  });
  await next("Send a new proposal");
  expect(note).toBeInTheDocument();
  record.submission.state = "withdrawn";
  window.dispatchEvent(new Event(reconnectedEvent));
  await waitFor(() => {
    expect(note).not.toBeInTheDocument();
  });
});

it.each([
  ["needs_information", /On hold/],
  ["submitted", /On hold/],
  ["rejected", /Closed/],
  ["withdrawn", /Closed/],
] as const)(
  "lists an open proposal as earlier while the submission is %s",
  async (state, label) => {
    offers = [offer()];
    progress = { offer_state: "offered", offer_id: "offer" };
    open(state);
    const list = await screen.findByRole("region", {
      name: "Earlier proposals",
    });
    const row = within(list).getByText(label).closest("li");
    if (state === "needs_information" || state === "submitted")
      expect(row).toHaveTextContent(/Sent 2 Dec.* · Expires .*2099/);
    else expect(row).not.toHaveTextContent(/Expire/);
    expect(
      screen.queryByRole("heading", { name: "Seller agreement" }),
    ).toBeNull();
  },
);
