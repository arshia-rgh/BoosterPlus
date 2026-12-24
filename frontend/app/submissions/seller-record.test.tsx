import "../../tests/dialog";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { emptyConfiguration } from "../catalog/model";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { APIError, get, post } from "../identity/api";
import { reconnectedEvent } from "../identity/portal";
import type { Transfer } from "../payments/cases-model";
import type { Offer } from "../resale/model";
import type { Submission } from "./model";
import { SellerRecord } from "./seller-record";
import { saleStage, type SellingProgress } from "./selling-progress";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("./seller-discount", () => ({ default: () => <p>Price card</p> }));

const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const record = (
  state: Submission["submission"]["state"],
  note = "",
): Submission => ({
  submission: {
    id,
    version: 4,
    title: "Mythic account",
    game: "Mobile Legends",
    slug: "mobile-legends",
    state,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-02T00:00:00Z",
  },
  offer: {
    id: "release",
    game_id: "game",
    slug: "mobile-legends",
    version: 1,
    configuration: emptyConfiguration("Mobile Legends"),
    paused: false,
    created_at: "2026-12-01T00:00:00Z",
  },
  answers: {},
  ownership_notes: "",
  ownership_declared: true,
  ownership_statement: "transfer",
  note,
  conversation_id: "thread",
  media: [],
});
const offer = (state: string, change: Partial<Offer> = {}): Offer => ({
  id: `offer-${state}`,
  submission_id: id,
  version: 2,
  state,
  terms: {
    model: "consignment",
    currency: "usd",
    network: "wallet",
    amount: "216.00",
    proceeds_basis: "Proceeds basis text.",
    fees: "Fees text.",
    transfer_requirements: "Transfer text.",
    dispute_terms: "Dispute text.",
    withdrawal_terms: "Withdrawal text.",
    payout_delay_hours: 0,
    payout_deadline_hours: 48,
    commission: {
      version: "account_commission_v1",
      base_minor: "24000",
      fee_minor: "2400",
      net_minor: "21600",
      rate: "1",
      rate_source: "",
      quoted_at: "2026-12-01T00:00:00Z",
      net_amount: "216.00",
    },
  },
  expires_at: "2099-01-01T00:00:00Z",
  accepted_at: state === "accepted" ? "2026-12-03T00:00:00Z" : null,
  control_verified_at: null,
  created_at: "2026-12-02T00:00:00Z",
  ...change,
});
const payout = (state: string): Transfer => ({
  id: "payout",
  case_id: "",
  receipt_id: "",
  order_id: "order",
  kind: "seller_payout",
  currency: "usd",
  network: "wallet",
  amount: "216.00",
  terms: "",
  state,
  issue: "",
  version: 1,
  recipient: { address: "", memo: "" },
  recipient_at: null,
  approved_at: null,
  created_at: "2026-12-04T00:00:00Z",
  updated_at: "2026-12-04T00:00:00Z",
  seller_agreement: {
    id: "offer-accepted",
    accepted_at: "2026-12-03T00:00:00Z",
    terms: offer("accepted").terms,
  },
});

let progress: Partial<SellingProgress>;
let offers: Offer[];
let transfers: Transfer[];
let events: object[];
const reload = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  progress = {};
  offers = [];
  transfers = [];
  events = [];
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.endsWith("/selling-progress")
        ? {
            submission_state: "",
            offer_state: "",
            offer_id: "",
            arrangement: "consignment",
            handover: { state: "missing", locked: false, received_at: null },
            listing_id: "listing",
            listing_state: "",
            payout_state: "",
            blockers: [],
            ...progress,
          }
        : path.endsWith("/offers")
          ? { offers }
          : path.endsWith("/payouts")
            ? { transfers }
            : { events },
    ),
  );
});
function open(
  value: Submission,
  search = "",
  wrap = (page: ReactElement) => page,
) {
  const router = createMemoryRouter(
    [
      {
        path: "*",
        element: (
          <SellerRecord
            value={value}
            back="/sell"
            loading={false}
            suspended={false}
            reload={reload}
          />
        ),
      },
    ],
    { initialEntries: [`/sell/${id}${search}`] },
  );
  render(wrap(<RouterProvider router={router} />));
  return router;
}
const event = (version: number, action: string, message = "") => ({
  version,
  action,
  state: "submitted",
  message,
  actor_role: "seller",
  created_at: "2026-12-05T00:00:00Z",
});

