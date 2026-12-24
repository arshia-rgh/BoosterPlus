import "../../tests/dialog";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { post } from "../identity/api";
import { AdminReviewRecord } from "./admin";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
it("rejects a customer review only after its confirm, by keyboard (Y6)", async () => {
  const review = {
    id: "review-one",
    order_id: "order-one",
    version: 1,
    game: "Fixture game",
    slug: "fixture",
    state: "pending",
    rating: 4,
    created_at: "2026-09-28T00:00:00Z",
    updated_at: "2026-09-28T00:00:00Z",
  };
  const detail = {
    review,
    body: "Customer feedback",
    answers: {},
    policy: {
      release_id: "release",
      policy: {
        content: "Accepted fixture policy",
        fields: [],
        rules: [],
      },
      references: [],
    },
    response: "",
  };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("history") ? { revisions: [] } : detail,
    loading: false,
    error: null,
    reload: vi.fn(),
  }));
  // The decision returns the whole review (reviewSchema), as the API does.
  vi.mocked(post).mockResolvedValue({
    ...detail,
    review: { ...review, state: "rejected" },
  });
  const router = createMemoryRouter(
    [{ path: "/admin/reviews/:id", element: <AdminReviewRecord /> }],
    { initialEntries: ["/admin/reviews/review-one"] },
  );
  render(<RouterProvider router={router} />);
  const reject = await screen.findByRole("button", {
    name: "Reject customer review",
  });
  // Destructive: never the jade primary.
  expect(reject).not.toHaveClass("button", { exact: true });
  // Missing fields are named on the form, the first takes focus, and the
  // confirm does not open.
  fireEvent.click(reject);
  await waitFor(() => {
    expect(screen.getByLabelText("Content-policy violation")).toHaveFocus();
  });
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Internal moderation explanation"), {
    target: { value: "Personal data in the review text." },
  });
  fireEvent.change(screen.getByLabelText("Content-policy violation"), {
    target: { value: "privacy" },
  });
  // Every decision also needs the policy tick, which is never pre-ticked.
  fireEvent.click(reject);
  const tick = screen.getByRole("checkbox", {
    name: "I checked this content against its accepted publication policy",
  });
  await waitFor(() => {
    expect(tick).toHaveFocus();
  });
  expect(screen.getByText("Tick this box to continue.")).toBeVisible();
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  fireEvent.click(tick);
  reject.focus();
  fireEvent.click(reject);
  const confirm = await screen.findByRole("alertdialog", {
    name: "Reject this review?",
  });
  expect(
    within(confirm).getByRole("heading", { name: "Reject this review?" }),
  ).toHaveFocus();
  fireEvent.click(
    within(confirm).getByRole("button", { name: "Keep reviewing" }),
  );
  await waitFor(() => {
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "Reject customer review" }),
  );
  const again = await screen.findByRole("alertdialog");
  fireEvent.click(
    within(again).getByRole("button", { name: "Reject customer review" }),
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(1);
  });
  expect(JSON.stringify(vi.mocked(post).mock.calls[0])).toContain("reject");
  // The returned review renders: the record shows its new state.
  expect(await screen.findByText("Rejected")).toBeInTheDocument();
  expect(screen.getByText("Review rejected")).toBeInTheDocument();
});
