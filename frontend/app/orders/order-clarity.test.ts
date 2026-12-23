import { describe, expect, it } from "vitest";
import type { Blocker, Work } from "../fulfillment/model";
import {
  orderClarity,
  resumeNeeds,
  shortDateTime,
  startBlock,
  type Clarity,
  type ClarityOrder,
  type Role,
} from "./order-clarity";

const work = (changes: Partial<Work> = {}): Work => ({
  coordination_id: "thread",
  coordination_shared: true,
  order_id: "order",
  order_version: 1,
  access_version: 1,
  version: 1,
  game: "MLBB",
  service: "Rank boost",
  state: "queued",
  mode: "account",
  secret_hours: 24,
  alias: "Alex",
  progress: 40,
  completion_pending: false,
  note: "The note.",
  estimated_start: null,
  estimated_finish: null,
  forecast_review: false,
  shared: [],
  updated_at: "2026-11-06T00:00:00Z",
  earnings_id: "pay",
  ...changes,
});
const order = (changes: Partial<ClarityOrder> = {}): ClarityOrder => ({
  id: "order",
  kind: "custom",
  state: "queued",
  slug: "mlbb",
  paid: true,
  ...changes,
});
const readiness = (...blockers: Blocker[]) => ({
  ready: !blockers.length,
  requirement: blockers[0]?.requirement ?? "ready",
  checked_at: "2026-11-06T00:00:00Z",
  blockers,
});

type Row = [
  chip: Clarity["chip"],
  headline: string,
  reason: string,
  button: string | null,
];
function check(actual: Clarity, [chip, headline, reason, button]: Row) {
  expect(actual.chip).toBe(chip);
  expect(actual.headline).toBe(headline);
  expect(actual.reason).toBe(reason);
  expect(actual.action?.label ?? null).toBe(button);
}
interface Case {
  name: string;
  role: Role;
  order?: ClarityOrder;
  work?: Work | null;
  blockers?: Blocker[];
  row: Row;
}
const expires = "2026-11-08T10:00:00Z";
const before = (state: string, extra: Partial<ClarityOrder> = {}) =>
  order({ state, paid: false, ...extra });
const hold = {
  action: "hold",
  note: "The note.",
  by_kind: "support",
  by_label: "Sam",
  at: "2026-11-06T00:00:00Z",
} as const;
const sentBack = { ...hold, action: "return_completion" };
const reassigned = { ...hold, action: "reassigned" };