it.each([
  ["draft", {}, "draft"],
  ["submitted", {}, "review"],
  ["needs_information", {}, "changes"],
  ["approved_pending_terms", {}, "approved"],
  ["approved_pending_terms", { offer_state: "withdrawn" }, "approved"],
  ["approved_pending_terms", { offer_state: "offered" }, "open"],
  ["approved_pending_terms", { offer_state: "declined" }, "declined"],
  ["approved_pending_terms", { offer_state: "expired" }, "expired"],
  ["accepted", {}, "preparing"],
  ["accepted", { listing_state: "draft" }, "preparing"],
  ["accepted", { listing_state: "published" }, "live"],
  ["accepted", { listing_state: "unavailable" }, "unavailable"],
  ["accepted", { listing_state: "reserved" }, "reserved"],
  ["accepted", { listing_state: "withdrawn" }, "paused"],
  ["accepted", { listing_state: "sold", payout_state: "verified" }, "sold"],
  ["accepted", { listing_state: "sold", payout_state: "confirmed" }, "paid"],
  ["rejected", {}, "rejected"],
  ["withdrawn", {}, "withdrawn"],
] as const)("reads %s with %o as %s", (state, change, stage) => {
  expect(
    saleStage(state, {
      offer_state: "",
      listing_state: "",
      payout_state: "",
      ...change,
    }),
  ).toBe(stage);
});

it("accepts a proposal only with the tick, at the version that was read", async () => {
  progress = { offer_state: "offered" };
  offers = [offer("offered")];
  vi.mocked(post).mockResolvedValue(offer("accepted"));
  open(record("approved_pending_terms"));
  const accept = await screen.findByRole("button", { name: "Accept proposal" });
  expect(screen.getByText("Withdrawal text.")).toBeInTheDocument();
  expect(screen.getByText("Listing price").nextSibling).toHaveTextContent(
    "USD 240.00",
  );
  expect(
    screen.getByText("Seller commission (10%)").nextSibling,
  ).toHaveTextContent("− USD 24.00");
  expect(
    screen.getByText("You receive when sold").nextSibling,
  ).toHaveTextContent("USD 216.00");
  fireEvent.click(accept);
  expect(screen.getByText("Tick this box to continue.")).toBeVisible();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("checkbox", {
      name: /I accept these terms and USD 216\.00 when my account sells\./,
    }),
  );
  fireEvent.click(accept);
  await waitFor(() => {
    expect(post).toHaveBeenCalledExactlyOnceWith(
      "/seller-offers/offer-offered/accept",
      expect.objectContaining({ version: 2, accept: true, note: "" }),
      expect.anything(),
    );
  });
  await waitFor(() => {
    expect(reload).toHaveBeenCalled();
  });
});

it.each([
  ["without a reason", ""],
  ["with a reason", "The amount is too low."],
])("declines a proposal %s", async (_, note) => {
  progress = { offer_state: "offered" };
  offers = [offer("offered")];
  vi.mocked(post).mockResolvedValue(offer("declined"));
  open(record("approved_pending_terms"));
  fireEvent.click(await screen.findByRole("button", { name: "Decline" }));
  expect(screen.getByRole("alertdialog")).toHaveAccessibleDescription(
    "PLAYORA can send you a new one.",
  );
  if (note)
    fireEvent.change(screen.getByRole("textbox", { name: /Reason/ }), {
      target: { value: note },
    });
  fireEvent.click(screen.getByRole("button", { name: "Decline proposal" }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledExactlyOnceWith(
      "/seller-offers/offer-offered/decline",
      expect.objectContaining({ version: 2, note }),
      expect.anything(),
    );
  });
});

const failing = () => {
  const answer = vi.mocked(get).getMockImplementation();
  vi.mocked(get).mockImplementation((path, ...rest) =>
    path.endsWith("/selling-progress") || path.endsWith("/offers")
      ? Promise.reject(
          Object.assign(new APIError("Unavailable"), { status: 503 }),
        )
      : (answer?.(path, ...rest) ?? Promise.reject(new Error("Unmocked"))),
  );
  window.dispatchEvent(new Event(reconnectedEvent));
};

