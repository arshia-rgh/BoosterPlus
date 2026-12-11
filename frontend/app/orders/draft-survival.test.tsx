import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, expect, it, onTestFinished, vi } from "vitest";
import { emptyConfiguration } from "../catalog/model";
import { APIError, post } from "../identity/api";
import { detailSchema, type Detail } from "./model";
import { Decisions, RequestDetails } from "./parts";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
const mounts = vi.fn();
vi.mock("../catalog/dynamic-form", async (original) => {
  const { useEffect } = await import("react");
  return {
    ...(await original<typeof import("../catalog/dynamic-form")>()),
    default: function DraftForm({
      onCommit,
    }: {
      onCommit?: (answers: object, coupon: string) => Promise<void>;
    }) {
      useEffect(() => {
        mounts();
      }, []);
      return (
        <>
          <label>
            Draft
            <textarea />
          </label>
          <button
            onClick={() => {
              void onCommit?.({ note: "Mine" }, "").catch(() => undefined);
            }}
          >
            Save revised request
          </button>
        </>
      );
    },
  };
});
// The request form is lazy; load it once up front so a busy test run cannot
// outlast findBy's one-second wait on the first lazy import (card #150).
beforeAll(() => import("../catalog/dynamic-form"));
afterEach(() => vi.clearAllMocks());
const price = {
  quote_id: "quote",
  revision: 1,
  currency: "USD",
  subtotal_minor: "100",
  amount_minor: "100",
  lines: [],
  scope: "Scope",
  reason: "Reason",
  delivery_min_hours: 1,
  delivery_max_hours: 2,
  expires_at: "2099-01-01T00:00:00Z",
  terms_version: "terms",
};
const detail = (version: number, state = "needs_information"): Detail =>
  detailSchema.parse({
    order: {
      id: "order",
      version,
      kind: "custom",
      state,
      slug: "game",
      service: "boost",
      package: "",
      variant: "",
      game_name: "Game",
      created_at: "2026-11-06T00:00:00Z",
      updated_at: "2026-11-06T00:00:00Z",
    },
    offer: {
      id: "release",
      game_id: "game",
      slug: "game",
      version: 1,
      paused: false,
      created_at: "2026-11-06T00:00:00Z",
      configuration: {
        ...emptyConfiguration("Game"),
        services: [
          {
            key: "boost",
            name: "Boost",
            description: "",
            evaluator: "manual-review-v1",
            fields: [],
            rules: [],
          },
        ],
      },
    },
    answers: {},
    coupon_code: "",
    estimate: {
      release_id: "release",
      version: 1,
      evaluator: "manual-review-v1",
      expires_at: "2099-01-01T00:00:00Z",
      outcome: "manual_review",
      currency: "",
      amount_minor: "0",
      answers: {},
      lines: [],
      issues: [],
    },
    ...(state === "quoted"
      ? { quote: { id: "quote", state: "offered", data: price } }
      : {}),
  });

it("keeps an open request editor and draft when an admin changes the order", async () => {
  const view = render(
    <MemoryRouter>
      <RequestDetails detail={detail(2)} admin={false} done={vi.fn()} />
    </MemoryRouter>,
  );
  // Round 12 (L8): both request actions are secondary; the status card's
  // "Update your request" is the record's one primary.
  for (const name of ["Revise request", "Reorder with current catalog"])
    expect(screen.getByRole("button", { name })).toHaveClass("secondary");
  fireEvent.click(screen.getByRole("button", { name: "Revise request" }));
  // The request form loads on demand (#344).
  const draft = await screen.findByLabelText("Draft");
  fireEvent.change(draft, { target: { value: "Half typed" } });
  expect(screen.queryByText(/This order changed/)).not.toBeInTheDocument();
  view.rerender(
    <MemoryRouter>
      <RequestDetails
        detail={detail(3, "quoted")}
        admin={false}
        done={vi.fn()}
      />
    </MemoryRouter>,
  );
  expect(screen.getByLabelText("Draft")).toBe(draft);
  expect(draft).toHaveValue("Half typed");
  expect(mounts).toHaveBeenCalledOnce();
  expect(screen.getByRole("status")).toHaveTextContent(
    "This order changed while you were editing.",
  );
});