/** Each entry is one cell of the agreed wording tables. */
const normalStates: Case[] = [
  // Submitted
  {
    name: "submitted",
    role: "customer",
    order: before("submitted"),
    row: [
      "PLAYORA's turn",
      "We're reviewing your request.",
      "We'll send a price or ask a question.",
      "Open messages",
    ],
  },
  {
    name: "submitted",
    role: "admin",
    order: before("submitted"),
    row: [
      "Your turn",
      "New request to price.",
      "The customer is waiting.",
      "Prepare quote",
    ],
  },
  // Needs information
  {
    name: "needs information",
    role: "customer",
    order: before("needs_information", { note: "Which server?" }),
    row: [
      "Your turn",
      "We need more from you.",
      "Which server?",
      "Update your request",
    ],
  },
  {
    name: "needs information",
    role: "admin",
    order: before("needs_information"),
    row: [
      "Customer's turn",
      "Waiting for the customer to update their request.",
      "",
      "Message customer",
    ],
  },
  // Quoted
  {
    name: "quoted",
    role: "customer",
    order: before("quoted", { quote_expires_at: expires }),
    row: [
      "Your turn",
      "Your price is ready.",
      `Accept it before ${shortDateTime(expires)}.`,
      "Review price",
    ],
  },
  {
    name: "quoted",
    role: "admin",
    order: before("quoted", { quote_expires_at: expires }),
    row: [
      "Customer's turn",
      "Price sent.",
      `It expires ${shortDateTime(expires)}.`,
      "Message customer",
    ],
  },
  // Awaiting payment
  {
    name: "awaiting payment",
    role: "customer",
    order: before("awaiting_payment"),
    row: [
      "Your turn",
      "Pay to start your order.",
      "Work begins after payment.",
      "Pay now",
    ],
  },
  {
    name: "awaiting payment",
    role: "admin",
    order: before("awaiting_payment"),
    row: [
      "Customer's turn",
      // R-092: staff words; nothing is asked of staff yet.
      "Nothing to do until the customer pays.",
      "",
      "Check payment",
    ],
  },
  // Paid, no booster
  {
    name: "paid, no booster",
    role: "customer",
    order: order({ detail_fields: ["MLBB User ID", "Zone ID"] }),
    work: null,
    row: [
      "PLAYORA's turn",
      "Paid. We're choosing your booster.",
      "Once a booster is assigned, we'll ask for your MLBB User ID and Zone ID.",
      "Open messages",
    ],
  },
  {
    name: "paid, no booster",
    role: "admin",
    work: null,
    row: [
      "Your turn",
      "Paid. Choose a booster.",
      "Nobody is working on this yet.",
      "Choose booster",
    ],
  },
  // Ready to start
  {
    name: "ready to start",
    role: "customer",
    work: work({ next: { code: "none" } }),
    row: [
      "PLAYORA's turn",
      "We're getting your booster ready.",
      "Nothing needed from you.",
      "Message booster",
    ],
  },
  {
    name: "ready to start",
    role: "booster",
    work: work(),
    blockers: [],
    row: [
      "Your turn",
      "Ready to start.",
      "Everything you need is in place.",
      "Start work",
    ],
  },
  {
    name: "ready to start",
    role: "admin",
    work: work(),
    blockers: [],
    row: [
      "Booster's turn",
      "Ready.",
      "Waiting for Alex to start.",
      "Message booster",
    ],
  },
  // In progress
  {
    name: "in progress",
    role: "customer",
    work: work({ state: "in_progress", next: { code: "team_working" } }),
    row: [
      "Booster's turn",
      "Alex is working on your order: 40%.",
      "Updates appear here.",
      "Open messages",
    ],
  },
  {
    name: "in progress",
    role: "booster",
    work: work({ state: "in_progress" }),
    blockers: [],
    row: [
      "Your turn",
      // R-092: the percentage is the record's progress bar, not the line.
      "You're working on this.",
      "Keep the customer updated.",
      "Update progress",
    ],
  },
  {
    name: "in progress",
    role: "admin",
    work: work({ state: "in_progress" }),
    blockers: [],
    row: [
      "Booster's turn",
      "Alex is working: 40%.",
      "Nothing needed now.",
      "See activity",
    ],
  },
  // Finished, awaiting approval
  {
    name: "awaiting approval",
    role: "customer",
    work: work({ state: "in_progress", completion_pending: true }),
    row: [
      "PLAYORA's turn",
      "Alex says it's finished.",
      "We're checking the work.",
      "See proof",
    ],
  },
  {
    name: "awaiting approval",
    role: "booster",
    work: work({ state: "in_progress", completion_pending: true }),
    row: [
      "PLAYORA's turn",
      "Sent for approval.",
      "We'll tell you if anything else is needed.",
      "See proof",
    ],
  },
  {
    name: "awaiting approval",
    role: "admin",
    work: work({ state: "in_progress", completion_pending: true }),
    row: [
      "Your turn",
      "Check the finished work, then approve or send it back.",
      "",
      "Review work",
    ],
  },
  // Sent back
  {
    name: "sent back",
    role: "customer",
    work: work({
      state: "in_progress",
      last_change: sentBack,
      next: { code: "team_working" },
    }),
    row: [
      "Booster's turn",
      "We asked Alex to finish more work.",
      "The note.",
      "Open messages",
    ],
  },
  {
    name: "sent back",
    role: "booster",
    work: work({ state: "in_progress", last_change: sentBack }),
    blockers: [],
    row: ["Your turn", "More work is needed.", "The note.", "Update progress"],
  },
  {
    name: "sent back",
    role: "admin",
    work: work({ state: "in_progress", last_change: sentBack }),
    blockers: [],
    row: [
      "Booster's turn",
      "Sent back to Alex.",
      "The note.",
      "Message booster",
    ],
  },
  // Paused, nothing stopping resume
  {
    name: "paused",
    role: "customer",
    work: work({ state: "on_hold", next: { code: "team_working" } }),
    row: [
      "Paused",
      "Your order is paused.",
      "Reason: The note. If this asks you for something, reply in Messages.",
      "Message us",
    ],
  },
  {
    name: "paused",
    role: "booster",
    work: work({ state: "on_hold" }),
    blockers: [],
    row: [
      "Your turn",
      "On hold.",
      "Reason: The note. When you're ready, resume.",
      "Resume work",
    ],
  },
  {
    name: "paused",
    role: "admin",
    work: work({ state: "on_hold", last_change: hold }),
    blockers: [],
    row: ["Paused", "On hold by Sam.", "Reason: The note.", "Resume work"],
  },
  // Booster changed
  {
    name: "booster changed, form sent",
    role: "customer",
    work: work({
      state: "on_hold",
      last_change: reassigned,
      next: { code: "complete_access_form", form_id: "form" },
    }),
    row: [
      "Your turn",
      "Your booster changed.",
      "Change your game password now, then share the new sign-in using the private form.",
      "Share sign-in",
    ],
  },
  {
    name: "booster changed",
    role: "customer",
    work: work({
      state: "on_hold",
      last_change: reassigned,
      next: { code: "await_access_form" },
    }),
    row: [
      "Your turn",
      "Your booster changed.",
      "Change your game password now. We'll send a private form for the new sign-in; don't send it in chat.",
      null,
    ],
  },
  {
    name: "booster changed",
    role: "admin",
    work: work({ state: "on_hold", last_change: reassigned }),
    blockers: [{ requirement: "game_access", state: "no_form" }],
    row: [
      "Your turn",
      "Booster changed.",
      "New sign-in is needed from the customer.",
      "Send sign-in form",
    ],
  },
  // Completed
  {
    name: "completed, pay released",
    role: "booster",
    work: work({ state: "completed", pay_released: true }),
    row: ["Finished", "Approved.", "Your pay has been released.", null],
  },
  {
    name: "completed, pay released",
    role: "admin",
    order: order({ state: "completed" }),
    work: work({ state: "completed", pay_released: true }),
    row: [
      "Finished",
      "Approved.",
      "The booster's pay has been released.",
      null,
    ],
  },
  {
    name: "completed",
    role: "customer",
    order: order({ state: "completed" }),
    work: work({ state: "completed" }),
    row: [
      "Finished",
      "Your order is finished.",
      "See the proof and leave a review.",
      "Leave a review",
    ],
  },
  {
    name: "completed",
    role: "booster",
    work: work({ state: "completed" }),
    row: [
      "Finished",
      "Approved.",
      "Your pay is released separately.",
      "See earnings",
    ],
  },
  {
    name: "completed",
    role: "admin",
    order: order({ state: "completed" }),
    work: work({ state: "completed" }),
    row: [
      "Finished",
      "Approved.",
      "The booster's pay still needs releasing.",
      "Review pay",
    ],
  },
  // Cancelled
  {
    name: "cancelled",
    role: "customer",
    order: order({ state: "cancelled", note: "Too slow." }),
    work: null,
    row: [
      "Closed",
      "This order was cancelled.",
      "Reason: Too slow. Refund updates are under Help.",
      "Open Help",
    ],
  },
  {
    name: "cancelled",
    role: "booster",
    work: work({ state: "cancelled" }),
    row: ["Closed", "This job was cancelled.", "No more work is needed.", null],
  },
  {
    name: "cancelled",
    role: "admin",
    order: order({ state: "cancelled", note: "Too slow.", note_by: "Sam" }),
    work: null,
    row: ["Closed", "Cancelled by Sam.", "Reason: Too slow.", "See activity"],
  },
  // Rejected
  {
    name: "rejected",
    role: "customer",
    order: before("rejected", { note: "Unsupported." }),
    row: [
      "Closed",
      "We can't take this request.",
      "Reason: Unsupported.",
      "Start a new request",
    ],
  },
  {
    name: "rejected",
    role: "admin",
    order: before("rejected", { note: "Unsupported.", note_by: "Sam" }),
    row: ["Closed", "Declined by Sam.", "Reason: Unsupported.", null],
  },
  // Expired
  {
    name: "expired",
    role: "customer",
    order: before("expired"),
    row: ["Closed", "This price expired.", "", "Start a new request"],
  },
  {
    name: "expired",
    role: "admin",
    order: before("expired"),
    row: ["Closed", "The customer didn't accept in time.", "", null],
  },
  // Account purchase, in delivery
  {
    name: "account delivery",
    role: "customer",
    order: order({ kind: "account", state: "in_progress" }),
    row: [
      "In progress",
      "Account delivery is in progress.",
      "See Delivery for access updates and your next step.",
      "See delivery",
    ],
  },
  {
    name: "account delivery",
    role: "admin",
    order: order({ kind: "account", state: "queued" }),
    row: [
      "Your turn",
      "Transfer this account to the buyer.",
      "",
      "Open delivery",
    ],
  },
  // Shop purchase, in delivery
  {
    name: "shop delivery",
    role: "customer",
    order: order({
      kind: "shop",
      state: "in_progress",
      shop_resolution: "processing",
    }),
    row: ["PLAYORA's turn", "We're delivering your item.", "", "See delivery"],
  },
  {
    name: "shop delivery",
    role: "admin",
    order: order({ kind: "shop", state: "queued" }),
    row: ["Your turn", "Deliver this item.", "", "Open delivery"],
  },
  // Shop delivery failed
  {
    name: "shop failed",
    role: "customer",
    order: order({
      kind: "shop",
      state: "in_progress",
      shop_resolution: "failed",
    }),
    row: [
      "Closed",
      "We couldn't deliver this item.",
      "The reason and your refund are below.",
      "See details",
    ],
  },
  {
    name: "shop failed",
    role: "admin",
    order: order({
      kind: "shop",
      state: "in_progress",
      shop_resolution: "failed",
    }),
    row: [
      "Closed",
      "Delivery failed.",
      "Check the customer's refund.",
      "Open case",
    ],
  },
];