it("keeps the tick and a typed reason when a later read fails", async () => {
  progress = { offer_state: "offered" };
  offers = [offer("offered")];
  open(record("approved_pending_terms"));
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Decline" }));
  fireEvent.change(screen.getByRole("textbox", { name: /Reason/ }), {
    target: { value: "Half a rea" },
  });
  failing();
  expect(
    await screen.findByText(/We could not check the next step/),
  ).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: /Reason/ })).toHaveValue(
    "Half a rea",
  );
  expect(screen.getByRole("checkbox", { hidden: true })).toBeChecked();
});

it("moves focus to what follows a declined proposal, whichever read answers first", async () => {
  for (const first of ["/offers", "/selling-progress"]) {
    progress = { offer_state: "offered" };
    offers = [offer("offered")];
    vi.mocked(post).mockResolvedValue(offer("declined"));
    open(record("approved_pending_terms"));
    fireEvent.click(await screen.findByRole("button", { name: "Decline" }));
    const answer = vi.mocked(get).getMockImplementation();
    let release = () => {
      /* set below */
    };
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    progress = { offer_state: "declined", offer_id: "offer-offered" };
    offers = [
      offer("declined", {
        id: "offer-offered",
        ended_at: "2026-12-04T00:00:00Z",
      }),
    ];
    vi.mocked(get).mockImplementation(async (path, ...rest) => {
      if (!path.endsWith(first)) await held;
      return answer?.(path, ...rest);
    });
    fireEvent.click(screen.getByRole("button", { name: "Decline proposal" }));
    const heading = await screen.findByText("You declined the proposal");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.queryByText("The proposal has expired")).toBeNull();
    // Nor does its row, until the read that says how it ended.
    expect(screen.queryByText(/Expired/)).toBeNull();
    expect(heading.closest("section")).toHaveFocus();
    release();
    await screen.findByText("No agreement yet.");
    if (answer) vi.mocked(get).mockImplementation(answer);
    cleanup();
  }
});

it.each([
  ["declined", "offer-declined"],
  ["expired", "offer-expired"],
  ["", ""],
])(
  "offers a new proposal while progress still tells of the last one (%s)",
  async (offer_state, offer_id) => {
    progress = { offer_state, offer_id };
    offers = [offer("offered"), offer("declined")];
    open(record("approved_pending_terms"));
    expect(
      await screen.findByRole("button", { name: "Accept proposal" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Earlier proposals (1)" }),
    ).toBeVisible();
    expect(screen.queryByText(/Expired/)).toBeNull();
  },
);

it.each(["accepted", "approved_pending_terms"] as const)(
  "never calls a proposal expired that was accepted a moment ago (%s)",
  async (state) => {
    progress = { offer_state: "accepted", offer_id: "offer-offered" };
    offers = [offer("offered")];
    open(record(state));
    expect(
      await screen.findByText("PLAYORA is preparing your listing"),
    ).toBeVisible();
    expect(screen.queryByText(/Earlier proposals/)).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Accept proposal" }),
    ).toBeNull();
  },
);

it("never calls a proposal it has not read yet expired", async () => {
  progress = { offer_state: "offered" };
  offers = [];
  open(record("approved_pending_terms"));
  expect(
    await screen.findByText("Your account review is approved"),
  ).toBeVisible();
  expect(screen.queryByText("The proposal has expired")).toBeNull();
});

it("never calls an accepted proposal expired while its progress is read again", async () => {
  progress = { offer_state: "offered" };
  offers = [offer("accepted")];
  open(record("approved_pending_terms"));
  expect(
    await screen.findByText("PLAYORA is preparing your listing"),
  ).toBeVisible();
  expect(screen.queryByText("The proposal has expired")).toBeNull();
});

it("offers the current proposal when the one on screen changed", async () => {
  progress = { offer_state: "offered" };
  offers = [offer("offered")];
  const conflict = new APIError("Changed");
  conflict.status = 409;
  vi.mocked(post).mockRejectedValue(conflict);
  open(record("approved_pending_terms"));
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Accept proposal" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Load the current proposal" }),
  );
  expect(reload).toHaveBeenCalled();
});

