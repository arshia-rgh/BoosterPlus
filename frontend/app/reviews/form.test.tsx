import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import PurchaseReview from "./form";
import type { OrderReview } from "./model";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});
function setup() {
  const value: OrderReview = {
    order_id: "order",
    eligible: true,
    review: null,
    policy: {
      release_id: "release-v2",
      policy: { content: "Synthetic publication rules", fields: [], rules: [] },
      references: [],
    },
  };
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: value,
    loading: false,
    error: null,
    reload,
  });
  render(
    <MemoryRouter>
      <PurchaseReview orderID="order" completed />
    </MemoryRouter>,
  );
  return reload;
}
it("requires an explicit rating and policy acceptance and submits the bound release", async () => {
  const reload = setup();
  vi.mocked(post).mockResolvedValue({});
  const submit = screen.getByRole("button", {
    name: "Submit review",
  });
  expect(screen.getByLabelText("Purchase rating")).toHaveValue("");
  fireEvent.click(submit);
  await waitFor(() =>
    expect(screen.getByLabelText("Purchase rating")).toHaveFocus(),
  );
  expect(screen.getByLabelText("Purchase rating")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Purchase rating"), {
    target: { value: "1" },
  });
  fireEvent.change(screen.getByLabelText("Purchase feedback"), {
    target: { value: "Honest constructive criticism" },
  });
  fireEvent.click(submit);
  expect(post).not.toHaveBeenCalled();
  expect(
    screen.getByLabelText("I accept this review publication policy"),
  ).toHaveAttribute("aria-invalid", "true");
  fireEvent.click(
    screen.getByLabelText("I accept this review publication policy"),
  );
  fireEvent.click(submit);
  await waitFor(() => {
    expect(reload).toHaveBeenCalledOnce();
  });
  expect(post).toHaveBeenCalledWith(
    "/orders/order/review",
    expect.objectContaining({
      rating: 1,
      body: "Honest constructive criticism",
      version: 0,
      policy_release_id: "release-v2",
      accept_policy: true,
    }),
    expect.anything(),
  );
});
it("retains customer wording and focuses the local notice after a stale-version failure", async () => {
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  const reload = setup();
  vi.mocked(post).mockRejectedValue(
    new APIError("The review changed. Refresh before saving."),
  );
  fireEvent.change(screen.getByLabelText("Purchase rating"), {
    target: { value: "2" },
  });
  fireEvent.change(screen.getByLabelText("Purchase feedback"), {
    target: { value: "Keep my unsaved feedback" },
  });
  fireEvent.click(
    screen.getByLabelText("I accept this review publication policy"),
  );
  fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent("The review changed."),
  );
  expect(screen.getByLabelText("Purchase feedback")).toHaveValue(
    "Keep my unsaved feedback",
  );
  // The notice renders before React's focus effect; await the user-visible
  // outcome rather than depending on this machine's effect scheduling.
  await waitFor(() =>
    expect(
      screen.getByRole("group", { name: "Review could not be submitted" }),
    ).toHaveFocus(),
  );
  expect(reload).not.toHaveBeenCalled();
  expect(post).toHaveBeenCalledTimes(1);
});
it("does not solicit feedback when the accepted purchase is not eligible", () => {
  vi.mocked(useResource).mockReturnValue({
    data: { order_id: "shop", eligible: false, policy: null, review: null },
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter>
      <PurchaseReview orderID="shop" completed />
    </MemoryRouter>,
  );
  expect(screen.queryByRole("region", { name: "Purchase review" })).toBeNull();
});
it("keeps focus in the last corrected field after a server validation error", async () => {
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  setup();
  const rejection = new APIError("Correct the highlighted field.");
  rejection.status = 422;
  rejection.issues = [
    { path: "body", message: "Please explain your experience." },
  ];
  vi.mocked(post).mockRejectedValue(rejection);
  fireEvent.change(screen.getByLabelText("Purchase rating"), {
    target: { value: "4" },
  });
  const body = screen.getByLabelText("Purchase feedback");
  fireEvent.change(body, { target: { value: "Initial feedback" } });
  fireEvent.click(
    screen.getByLabelText("I accept this review publication policy"),
  );
  fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
  await waitFor(() => {
    expect(body).toHaveAttribute("aria-invalid", "true");
  });
  await waitFor(() => {
    expect(body).toHaveFocus();
  });
  fireEvent.change(body, { target: { value: "My detailed experience." } });
  await waitFor(() => {
    expect(body).not.toHaveAttribute("aria-invalid", "true");
  });
  expect(body).toHaveFocus();
  expect(
    screen.queryByText("Correct the highlighted field."),
  ).not.toBeInTheDocument();
});

it("keeps one primary when a review exists: withdrawing is secondary danger behind a confirm (round 11, J7)", () => {
  const value: OrderReview = {
    order_id: "order",
    eligible: true,
    policy: {
      release_id: "release-v2",
      policy: { content: "Synthetic publication rules", fields: [], rules: [] },
      references: [],
    },
    review: {
      review: {
        id: "review",
        order_id: "order",
        version: 3,
        game: "Mobile Legends",
        slug: "mobile-legends",
        state: "published",
        rating: 5,
        created_at: "2026-11-01T00:00:00Z",
        updated_at: "2026-11-02T00:00:00Z",
      },
      body: "Fast and careful.",
      answers: {},
    } as unknown as NonNullable<OrderReview["review"]>,
  };
  vi.mocked(useResource).mockReturnValue({
    data: value,
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter>
      <PurchaseReview orderID="order" completed />
    </MemoryRouter>,
  );
  const withdraw = screen.getByRole("button", { name: "Withdraw my review" });
  expect(withdraw).toHaveAttribute("data-variant", "secondary");
  expect(withdraw).toHaveClass("review-withdraw");
  const edit = screen.getByRole("button", {
    name: "Edit and resubmit my review",
  });
  expect(edit).not.toHaveAttribute("data-variant", "secondary");
  // Round 12 (L10): the primary comes first, in one actions row.
  const actions = edit.closest(".purchase-review-actions");
  expect(actions).not.toBeNull();
  expect(actions).toContainElement(withdraw);
  expect(
    edit.compareDocumentPosition(withdraw) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  // Nothing is withdrawn without the confirm. JSDOM has no showModal.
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
  try {
    fireEvent.click(withdraw);
    expect(
      screen.getByRole("alertdialog", { name: "Withdraw your review?" }),
    ).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  } finally {
    if (original)
      Object.defineProperty(HTMLDialogElement.prototype, "showModal", original);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  }
});

it("brings the review panel into view and focuses its heading when the address names it (rounds 37 and 38)", async () => {
  vi.mocked(useResource).mockReturnValue({
    data: {
      order_id: "order",
      eligible: true,
      review: null,
      policy: {
        release_id: "release-v2",
        policy: { content: "Rules", fields: [], rules: [] },
        references: [],
      },
    },
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  const scrolled = vi.fn();
  Element.prototype.scrollIntoView = scrolled;
  // jsdom lays nothing out: report the panel as shown.
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([
    new DOMRect(),
  ] as unknown as DOMRectList);
  try {
    render(
      <MemoryRouter initialEntries={["/orders/order/progress#purchase-review"]}>
        <PurchaseReview orderID="order" completed />
      </MemoryRouter>,
    );
    // No early anchor for the browser or the router to jump to (round 38).
    expect(
      screen.getByRole("region", { name: "Purchase review" }),
    ).not.toHaveAttribute("id");
    // Two frames after the panel shows, so the reveal paints first (§11.3).
    await waitFor(() => {
      expect(scrolled).toHaveBeenCalledOnce();
    });
    const panel = screen.getByRole("region", { name: "Purchase review" });
    expect(scrolled.mock.contexts[0]).toBe(panel);
    // The id returns once the arrival is handled (round 38).
    expect(panel).toHaveAttribute("id", "purchase-review");
    expect(
      screen.getByRole("heading", { name: "Your purchase review" }),
    ).toHaveFocus();
  } finally {
    // jsdom has no scrollIntoView of its own.
    Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  }
});
