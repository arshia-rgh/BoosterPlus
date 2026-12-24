import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { createTranslator } from "../i18n/runtime";
import { APIError } from "../identity/api";
import { useResource } from "../orders/resource";
import SubmissionList from "./list";
import { listingSchema, saleStatus } from "./model";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
beforeEach(() => {
  vi.mocked(useResource).mockReset();
});

const row = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  version: 1,
  title: "Private review title",
  game: "Mobile Legends",
  slug: "mobile-legends",
  state: "approved_pending_terms",
  offer_state: "offered",
  created_at: "2026-09-10T00:00:00Z",
  updated_at: "2026-09-10T00:00:00Z",
} as const;
type State = Partial<ReturnType<typeof useResource>>;
function answer(state: State) {
  vi.mocked(useResource).mockReturnValue({
    data: null,
    loading: false,
    error: null,
    reload: vi.fn(),
    ...state,
  });
}
function open(entry = "/sell") {
  const router = createMemoryRouter(
    [{ path: "/sell", element: <SubmissionList /> }],
    { initialEntries: [entry] },
  );
  render(<RouterProvider router={router} />);
  return router;
}
const filter = () => screen.getByLabelText("Submission status");

it("lists each sale with its status and opens it", () => {
  answer({
    data: listingSchema.parse({
      items: [row, { ...row, id: "draft-id", title: "Draft", state: "draft" }],
      next: "",
    }),
  });
  open();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Selling",
  );
  const sale = screen.getByRole("link", { name: /Private review title/ });
  expect(sale).toHaveAttribute("href", `/sell/${row.id}?section=overview`);
  expect(sale).toHaveTextContent("Review your proposal");
  expect(screen.getByRole("link", { name: /^Draft/ })).toHaveAttribute(
    "href",
    "/sell/draft-id?section=overview",
  );
  expect(screen.getByRole("link", { name: "Sell an account" })).toHaveAttribute(
    "href",
    "/sell/new",
  );
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
});

it("asks the server for the chosen status and starts at its first page", async () => {
  answer({ data: { items: [row], next: "" } });
  const router = open("/sell?after=cursor");
  fireEvent.change(filter(), { target: { value: "proposal" } });
  await waitFor(() => {
    expect(router.state.location.search).toBe("?stage=proposal");
  });
  expect(vi.mocked(useResource).mock.lastCall?.[0]).toBe(
    "/submissions?after=&stage=proposal",
  );
  expect(filter()).toHaveFocus();
});

it("shows only the page links that lead somewhere", () => {
  answer({ data: { items: [row], next: "older" } });
  open("/sell?stage=draft");
  expect(
    screen.getByRole("link", { name: "Older submissions" }),
  ).toHaveAttribute("href", "/sell?stage=draft&after=older");
  expect(
    screen.queryByRole("link", { name: "Newest submissions" }),
  ).not.toBeInTheDocument();
});

it("offers the first sale when there are none, without a filter", () => {
  answer({ data: { items: [], next: "" } });
  open();
  expect(
    screen.getByRole("heading", { name: "No account sales yet" }),
  ).toBeVisible();
  expect(screen.getAllByRole("link", { name: "Sell an account" })).toHaveLength(
    1,
  );
  expect(screen.queryByLabelText("Submission status")).not.toBeInTheDocument();
});

it("clears a status that has no sales and keeps focus on the filter", async () => {
  answer({ data: { items: [], next: "" } });
  const router = open("/sell?stage=sold");
  expect(
    screen.getByRole("heading", { name: "No submissions with this status" }),
  ).toBeVisible();
  answer({ data: { items: [row], next: "" } });
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  await waitFor(() => {
    expect(router.state.location.search).toBe("");
  });
  expect(filter()).toHaveFocus();
});

it("shows loading, then a failure that can be retried", () => {
  answer({ loading: true });
  const { unmount } = render(
    <RouterProvider
      router={createMemoryRouter([{ path: "/", element: <SubmissionList /> }])}
    />,
  );
  expect(screen.getByText("Loading your submissions…")).toBeInTheDocument();
  unmount();
  const reload = vi.fn();
  answer({ error: new APIError("Down"), reload });
  open();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "We couldn't load your account sales.",
  );
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reload).toHaveBeenCalledOnce();
});

it.each([
  [{ state: "draft" }, "Draft", "closed"],
  [{ state: "submitted" }, "In review", "working"],
  [{ state: "needs_information" }, "Changes requested", "action"],
  [{ state: "approved_pending_terms" }, "In review", "working"],
  [
    { state: "approved_pending_terms", offer_state: "offered" },
    "Review your proposal",
    "done",
  ],
  [
    { state: "approved_pending_terms", offer_state: "expired" },
    "Proposal expired",
    "closed",
  ],
  [{ state: "accepted" }, "Preparing your listing", "working"],
  [
    { state: "accepted", listing_state: "draft" },
    "Preparing your listing",
    "working",
  ],
  [{ state: "accepted", listing_state: "published" }, "Listed", "done"],
  [{ state: "accepted", listing_state: "reserved" }, "Reserved", "working"],
  [{ state: "accepted", listing_state: "withdrawn" }, "Paused", "closed"],
  // Published, but this game's account sales are off.
  [{ state: "accepted", listing_state: "unavailable" }, "Paused", "closed"],
  [{ state: "accepted", listing_state: "sold" }, "Sold", "closed"],
  [{ state: "rejected" }, "Not accepted", "closed"],
  [{ state: "withdrawn" }, "Withdrawn", "closed"],
] as const)("names %j", (sale, label, tone) => {
  expect(saleStatus(sale, createTranslator("en"))).toEqual({ label, tone });
});