const blockerRows: Case[] = [
  // Pay not accepted. The customer's view is the only one that hides it.
  {
    name: "pay not accepted",
    role: "customer",
    work: work({ next: { code: "team_working" } }),
    row: [
      "PLAYORA's turn",
      "We're getting your booster ready.",
      "Nothing needed from you.",
      "Message booster",
    ],
  },
  {
    name: "pay not accepted",
    role: "booster",
    work: work(),
    blockers: [{ requirement: "pay_agreement", state: "proposed" }],
    row: ["Your turn", "Accept your pay first.", "", "Review pay"],
  },
  {
    name: "pay not accepted",
    role: "admin",
    work: work(),
    blockers: [{ requirement: "pay_agreement", state: "proposed" }],
    row: [
      "Booster's turn",
      "Alex hasn't accepted the pay yet.",
      "",
      "Message booster",
    ],
  },
  // Pay declined
  {
    name: "pay declined",
    role: "booster",
    work: work(),
    blockers: [
      { requirement: "pay_agreement", state: "declined", reason: "Too low" },
    ],
    row: ["PLAYORA's turn", "You declined this pay.", "We'll follow up.", null],
  },
  {
    name: "pay declined",
    role: "admin",
    work: work(),
    blockers: [
      { requirement: "pay_agreement", state: "declined", reason: "Too low." },
    ],
    row: [
      "Your turn",
      "Declined: Too low.",
      "Propose again or reassign.",
      "Review pay",
    ],
  },
  // Open case
  {
    name: "open case",
    role: "customer",
    work: work({ next: { code: "team_working", case_open: true } }),
    row: [
      "PLAYORA's turn",
      "Work is paused while we look into your help request.",
      "",
      "Open Help",
    ],
  },
  // The banner follows the Help card's turn, with or without a booster.
  ...[null, work({ next: { code: "team_working", case_open: true } })].flatMap(
    (current): Case[] => {
      const label = current ? "with work" : "no booster yet";
      return [
        {
          name: `case decided, ${label}`,
          role: "customer",
          order: order({ case_state: "decided" }),
          work: current,
          row: [
            "Your turn",
            "Read our decision on your help request.",
            "",
            "See decision",
          ],
        },
        {
          name: `case awaits the customer, ${label}`,
          role: "customer",
          order: order({ case_state: "awaiting_customer" }),
          work: current,
          row: [
            "Your turn",
            "We need a reply about your help request.",
            "",
            "Reply",
          ],
        },
        ...["open", "appealed"].map((state): Case => ({
          name: `case ${state}, ${label}`,
          role: "customer",
          order: order({ case_state: state }),
          work: current,
          row: [
            "PLAYORA's turn",
            "Work is paused while we look into your help request.",
            "",
            "Open Help",
          ],
        })),
      ];
    },
  ),
  {
    name: "open case",
    role: "booster",
    work: work(),
    blockers: [{ requirement: "service_hold" }],
    row: [
      "PLAYORA's turn",
      "We're looking into a problem with this order.",
      "We'll update you here.",
      null,
    ],
  },
  {
    name: "open case",
    role: "admin",
    work: work(),
    blockers: [{ requirement: "service_hold" }],
    row: [
      "Your turn",
      "An open case is stopping work.",
      "Close it so work can continue.",
      "Open case",
    ],
  },
  // Player details missing
  {
    name: "details missing",
    role: "customer",
    work: work({
      next: { code: "add_details", fields: ["MLBB User ID", "Zone ID"] },
    }),
    row: [
      "Your turn",
      "Add your MLBB User ID and Zone ID.",
      "Your booster can't start without them.",
      "Add details",
    ],
  },
  {
    name: "details missing on hold",
    role: "customer",
    work: work({
      state: "on_hold",
      next: { code: "add_details", fields: ["Zone ID"] },
    }),
    row: [
      "Your turn",
      "Add your Zone ID.",
      "Your booster can't continue without them.",
      "Add details",
    ],
  },
  {
    name: "details missing",
    role: "booster",
    work: work(),
    blockers: [{ requirement: "details", fields: ["MLBB User ID", "Zone ID"] }],
    row: [
      "Customer's turn",
      "Can't start yet: waiting for the customer to add their MLBB User ID and Zone ID.",
      "We've asked them on their order page.",
      "Message customer",
    ],
  },
  {
    name: "details missing on hold",
    role: "booster",
    work: work({ state: "on_hold" }),
    blockers: [{ requirement: "details", fields: ["Zone ID"] }],
    row: [
      "Customer's turn",
      "Can't resume yet: waiting for the customer to add their Zone ID.",
      "We've asked them on their order page.",
      "Message customer",
    ],
  },
  {
    name: "details missing",
    role: "admin",
    work: work(),
    blockers: [{ requirement: "details", fields: ["MLBB User ID", "Zone ID"] }],
    row: [
      "Customer's turn",
      "Waiting for the customer to add their MLBB User ID and Zone ID.",
      "They've been asked on their order page.",
      "Message customer",
    ],
  },
  // Sign-in, no form sent
  {
    name: "no sign-in form",
    role: "customer",
    work: work({ next: { code: "await_access_form" } }),
    row: ["PLAYORA's turn", "We'll ask for your game sign-in soon.", "", null],
  },
  {
    name: "no sign-in form",
    role: "booster",
    work: work(),
    blockers: [{ requirement: "game_access", state: "no_form" }],
    row: [
      "PLAYORA's turn",
      "No game sign-in yet.",
      "We'll get it from the customer. Please don't ask in chat.",
      null,
    ],
  },
  {
    name: "no sign-in form",
    role: "admin",
    work: work(),
    blockers: [{ requirement: "game_access", state: "no_form" }],
    row: [
      "Your turn",
      "The booster needs game sign-in.",
      "",
      "Send sign-in form",
    ],
  },
  {
    name: "older unbound form",
    role: "admin",
    work: work(),
    blockers: [{ requirement: "game_access", state: "unbound_form" }],
    row: [
      "Your turn",
      "The booster needs game sign-in.",
      "The earlier form doesn't count for this booster, so send a new one.",
      "Send sign-in form",
    ],
  },
  // Sign-in, form sent
  {
    name: "sign-in form sent",
    role: "customer",
    work: work({ next: { code: "complete_access_form", form_id: "form" } }),
    row: [
      "Your turn",
      "Share your game sign-in using the private form.",
      "Never send it as a normal message.",
      "Open form",
    ],
  },
  {
    name: "sign-in form sent",
    role: "booster",
    work: work(),
    blockers: [{ requirement: "game_access", state: "form_sent" }],
    row: [
      "Customer's turn",
      "Waiting for the customer to share sign-in.",
      "",
      null,
    ],
  },
  {
    name: "sign-in form sent",
    role: "admin",
    work: work(),
    blockers: [{ requirement: "game_access", state: "form_sent" }],
    row: [
      "Customer's turn",
      "Form sent.",
      "Waiting for the customer.",
      "Message customer",
    ],
  },
  // Sign-in expired. The server tells customers only await_access_form here.
  {
    name: "sign-in expired",
    role: "booster",
    work: work(),
    blockers: [{ requirement: "game_access", state: "expired" }],
    row: [
      "PLAYORA's turn",
      "The game sign-in expired.",
      "Support needs to request it again. To remind them, use the shared chat; the customer reads it too.",
      "Open the shared chat",
    ],
  },
  {
    name: "sign-in expired",
    role: "admin",
    work: work(),
    blockers: [{ requirement: "game_access", state: "expired" }],
    row: ["Your turn", "The sign-in expired.", "", "Send sign-in form"],
  },
  // No session, none proposed
  {
    name: "no session",
    role: "customer",
    work: work({ mode: "together", next: { code: "propose_session" } }),
    row: [
      "Your turn",
      "Suggest a time to play.",
      "Work starts once a time is confirmed.",
      "Suggest a time",
    ],
  },
  {
    name: "no session",
    role: "booster",
    work: work({ mode: "together" }),
    blockers: [{ requirement: "confirmed_session", state: "none_proposed" }],
    row: [
      "Customer's turn",
      "No play time suggested yet.",
      "Keep your availability up to date.",
      "Set availability",
    ],
  },
  {
    name: "no session",
    role: "admin",
    work: work({ mode: "together" }),
    blockers: [{ requirement: "confirmed_session", state: "none_proposed" }],
    row: [
      "Customer's turn",
      "No play time suggested yet.",
      "",
      "Message customer",
    ],
  },
  // Session proposed, unconfirmed
  {
    name: "session proposed",
    role: "customer",
    work: work({ mode: "together", next: { code: "session_proposed" } }),
    row: [
      "Booster's turn",
      "Alex is confirming your suggested time.",
      "",
      null,
    ],
  },
  {
    name: "session proposed",
    role: "booster",
    work: work({ mode: "together" }),
    blockers: [{ requirement: "confirmed_session", state: "proposed" }],
    row: ["Your turn", "Confirm the suggested time.", "", "Open sessions"],
  },
  {
    name: "session proposed",
    role: "admin",
    work: work({ mode: "together" }),
    blockers: [{ requirement: "confirmed_session", state: "proposed" }],
    row: [
      "Booster's turn",
      "Waiting for Alex to confirm the suggested time.",
      "You can also confirm it.",
      "Open sessions",
    ],
  },
  // Job closed
  {
    name: "job closed",
    role: "booster",
    work: work({ state: "expired" }),
    row: ["Closed", "This job is closed.", "No action is needed.", null],
  },
];