it("stops offering a proposal whose time has passed", async () => {
  progress = { offer_state: "offered" };
  offers = [offer("offered", { expires_at: "2026-12-03T00:00:00Z" })];
  open(record("approved_pending_terms"));
  expect(await screen.findByText("The proposal has expired")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Accept proposal" })).toBeNull();
});

it("lists earlier proposals with how each one ended", async () => {
  progress = { offer_state: "declined" };
  offers = [
    offer("declined", {
      ended_at: "2026-12-04T00:00:00Z",
      ended_note: "The amount is too low.",
    }),
  ];
  open(record("approved_pending_terms"));
  expect(await screen.findByText("You declined the proposal")).toBeVisible();
  expect(screen.getByText("No agreement yet.")).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Earlier proposals (1)" }),
  );
  expect(screen.getByText("The amount is too low.").tagName).toBe("BDI");
});

it.each([
  "needs_information",
  "submitted",
  "rejected",
  "withdrawn",
  "approved_pending_terms",
] as const)(
  "says a proposal closed with its submission's next step, now %s",
  async (state) => {
    progress = { offer_state: "closed" };
    offers = [offer("closed")];
    open(record(state));
    fireEvent.click(
      await screen.findByRole("button", { name: "Earlier proposals (1)" }),
    );
    const row = screen.getByText(/· Closed/).closest("li");
    // Only the day it was sent: no end date, and nobody "withdrew" it.
    expect(row).toHaveTextContent(/Sent 2 Dec[^·]*Read full terms/);
    expect(
      screen.queryByRole("button", { name: "Accept proposal" }),
    ).toBeNull();
  },
);

it("tells in the history that a proposal closed, and why, in the reader's language", async () => {
  progress = { offer_state: "closed" };
  offers = [offer("closed")];
  const closing = (version: number, role: string, note: string) => ({
    version,
    action: "offer_closed",
    role,
    note,
    created_at: "2026-12-04T00:00:00Z",
  });
  const written = [
    [
      "staff",
      "PLAYORA asked for more information, so this offer closed.",
      "closedInformation",
    ],
    [
      "staff",
      "PLAYORA rejected the submission, so this offer closed.",
      "closedRejected",
    ],
    [
      "seller",
      "The seller withdrew the submission, so this offer closed.",
      "closedWithdrawn",
    ],
  ] as const;
  events = written.map(([role, note], at) => closing(at + 2, role, note));
  const read = async (list: string, terms: string) => {
    fireEvent.click(await screen.findByRole("button", { name: list }));
    fireEvent.click(screen.getByRole("button", { name: terms }));
  };
  open(record("needs_information"));
  await read("Earlier proposals (1)", "Read full terms");
  expect(await screen.findAllByText(/^Offer closed · Staff ·/)).toHaveLength(2);
  expect(screen.getByText(/^Offer closed · Seller ·/)).toBeVisible();
  for (const [, note] of written) expect(screen.getByText(note)).toBeVisible();
  cleanup();
  const resources = await loadResources("ar", ["resale", "submissions"]);
  const { offerHistory } = resources["ar"]?.["resale"] as {
    offerHistory: Record<string, string>;
  };
  const arabic = new Map(Object.entries(offerHistory));
  open(record("needs_information"), "", (page) => (
    <I18nProvider locale="ar" resources={resources}>
      {page}
    </I18nProvider>
  ));
  const buttons = await screen.findAllByRole("button", { expanded: false });
  for (const button of buttons) fireEvent.click(button);
  for (const button of screen.getAllByRole("button", { expanded: false }))
    fireEvent.click(button);
  for (const [, note, key] of written) {
    expect(await screen.findByText(arabic.get(key) ?? "missing")).toBeVisible();
    expect(screen.queryByText(note)).toBeNull();
  }
});

