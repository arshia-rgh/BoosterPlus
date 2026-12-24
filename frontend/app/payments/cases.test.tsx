import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import type { Detail } from "../orders/model";
import Cases from "./cases";
import "../../tests/dialog";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("./refunds", () => ({
  default: () => null,
  TransferRecord: () => null,
}));
afterEach(() => vi.clearAllMocks());
// These are the only fields consumed by the case section.
const detail = {
  order: { id: "order-0123456789", version: 1, state: "in_progress" },
  contract: { id: "contract" },
} as Detail;
const base = {
  id: "case-one",
  order_id: "order",
  kind: "dispute",
  state: "awaiting_customer",
  version: 2,
  outcome: "",
  appeals: 0,
  appeal_until: null as string | null,
  policy: null,
  created_at: "2026-11-03T10:00:00Z",
  updated_at: "2026-11-03T11:00:00Z",
};
const refund = {
  id: "refund-one",
  case_id: "case-one",
  receipt_id: "receipt",
  order_id: "order",
  kind: "refund",
  currency: "USD",
  network: "wallet",
  amount: "25.00",
  terms: "Full refund to your wallet because work had not started.",
  state: "verified",
  issue: "",
  version: 1,
  recipient: { address: "", memo: "" },
  recipient_at: null,
  approved_at: null,
  created_at: "2026-11-06T13:00:00Z",
  updated_at: "2026-11-06T13:00:00Z",
};
type Reads = Record<string, unknown>;
function serve(reads: Reads) {
  const entries = Object.entries(reads);
  vi.mocked(useResource).mockImplementation((path) => ({
    data: entries.find(([part]) => path.includes(part))?.[1] ?? null,
    loading: false,
    error: null,
    reload: vi.fn(),
  }));
}
const wrap = (node: ReactNode) => <MemoryRouter>{node}</MemoryRouter>;

