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
import { ReviewDetail } from "./pages";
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
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("history")
      ? { revisions: [] }
      : {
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
        },
    loading: false,
    error: null,
    reload: vi.fn(),
  }));
  vi.mocked(post).mockResolvedValue({ ...review, state: "rejected" });
  const router = createMemoryRouter(
    [{ path: "/admin/reviews/:id", element: <ReviewDetail admin /> }],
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
    expect(
      screen.getByLabelText("Internal moderation explanation"),
    ).toHaveFocus();
  });
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Internal moderation explanation"), {
    target: { value: "Personal data in the review text." },
  });
  fireEvent.change(screen.getByLabelText("Content-policy violation"), {
    target: { value: "privacy" },
  });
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
});