it.each(["needs_information", "submitted"] as const)(
  "never says on hold for one an earlier release left open (%s)",
  async (state) => {
    progress = { offer_state: "offered" };
    offers = [offer("offered")];
    open(record(state));
    fireEvent.click(
      await screen.findByRole("button", { name: "Earlier proposals (1)" }),
    );
    expect(screen.getByText(/· Closed/).closest("li")).not.toHaveTextContent(
      /Expire/,
    );
    cleanup();
    offers = [offer("offered", { expires_at: "2026-12-05T00:00:00Z" })];
    open(record(state));
    fireEvent.click(
      await screen.findByRole("button", { name: "Earlier proposals (1)" }),
    );
    expect(screen.getAllByText(/Expired/)[0]).toBeVisible();
  },
);

it.each(["rejected", "withdrawn"] as const)(
  "closes an open proposal for good when the submission is %s",
  async (state) => {
    progress = { offer_state: "offered" };
    const closed = record(state);
    closed.submission.updated_at = "2026-12-04T00:00:00Z";
    // The second one had run out before that.
    offers = [
      offer("offered", { expires_at: "2026-12-05T00:00:00Z" }),
      offer("expired", { expires_at: "2026-12-03T00:00:00Z" }),
    ];
    open(closed);
    fireEvent.click(
      await screen.findByRole("button", { name: "Earlier proposals (2)" }),
    );
    const row = screen.getByText(/· Closed/).closest("li");
    expect(row).not.toHaveTextContent(/Expire/);
    expect(row?.nextElementSibling).toHaveTextContent(/· Expired/);
    expect(screen.queryByText("No agreement yet.")).toBeNull();
  },
);

it("shows the accepted terms and price while the account is live", async () => {
  progress = { offer_state: "accepted", listing_state: "published" };
  offers = [offer("accepted")];
  open(record("accepted"));
  expect(
    await screen.findByRole("link", { name: "View listing" }),
  ).toHaveAttribute("href", "/accounts/listing");
  expect(screen.getByText("Price card")).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Withdraw submission" }),
  ).toBeNull();
  expect(screen.queryByRole("heading", { name: "Payout" })).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Read the accepted terms" }),
  );
  expect(screen.getByText("Dispute text.")).toBeVisible();
});

it("shows a sold account's pending payout, with a date only when the server gives one", async () => {
  progress = {
    offer_state: "accepted",
    listing_state: "sold",
    payout_state: "verified",
  };
  offers = [offer("accepted")];
  transfers = [payout("verified")];
  open(record("accepted"));
  expect(await screen.findByText("Pending")).toBeVisible();
  // A discount can lower the payout, so the agreement states its own amount.
  expect(screen.getByText("Agreed amount")).toBeVisible();
  expect(screen.getByText("Your account has sold")).toBeVisible();
  expect(screen.queryByText("Can be credited from")).toBeNull();
  expect(screen.queryByText("Receipt")).toBeNull();
  cleanup();
  // The first moment staff may credit it, never a promised date.
  transfers = [{ ...payout("verified"), due_at: "2026-12-24T10:00:00Z" }];
  open(record("accepted"));
  const from = await screen.findByText("Can be credited from");
  // The server's own time; LocalTime writes it in the reader's zone.
  expect(from.nextElementSibling?.querySelector("time")).toHaveAttribute(
    "datetime",
    "2026-12-24T10:00:00Z",
  );
});

it.each([
  ["en", "Asia/Tokyo", "Can be credited from", /24.*19:00/],
  ["ar", "America/New_York", "يمكن إضافتها ابتداءً من", /24.*05:00/],
] as const)(
  "gives the server's eligible time in %s in the reader's own zone, %s",
  async (locale, zone, label, clock) => {
    const reader = vi
      .spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions")
      .mockReturnValue({
        ...new Intl.DateTimeFormat("en").resolvedOptions(),
        timeZone: zone,
      });
    try {
      const resources = await loadResources(locale, ["submissions", "resale"]);
      progress = {
        offer_state: "accepted",
        listing_state: "sold",
        payout_state: "verified",
      };
      offers = [offer("accepted")];
      transfers = [{ ...payout("verified"), due_at: "2026-12-24T10:00:00Z" }];
      open(record("accepted"), "", (page) => (
        <I18nProvider locale={locale} resources={resources}>
          {page}
        </I18nProvider>
      ));
      expect(
        (await screen.findByText(label)).nextElementSibling,
      ).toHaveTextContent(clock);
    } finally {
      reader.mockRestore();
    }
  },
);