it("won't save over a quote the customer hasn't seen until they choose to", async () => {
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("This order changed."), {
      status: 409,
      code: "order_conflict",
    }),
  );
  vi.mocked(post).mockResolvedValue({});
  const done = vi.fn();
  const mount = (current: Detail) => (
    <MemoryRouter>
      <RequestDetails detail={current} admin={false} done={done} />
    </MemoryRouter>
  );
  const view = render(mount(detail(2)));
  fireEvent.click(screen.getByRole("button", { name: "Revise request" }));
  view.rerender(mount(detail(3, "quoted")));
  await screen.findByRole("button", { name: "Save revised request" });
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Save revised request" }),
    );
    await Promise.resolve();
  });
  // The first save carries the version the draft began from, so it's refused.
  expect(vi.mocked(post).mock.calls[0]?.[1]).toMatchObject({ version: 2 });
  expect(done).toHaveBeenCalledOnce();
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Replace the latest with my changes",
    }),
  );
  // Choosing to replace sends nothing: only the form's own Save does.
  expect(post).toHaveBeenCalledOnce();
  expect(screen.getByRole("status")).toHaveTextContent(
    "Your changes will replace the latest version.",
  );
  expect(screen.getByLabelText("Draft")).toBeVisible();
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Save revised request" }),
    );
    await Promise.resolve();
  });
  expect(vi.mocked(post).mock.calls[1]?.[1]).toMatchObject({
    version: 3,
    answers: { note: "Mine" },
  });
  expect(screen.queryByLabelText("Draft")).not.toBeInTheDocument();
});

it("clears acceptance when the order changes, and says so", () => {
  const view = render(
    <MemoryRouter>
      <Decisions detail={detail(2, "quoted")} admin={false} done={vi.fn()} />
    </MemoryRouter>,
  );
  const consent = screen.getByRole("checkbox", {
    name: "I accept this quote and its terms (version terms)",
  });
  fireEvent.click(consent);
  expect(consent).toBeChecked();
  view.rerender(
    <MemoryRouter>
      <Decisions detail={detail(3, "quoted")} admin={false} done={vi.fn()} />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("checkbox", {
      name: "I accept this quote and its terms (version terms)",
    }),
  ).not.toBeChecked();
  expect(document.querySelector(".consent-changed")).toHaveTextContent(
    "Price changed. Please review and accept again.",
  );
  fireEvent.click(
    screen.getByRole("checkbox", {
      name: "I accept this quote and its terms (version terms)",
    }),
  );
  expect(document.querySelector(".consent-changed")).toBeNull();
  expect(post).not.toHaveBeenCalled();
});

it("says nothing when no acceptance was lost", () => {
  const view = render(
    <MemoryRouter>
      <Decisions detail={detail(2, "quoted")} admin={false} done={vi.fn()} />
    </MemoryRouter>,
  );
  view.rerender(
    <MemoryRouter>
      <Decisions detail={detail(3, "quoted")} admin={false} done={vi.fn()} />
    </MemoryRouter>,
  );
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});

it("keeps staff request decisions off an admin phone, with the status and reason (round 14, S2)", () => {
  const { container } = render(
    <MemoryRouter>
      <Decisions
        detail={detail(2, "submitted")}
        admin
        done={vi.fn()}
        reason="Please confirm your server."
      />
    </MemoryRouter>,
  );
  // The decision form is an edit entry: not shown below 768 (R-088).
  for (const control of [
    screen.getByLabelText("Customer-visible explanation"),
    screen.getByRole("button", { name: "Request clarification" }),
    screen.getByRole("button", { name: "Reject request" }),
  ])
    expect(control.closest("[data-edit-entry]")).not.toBeNull();
  // The phone sees the state and the reason instead.
  const summary = container.querySelector(".order-phone-summary");
  expect(summary).toHaveAttribute("data-phone-only");
  expect(summary).toHaveTextContent("Editing needs a larger screen");
  expect(summary).toHaveTextContent(/Status: /);
  expect(summary).toHaveTextContent(
    "Latest explanation: Please confirm your server.",
  );
});

it("rejects a request only after the confirm, and never without an explanation (round 14, S3)", async () => {
  vi.mocked(post).mockResolvedValue(detail(3, "rejected"));
  // JSDOM has no showModal.
  const original = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    "showModal",
  );
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
  onTestFinished(() => {
    if (original)
      Object.defineProperty(HTMLDialogElement.prototype, "showModal", original);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  });
  render(
    <MemoryRouter>
      <Decisions detail={detail(2, "submitted")} admin done={vi.fn()} />
    </MemoryRouter>,
  );
  const reject = screen.getByRole("button", { name: "Reject request" });
  expect(
    screen.getByRole("button", { name: "Request clarification" }),
  ).toHaveClass("secondary");
  expect(reject).toHaveAttribute("data-variant", "destructive");
  fireEvent.click(reject);
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(post).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText("Customer-visible explanation"), {
    target: { value: "We can't offer this route." },
  });
  fireEvent.click(reject);
  expect(
    screen.getByRole("alertdialog", { name: "Reject this request?" }),
  ).toHaveTextContent("The customer sees your explanation.");
  fireEvent.click(screen.getByRole("button", { name: "Keep reviewing" }));
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(post).not.toHaveBeenCalled();

  fireEvent.click(reject);
  const confirm = screen
    .getByRole("alertdialog")
    .querySelector<HTMLButtonElement>(".leave-prompt-leave");
  if (!confirm) throw new Error("no confirm button");
  fireEvent.click(confirm);
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(1);
  });
  expect(vi.mocked(post).mock.calls[0]?.[0]).toBe("/admin/orders/order/reject");
});