describe.each([
  ["normal states", normalStates],
  ["blockers", blockerRows],
])("%s", (_, rows) => {
  it.each(rows)("$role: $name", (entry) => {
    const current = entry.work === undefined ? null : entry.work;
    const facts = entry.order ?? order({ state: current?.state ?? "queued" });
    check(
      orderClarity(
        entry.role,
        facts,
        current,
        entry.blockers ? readiness(...entry.blockers) : null,
      ),
      entry.row,
    );
  });
});

describe("what the banner leads with", () => {
  it("marks a staff decision's way in, so an admin phone never offers it (round 14, S2)", () => {
    const quote = orderClarity("admin", before("submitted"), null, null);
    expect(quote.action).toEqual({
      label: "Prepare quote",
      section: "quote",
      edit: true,
    });
    // Navigation to a conversation is not a decision.
    const waiting = orderClarity(
      "admin",
      before("needs_information"),
      null,
      null,
    );
    expect(waiting.action?.edit).toBeUndefined();
    // A customer's action is never marked.
    expect(
      orderClarity("customer", before("submitted"), null, null).action?.edit,
    ).toBeUndefined();
  });

  it("points a decided help request to Help even before a booster is assigned", () => {
    // Regression: with no work record the banner said "We're choosing your
    // booster." while the Help card asked the customer to act.
    const said = orderClarity(
      "customer",
      order({ case_state: "decided" }),
      null,
      null,
    );
    expect(said.chip).toBe("Your turn");
    expect(said.action).toEqual({ label: "See decision", section: "help" });
  });
  it("lets a decided help request lead over work's own step", () => {
    const said = orderClarity(
      "customer",
      order({ case_state: "decided" }),
      work({
        next: { code: "add_details", fields: ["Zone ID"], case_open: true },
      }),
      null,
    );
    expect(said.headline).toBe("Read our decision on your help request.");
  });
  it("ignores a closed help request", () => {
    expect(
      orderClarity("customer", order({ case_state: "closed" }), null, null)
        .headline,
    ).toBe("Paid. We're choosing your booster.");
  });
  it("doesn't put a sign-in action ahead of pay after a booster change", () => {
    const said = orderClarity(
      "admin",
      order(),
      work({ state: "on_hold", last_change: reassigned }),
      readiness(
        { requirement: "pay_agreement", state: "proposed" },
        { requirement: "game_access", state: "no_form" },
      ),
    );
    expect(said.headline).toBe("Alex hasn't accepted the pay yet.");
    expect(said.action?.label).toBe("Message booster");
  });
  it("never mentions pay to a customer", () => {
    for (const entry of [...normalStates, ...blockerRows]) {
      if (entry.role !== "customer") continue;
      const said = orderClarity(
        "customer",
        entry.order ?? order({ state: entry.work?.state ?? "queued" }),
        entry.work ?? null,
        null,
      );
      expect(`${said.headline} ${said.reason}`).not.toMatch(/\bpay\b(?! to)/i);
    }
  });
  it("marks blocked states so they carry the champagne edge", () => {
    expect(
      orderClarity(
        "booster",
        order(),
        work(),
        readiness({ requirement: "service_hold" }),
      ).blocked,
    ).toBe(true);
    expect(orderClarity("booster", order(), work(), readiness()).blocked).toBe(
      false,
    );
  });
  it("puts unsettled pay first, then the admin's own task", () => {
    const blockers: Blocker[] = [
      { requirement: "details", fields: ["Zone ID"] },
      { requirement: "game_access", state: "no_form" },
    ];
    expect(
      orderClarity("admin", order(), work(), readiness(...blockers)).headline,
    ).toBe("The booster needs game sign-in.");
    expect(
      orderClarity(
        "admin",
        order(),
        work(),
        readiness(
          { requirement: "pay_agreement", state: "proposed" },
          ...blockers,
        ),
      ).headline,
    ).toBe("Alex hasn't accepted the pay yet.");
  });
  it("links the sign-in button into the shared chat's form dialog", () => {
    const { action } = orderClarity(
      "admin",
      order(),
      work(),
      readiness({ requirement: "game_access", state: "no_form" }),
    );
    expect(action).toMatchObject({
      section: "messages",
      params: { channel: "coordination", form: "game_access" },
    });
  });
  it("sends older orders with no shared chat to the Work tab instead", () => {
    const { action } = orderClarity(
      "admin",
      order(),
      work({ coordination_id: "" }),
      readiness({ requirement: "game_access", state: "no_form" }),
    );
    expect(action?.section).toBe("fulfillment");
  });
  it("asks only for details the service actually needs", () => {
    expect(
      orderClarity("customer", order({ detail_fields: [] }), null, null).reason,
    ).toBe("");
  });
  it("uses work's state when it is fresher than the order's", () => {
    expect(
      orderClarity(
        "customer",
        order({ state: "queued" }),
        work({ state: "completed" }),
        null,
      ).chip,
    ).toBe("Finished");
  });
  it("waits for readiness rather than guessing staff can start", () => {
    expect(orderClarity("booster", order(), work(), null).headline).toBe(
      "Checking what this order needs.",
    );
  });
});