it("shows the seller why staff withdrew a proposal", async () => {
  progress = { offer_state: "" };
  offers = [
    offer("withdrawn", {
      ended_at: "2026-12-04T00:00:00Z",
      ended_note: "We need to change the price.",
    }),
  ];
  open(record("approved_pending_terms"));
  fireEvent.click(
    await screen.findByRole("button", { name: "Earlier proposals (1)" }),
  );
  expect(screen.getByText("We need to change the price.")).toBeVisible();
});

it("shows a credited payout with its receipt, and nothing left to do", async () => {
  progress = {
    offer_state: "accepted",
    listing_state: "sold",
    payout_state: "confirmed",
  };
  offers = [offer("accepted")];
  transfers = [
    {
      ...payout("confirmed"),
      wallet_credit: {
        entry_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
        amount_minor: "21600",
        cash_minor: "21600",
        promo_minor: "0",
      },
    },
  ];
  events = [event(9, "seller_payout_confirmed")];
  open(record("accepted"));
  expect(await screen.findByText("You received")).toBeVisible();
  expect(screen.getByText(/PLAYORA credited it on/)).toBeVisible();
  expect(screen.getByRole("link", { name: "eeeeeeee" })).toHaveAttribute(
    "href",
    "/account/wallet?entry=eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
  );
  // Every step is done: none is current.
  expect(
    screen.getAllByRole("listitem").filter((li) => li.ariaCurrent === "step"),
  ).toHaveLength(0);
});

it("reads notes made only of spaces as not provided", async () => {
  open({ ...record("submitted"), ownership_notes: "   " });
  const notes = await screen.findByRole("heading", { name: "Seller notes" });
  expect(notes.closest("section")).toHaveTextContent("Not provided");
});

it("puts the sent files one heading level under the card", async () => {
  open(record("submitted"), "?section=details");
  expect(
    await screen.findByRole("heading", { name: "Photos & video", level: 3 }),
  ).toBeVisible();
});

it("withdraws a submission after asking", async () => {
  vi.mocked(post).mockResolvedValue(record("withdrawn"));
  open(record("submitted"));
  fireEvent.click(
    await screen.findByRole("button", { name: "Withdraw submission" }),
  );
  const dialog = screen.getByRole("alertdialog", {
    name: "Withdraw this submission?",
  });
  expect(dialog).toHaveAccessibleDescription(
    "This removes the account from review. Its history and messages stay here.",
  );
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getAllByRole("button", { name: "Withdraw submission" }).at(-1) ??
      dialog,
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledExactlyOnceWith(
      `/submissions/${id}/withdraw`,
      { version: 4, note: "" },
      expect.anything(),
    );
  });
  await waitFor(() => {
    expect(reload).toHaveBeenCalled();
  });
});

it("gives a closed sale its reason and no way to act", async () => {
  open(record("rejected", "We can’t confirm the first owner."));
  expect(await screen.findByText("This account sale is closed")).toBeVisible();
  expect(screen.getByText("We can’t confirm the first owner.")).toBeVisible();
  expect(screen.queryByRole("list", { name: "Sale stages" })).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Withdraw submission" }),
  ).toBeNull();
});

it("tells the seller's activity in their words, newest first", async () => {
  events = [
    event(1, "created"),
    event(2, "submit"),
    event(3, "clarify", "Add your current rank."),
    event(4, "offer_proposed", "Internal wording."),
    event(5, "offer_decline"),
    event(
      6,
      "seller_payout_updated",
      "Staff approved your net seller proceeds. The credit is available in your wallet.",
    ),
  ];
  open(record("submitted"));
  await screen.findByText("Proposal sent");
  const rows = [...document.querySelectorAll(".submission-history li")].map(
    (row) => row.firstElementChild?.textContent,
  );
  expect(rows).toEqual([
    "Payout credited",
    "You declined the proposal",
    "Proposal sent",
    "More information requested",
    "Submitted for review",
    "Draft created",
  ]);
  expect(screen.getByText("Add your current rank.")).toBeVisible();
  expect(screen.queryByText("Internal wording.")).toBeNull();
});