it("reports a problem with every wrong field inline, focus on the first and no duplicate summary", async () => {
  serve({ "/cases": { cases: [] }, "/refunds": { transfers: [] } });
  render(
    wrap(
      <Cases detail={detail} admin={false} owner={false} changed={vi.fn()} />,
    ),
  );
  expect(screen.getByRole("heading", { name: "Help" })).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Refresh cases and order" }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Report a problem" }));
  const dialog = screen.getByRole("dialog", { name: "Report a problem" });
  expect(dialog).toHaveTextContent("Order order-01");
  expect(dialog).not.toHaveTextContent("order-0123456789");
  expect(dialog).not.toHaveTextContent("Refunds aren’t automatic");
  const reason = within(dialog).getByLabelText("What's wrong?");
  const field = within(dialog).getByLabelText("Tell us what happened");
  expect(field).toHaveAccessibleDescription(/At least 10 characters/);
  fireEvent.change(field, { target: { value: "short" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Send" }));
  await waitFor(() => expect(reason).toHaveFocus());
  expect(reason).toHaveAccessibleDescription("Choose what's wrong.");
  expect(field).toHaveValue("short");
  expect(field).toHaveAttribute("aria-invalid", "true");
  expect(field).toHaveAccessibleDescription(/Write at least 10 characters\./);
  expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});

it("opens a case with the chosen kind and says where replies come", async () => {
  serve({ "/cases": { cases: [] }, "/refunds": { transfers: [] } });
  vi.mocked(post).mockResolvedValue({ ...base, state: "open" });
  render(
    wrap(
      <Cases
        detail={detail}
        admin={false}
        owner={false}
        changed={vi.fn()}
        notifyUpdates={false}
      />,
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Report a problem" }));
  fireEvent.change(screen.getByLabelText("What's wrong?"), {
    target: { value: "cancellation" },
  });
  fireEvent.change(screen.getByLabelText("Tell us what happened"), {
    target: { value: "I no longer need this boost." },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/orders/order-0123456789/cases",
      expect.objectContaining({
        kind: "cancellation",
        note: "I no longer need this boost.",
      }),
      expect.anything(),
    );
  });
  expect(
    await screen.findByText("Case opened. We'll reply here."),
  ).toBeInTheDocument();
});

it("keeps an invalid case report and sends all 2,000 Unicode characters after correction", async () => {
  serve({ "/cases": { cases: [] }, "/refunds": { transfers: [] } });
  vi.mocked(post).mockResolvedValue({ ...base, state: "open" });
  render(
    wrap(
      <Cases detail={detail} admin={false} owner={false} changed={vi.fn()} />,
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Report a problem" }));
  fireEvent.change(screen.getByLabelText("What's wrong?"), {
    target: { value: "dispute" },
  });
  const note = screen.getByLabelText("Tell us what happened");
  const send = screen.getByRole("button", { name: "Send" });
  const limit = "🎮".repeat(2000);
  fireEvent.change(note, { target: { value: "\u0085" + "🎮".repeat(9) } });
  fireEvent.click(send);
  expect(note).toHaveAccessibleDescription(/Write at least 10 characters/);
  fireEvent.change(note, { target: { value: limit + " " } });
  fireEvent.click(send);
  expect(note).toHaveAccessibleDescription(/Use 2,000 characters or fewer/);
  expect(note).toHaveValue(limit + " ");
  expect(note).not.toHaveAttribute("maxlength");
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(note, { target: { value: limit } });
  fireEvent.click(send);
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/orders/order-0123456789/cases",
      expect.objectContaining({ note: limit, kind: "dispute" }),
      expect.anything(),
    );
  });
});

it("prioritizes an active case, shows support's latest message and retains its reply draft across close", () => {
  serve({
    "/cases/case-one": {
      case: base,
      events: [
        {
          id: "event-one",
          version: 2,
          role: "staff",
          action: "reply",
          note: "Please describe the access issue.",
          message_id: "",
          created_at: "2026-11-03T11:00:00Z",
        },
      ],
      next: 0,
    },
    "/cases": { cases: [base] },
    "/refunds": { transfers: [] },
  });
  render(
    wrap(
      <Cases detail={detail} admin={false} owner={false} changed={vi.fn()} />,
    ),
  );
  const card = screen.getByRole("region", { name: "Active service case" });
  expect(card).toHaveTextContent("The work isn't right");
  expect(card).toHaveTextContent("Your turn");
  expect(card).toHaveTextContent("We need a reply from you.");
  expect(card).toHaveTextContent("Please describe the access issue.");
  expect(card).toHaveTextContent("PLAYORA support");
  expect(
    screen.queryByRole("button", { name: "Report a problem" }),
  ).not.toBeInTheDocument();
  const trigger = within(card).getByRole("button", { name: "Reply" });
  trigger.focus();
  fireEvent.click(trigger);
  const dialog = screen.getByRole("dialog", { name: "The work isn't right" });
  expect(dialog).toBeVisible();
  expect(
    within(dialog).getByRole("region", { name: "Updates" }),
  ).toHaveTextContent("PLAYORA support · Replied");
  // The case ID stays in the closed terms disclosure as a reference.
  expect(within(dialog).getByText("case-one")).not.toBeVisible();
  fireEvent.change(within(dialog).getByLabelText("Your reply"), {
    target: { value: "Retain my detailed reply." },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Close form" }));
  expect(trigger).toHaveFocus();
  fireEvent.click(trigger);
  expect(screen.getByLabelText("Your reply")).toHaveValue(
    "Retain my detailed reply.",
  );
  expect(post).not.toHaveBeenCalled();
});

it("shows a decision openly, with refund and deadline, and accepts without a typed note", async () => {
  const until = new Date(Date.now() + 2 * 86400000).toISOString();
  const decided = {
    ...base,
    kind: "cancellation",
    state: "decided",
    outcome: "cancel",
    appeal_until: until,
    appeals: 1,
  };
  serve({
    "/cases/case-one": {
      case: decided,
      events: [
        {
          id: "event-one",
          version: 3,
          role: "staff",
          action: "decide",
          note: "Work had not started, so we cancel and refund in full.",
          message_id: "",
          created_at: "2026-11-06T13:00:00Z",
        },
      ],
      next: 0,
    },
    "/cases": { cases: [decided] },
    "/refunds": { transfers: [refund] },
  });
  vi.mocked(post).mockResolvedValue({ ...decided, state: "closed" });
  const changed = vi.fn();
  render(
    wrap(
      <Cases detail={detail} admin={false} owner={false} changed={changed} />,
    ),
  );
  const card = screen.getByRole("region", { name: "Active service case" });
  expect(card).toHaveTextContent("Decision: Cancel the order");
  expect(card).toHaveTextContent("Refund: USD 25.00 to your wallet");
  expect(card.querySelector(".case-card-decision .money")).toHaveTextContent(
    /^USD 25\.00$/,
  );
  expect(card).toHaveTextContent("You can appeal until");
  expect(card).toHaveTextContent("You've appealed once.");
  expect(card).not.toHaveTextContent("Proposed outcome");
  expect(card).not.toHaveTextContent("cancel.");
  const refunds = screen.getByRole("region", { name: "Refunds" });
  expect(refunds).toHaveTextContent("USD 25.00 to your wallet");
  expect(refunds.querySelector(".case-refund-head .money")).toHaveTextContent(
    /^USD 25\.00$/,
  );
  expect(refunds).toHaveTextContent("Waiting for approval");
  fireEvent.click(within(card).getByRole("button", { name: "See decision" }));
  const decision = screen.getByRole("region", { name: "Our decision" });
  expect(decision).toBeVisible();
  expect(decision).toHaveTextContent(
    "Work had not started, so we cancel and refund in full.",
  );
  expect(screen.getByLabelText("Why you're appealing")).toHaveValue("");
  fireEvent.click(screen.getByRole("button", { name: "Accept" }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/cases/case-one/accept",
      expect.objectContaining({ note: "", version: 2 }),
      expect.anything(),
    );
  });
  expect(changed).toHaveBeenCalled();
});

it("requires a written reason to appeal, at the field", async () => {
  const decided = {
    ...base,
    state: "decided",
    outcome: "retain",
    appeal_until: new Date(Date.now() + 86400000).toISOString(),
  };
  serve({
    "/cases/case-one": { case: decided, events: [], next: 0 },
    "/cases": { cases: [decided] },
    "/refunds": { transfers: [] },
  });
  render(
    wrap(
      <Cases detail={detail} admin={false} owner={false} changed={vi.fn()} />,
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "See decision" }));
  fireEvent.click(screen.getByRole("button", { name: "Appeal" }));
  const field = screen.getByLabelText("Why you're appealing");
  await waitFor(() => expect(field).toHaveFocus());
  expect(field).toHaveAccessibleDescription(/Write at least 10 characters\./);
  expect(post).not.toHaveBeenCalled();
});

it("keeps staff replies inline, retains drafts on close, and guards a case switch without requiring a staff note for replies", async () => {
  const one = { ...base, state: "open", outcome: "unknown" };
  const two = { ...one, id: "case-two", state: "closed" };
  serve({
    "/cases/case-one": { case: one, events: [], next: 0 },
    "/cases/case-two": { case: two, events: [], next: 0 },
    "/cases": { cases: [one, two] },
    "/booster-earnings": { earnings: [], next: "" },
    "/refunds": { transfers: [] },
  });
  vi.mocked(post).mockResolvedValue(one);
  render(wrap(<Cases detail={detail} admin owner={false} changed={vi.fn()} />));
  expect(
    screen.getByRole("heading", { name: "Payment & cases" }),
  ).toBeVisible();
  const summary = screen.getByRole("region", {
    name: "Selected service case",
  });
  expect(summary).toHaveTextContent("The work isn't right");
  expect(summary).toHaveTextContent("Reply needed");
  expect(summary).toHaveTextContent("Reply needed from you.");
  expect(screen.getByLabelText("Message to the customer")).not.toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Review case" }));
  const message = screen.getByLabelText("Message to the customer");
  expect(message).toBeVisible();
  expect(message.closest("[data-edit-entry]")).not.toBeNull();
  expect(screen.queryByText(/Last decision:/)).not.toBeInTheDocument();
  expect(
    screen.getByText("Case: Reply needed").closest("[data-phone-only]"),
  ).not.toBeNull();
  expect(screen.getByLabelText("Decision")).toBeVisible();
  // Card #1086: no decision is chosen for staff; a reply needs none.
  expect(screen.getByLabelText("Decision")).toHaveDisplayValue(
    "Choose a decision",
  );
  expect(
    screen.getByRole("option", { name: "Keep the order as it is" }),
  ).toBeInTheDocument();
  fireEvent.change(message, {
    target: { value: "Retain this detailed staff reply." },
  });
  fireEvent.click(screen.getByRole("button", { name: "Close case review" }));
  fireEvent.click(screen.getByRole("button", { name: "Review case" }));
  expect(screen.getByLabelText("Message to the customer")).toHaveValue(
    "Retain this detailed staff reply.",
  );
  expect(
    screen.getByRole("option", { name: /^Keep the order as it is$/ }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("option", {
      name: "The work isn't right · Closed · 3 Nov",
    }),
  ).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Service case"), {
    target: { value: "case-two" },
  });
  expect(
    screen.getByRole("dialog", { name: "Keep your case draft?" }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Stay on this case" }));
  expect(screen.getByLabelText("Service case")).toHaveValue("case-one");
  fireEvent.click(screen.getByRole("button", { name: "Send reply" }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(1);
  });
  expect(post).toHaveBeenCalledWith(
    "/admin/cases/case-one/reply",
    expect.objectContaining({
      note: "Retain this detailed staff reply.",
      internal_rationale: "",
      outcome: "",
      version: 2,
    }),
    expect.anything(),
  );
  await waitFor(() => {
    expect(screen.getByLabelText("Message to the customer")).toHaveValue("");
  });
});

it("requires a staff note to decide and explains a cancel decision", async () => {
  const one = { ...base, state: "open" };
  serve({
    "/cases/case-one": { case: one, events: [], next: 0 },
    "/cases": { cases: [one] },
    "/booster-earnings": { earnings: [], next: "" },
    "/refunds": { transfers: [] },
  });
  render(wrap(<Cases detail={detail} admin owner={false} changed={vi.fn()} />));
  fireEvent.click(screen.getByRole("button", { name: "Review case" }));
  fireEvent.change(screen.getByLabelText("Decision"), {
    target: { value: "cancel" },
  });
  expect(
    screen.getByText(
      "The customer must accept. Propose their refund separately in Refunds, then set the booster's final pay.",
    ),
  ).toBeVisible();
  fireEvent.change(screen.getByLabelText("Message to the customer"), {
    target: { value: "We will cancel and refund this order." },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send decision" }));
  const note = screen.getByLabelText("Staff note (only staff see this)");
  await waitFor(() => expect(note).toHaveFocus());
  expect(note).toHaveAccessibleDescription(/Write at least 10 characters\./);
  expect(post).not.toHaveBeenCalled();
});

it("sends no decision until staff choose one", async () => {
  const one = { ...base, state: "open" };
  serve({
    "/cases/case-one": { case: one, events: [], next: 0 },
    "/cases": { cases: [one] },
    "/booster-earnings": { earnings: [], next: "" },
    "/refunds": { transfers: [] },
  });
  vi.mocked(post).mockResolvedValue(one);
  render(wrap(<Cases detail={detail} admin owner={false} changed={vi.fn()} />));
  fireEvent.click(screen.getByRole("button", { name: "Review case" }));
  fireEvent.change(screen.getByLabelText("Message to the customer"), {
    target: { value: "The order stays as agreed." },
  });
  fireEvent.change(screen.getByLabelText("Staff note (only staff see this)"), {
    target: { value: "Checked against the saved agreement." },
  });
  const send = screen.getByRole("button", { name: "Send decision" });
  const decision = screen.getByLabelText("Decision");
  fireEvent.click(send);
  await waitFor(() => expect(decision).toHaveFocus());
  expect(decision).toBeInvalid();
  expect(decision).toHaveAccessibleDescription("Choose a decision.");
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(decision, { target: { value: "retain" } });
  expect(decision).toBeValid();
  fireEvent.click(send);
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/admin/cases/case-one/decide",
      expect.objectContaining({ outcome: "retain" }),
      expect.anything(),
    );
  });
  await waitFor(() => {
    expect(decision).toHaveDisplayValue("Choose a decision");
  });
});

it("drops an unsent choice when a colleague decides and the customer appeals", () => {
  const open = { ...base, state: "open" };
  const show = (one: typeof base) => {
    serve({
      "/cases/case-one": { case: one, events: [], next: 0 },
      "/cases": { cases: [one] },
      "/booster-earnings": { earnings: [], next: "" },
      "/refunds": { transfers: [] },
    });
    return wrap(
      <Cases detail={detail} admin owner={false} changed={vi.fn()} />,
    );
  };
  const view = render(show(open));
  fireEvent.click(screen.getByRole("button", { name: "Review case" }));
  fireEvent.change(screen.getByLabelText("Message to the customer"), {
    target: { value: "We will cancel this order." },
  });
  const choose = () => {
    fireEvent.change(screen.getByLabelText("Decision"), {
      target: { value: "cancel" },
    });
  };
  choose();
  // An ordinary refresh in the same round keeps the staff member's own choice.
  view.rerender(show({ ...open, version: 3 }));
  expect(screen.getByLabelText("Decision")).toHaveValue("cancel");
  view.rerender(show({ ...open, version: 4, state: "decided" }));
  expect(screen.queryByLabelText("Decision")).not.toBeInTheDocument();
  view.rerender(show({ ...open, version: 5, state: "appealed", appeals: 1 }));
  expect(screen.getByLabelText("Decision")).toHaveDisplayValue(
    "Choose a decision",
  );
  expect(screen.getByLabelText("Message to the customer")).toHaveValue(
    "We will cancel this order.",
  );
});

it("lists what is left after a cancellation: case, refund and booster final pay", () => {
  const decided = {
    ...base,
    kind: "cancellation",
    state: "decided",
    outcome: "cancel",
    appeal_until: new Date(Date.now() + 86400000).toISOString(),
  };
  serve({
    "/cases/case-one": { case: decided, events: [], next: 0 },
    "/cases": { cases: [decided] },
    "/booster-earnings": {
      next: "",
      earnings: [
        {
          id: "share-one",
          order_id: "order",
          booster_name: "Mina",
          game: "Mobile Legends",
          service: "Rank boost",
          order_state: "cancelled",
          version: 4,
          current: true,
          agreement: {
            id: "agreement",
            revision: 1,
            state: "accepted",
            net_minor: "1500",
            terms: "Epic III to Legend V.",
            reason: "",
            created_at: "2026-11-06T10:10:00Z",
            accepted_at: "2026-11-06T10:20:00Z",
            replaces_id: "",
          },
          accepted_agreement: null,
          agreements: [],
          agreements_next: 0,
          released: null,
          settlement_required: true,
          release_eligible: false,
          release_blocks: [],
          final: false,
          history: [],
          created_at: "2026-11-06T10:10:00Z",
        },
      ],
    },
    "/refunds": { transfers: [refund] },
  });
  render(wrap(<Cases detail={detail} admin owner={false} changed={vi.fn()} />));
  const list = screen.getByRole("region", { name: "After cancellation" });
  expect(list).toHaveTextContent("Case decisionWaiting for the customer");
  expect(within(list).getByRole("button", { name: "Open case" })).toBeVisible();
  expect(list).toHaveTextContent("USD 25.00 waiting for approval");
  expect(
    within(list).getByRole("button", { name: "Review refund" }),
  ).toBeVisible();
  expect(list).toHaveTextContent("Booster payNot set");
  expect(
    within(list).getByRole("link", { name: "Set final pay" }),
  ).toHaveAttribute("href", "/admin/finance/booster-earnings/share-one");
  expect(
    screen.getByRole("region", { name: "Selected service case" }),
  ).toHaveTextContent("Decision sent; waiting for the customer or the appeal");
  expect(
    screen.queryByRole("button", { name: "Refresh cases and order" }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Refresh" })).toBeVisible();
});

it("hides the checklist for an ordinary order with no refunds", () => {
  const one = { ...base, state: "open" };
  serve({
    "/cases/case-one": { case: one, events: [], next: 0 },
    "/cases": { cases: [one] },
    "/booster-earnings": { earnings: [], next: "" },
    "/refunds": { transfers: [] },
  });
  render(wrap(<Cases detail={detail} admin owner={false} changed={vi.fn()} />));
  expect(
    screen.queryByRole("region", { name: "After cancellation" }),
  ).not.toBeInTheDocument();
});

it("retains a staff reply through case-list and case-detail refresh failures without allowing a stale decision", async () => {
  const record = { ...base, state: "open" };
  let failed = false;
  const caseDetail = { case: record, events: [], next: 0 },
    list = { cases: [record] };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: failed
      ? null
      : path.includes("/cases/case-one")
        ? caseDetail
        : path.includes("/booster-earnings")
          ? { earnings: [], next: "" }
          : path.includes("/refunds")
            ? { transfers: [] }
            : list,
    loading: false,
    error: failed ? new APIError("Read unavailable") : null,
    reload: vi.fn(),
  }));
  const view = render(
    wrap(<Cases detail={detail} admin owner={false} changed={vi.fn()} />),
  );
  fireEvent.click(screen.getByRole("button", { name: "Review case" }));
  fireEvent.change(screen.getByLabelText("Message to the customer"), {
    target: { value: "Retain this case reply through refresh failure." },
  });
  failed = true;
  view.rerender(
    wrap(<Cases detail={detail} admin owner={false} changed={vi.fn()} />),
  );
  expect(screen.getByLabelText("Message to the customer")).toHaveValue(
    "Retain this case reply through refresh failure.",
  );
  expect(screen.getByLabelText("Message to the customer")).toBeDisabled();
  expect(screen.getByRole("button", { name: "Send decision" })).toBeDisabled();
  failed = false;
  view.rerender(
    wrap(<Cases detail={detail} admin owner={false} changed={vi.fn()} />),
  );
  await waitFor(() => {
    expect(screen.getByLabelText("Message to the customer")).toBeEnabled();
  });
  expect(screen.getByLabelText("Message to the customer")).toHaveValue(
    "Retain this case reply through refresh failure.",
  );
  expect(post).not.toHaveBeenCalled();
});