describe("the line under Start and Resume", () => {
  const pay: Blocker = { requirement: "pay_agreement", state: "proposed" };
  it("states the booster sentence and one fix", () => {
    expect(startBlock("booster", [pay], work())).toEqual({
      line: "Can't start yet. Accept your pay first.",
      fix: { label: "Review pay", href: "/booster/earnings/pay" },
    });
  });
  it("does not repeat itself when the sentence already says so", () => {
    expect(
      startBlock(
        "booster",
        [{ requirement: "details", fields: ["Zone ID"] }],
        work({ state: "on_hold" }),
      )?.line,
    ).toBe(
      "Can't resume yet: waiting for the customer to add their Zone ID. We've asked them on their order page.",
    );
  });
  it("points session blockers at Sessions", () => {
    expect(
      startBlock(
        "booster",
        [{ requirement: "confirmed_session", state: "none_proposed" }],
        work({ mode: "together" }),
      )?.fix?.section,
    ).toBe("sessions");
  });
  it("is absent when nothing is in the way", () => {
    expect(startBlock("admin", [], work())).toBeNull();
  });
  it("names what Resume re-checks by mode", () => {
    expect(resumeNeeds({ mode: "account" })).toContain("current game sign-in");
    expect(resumeNeeds({ mode: "together" })).toContain(
      "a confirmed play time",
    );
  });
});

describe("a failed work read (round 11, J1)", () => {
  it("never claims there is no booster when the work read failed", () => {
    const said = orderClarity(
      "customer",
      order({ work_unavailable: true }),
      null,
      null,
    );
    expect(said.headline).toBe("Progress can't load right now.");
    expect(said.headline).not.toMatch(/choosing your booster/);
  });
});

describe("a finished order with a review (round 11, J7)", () => {
  it("never asks for a review that already exists", () => {
    const said = orderClarity(
      "customer",
      order({ state: "completed", reviewed: true }),
      work({ state: "completed" }),
      null,
    );
    expect(said.headline).toBe("Your order is finished.");
    expect(said.action).toBeUndefined();
    expect(JSON.stringify(said)).not.toMatch(/leave a review/i);
  });
  it("asks for nothing when the purchase takes no review", () => {
    const said = orderClarity(
      "customer",
      order({ state: "completed", reviewed: false, reviewable: false }),
      work({ state: "completed" }),
      null,
    );
    expect(said.headline).toBe("Your order is finished.");
    expect(said.action).toBeUndefined();
    expect(JSON.stringify(said)).not.toMatch(/review/i);
  });
  it("still asks when there is none", () => {
    const said = orderClarity(
      "customer",
      order({ state: "completed", reviewed: false }),
      work({ state: "completed" }),
      null,
    );
    expect(said.action?.label).toBe("Leave a review");
    expect(said.action?.href).toMatch(/^\/reviews\/new\?order=./);
  });
});
