import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { get } from "../identity/api";
import AdminSubmissionList from "./admin-list";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
afterEach(() => {
  vi.clearAllMocks();
});
const row = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  version: 1,
  title: "Mythic main account",
  game: "Mobile Legends",
  slug: "mobile-legends",
  state: "submitted",
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-02T00:00:00Z",
};
/** One page of the queue; the approved games give the thumbnails. */
function serve(items = [row], approved = true) {
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.startsWith("/admin/catalog/games")
        ? { games: [{ slug: "mobile-legends", art_approved: approved }] }
        : { items, next: "" },
    ),
  );
}
it("lists staff submissions in a queue table that starts with the ones waiting for review", async () => {
  serve();
  render(
    <MemoryRouter initialEntries={["/admin/submissions"]}>
      <AdminSubmissionList />
    </MemoryRouter>,
  );
  const table = await screen.findByRole("table", {
    name: "Account submissions",
  });
  expect(get).toHaveBeenCalledWith(
    "/admin/submissions?after=&state=submitted",
    expect.anything(),
    expect.anything(),
  );
  expect(
    within(table).getByRole("link", { name: "Mythic main account" }),
  ).toHaveAttribute("href", `/admin/submissions/${row.id}?section=overview`);
  expect(within(table).getByText("Mobile Legends")).toBeInTheDocument();
  const views = screen.getByRole("navigation", { name: "Submission views" });
  expect(
    within(views).getByRole("link", { name: "Waiting for review" }),
  ).toHaveAttribute("aria-current", "page");
  expect(within(views).getByRole("link", { name: "All" })).toHaveAttribute(
    "href",
    "/admin/submissions?state=",
  );
  await waitFor(() => {
    expect(table.querySelector("img")).toHaveAttribute(
      "src",
      "/artwork/game-thumbs/mlbb-thumb-160x90.webp",
    );
  });
});

it("keeps an empty frame until the game's art is approved, and says when a view is empty", async () => {
  serve([row], false);
  const { unmount } = render(
    <MemoryRouter initialEntries={["/admin/submissions"]}>
      <AdminSubmissionList />
    </MemoryRouter>,
  );
  const table = await screen.findByRole("table");
  expect(table.querySelector(".sales-thumb")).toBeEmptyDOMElement();
  unmount();
  serve([]);
  render(
    <MemoryRouter initialEntries={["/admin/submissions"]}>
      <AdminSubmissionList />
    </MemoryRouter>,
  );
  expect(
    await screen.findByText("No submissions in this view"),
  ).toBeInTheDocument();
});

it("filters by any submission status beside the saved views", async () => {
  serve();
  render(
    <MemoryRouter initialEntries={["/admin/submissions?after=x"]}>
      <AdminSubmissionList />
    </MemoryRouter>,
  );
  await screen.findByRole("table", { name: "Account submissions" });
  const status = screen.getByLabelText("Submission status");
  expect(status).toHaveValue("submitted");
  fireEvent.change(status, { target: { value: "accepted" } });
  await waitFor(() => {
    expect(get).toHaveBeenCalledWith(
      "/admin/submissions?after=&state=accepted",
      expect.anything(),
      expect.anything(),
    );
  });
  expect(status).toHaveValue("accepted");
});

it("keeps a customer's filter from their profile (#527)", async () => {
  serve();
  render(
    <MemoryRouter initialEntries={["/admin/submissions?state=&customer=c-1"]}>
      <AdminSubmissionList />
    </MemoryRouter>,
  );
  await screen.findByRole("table", { name: "Account submissions" });
  expect(get).toHaveBeenCalledWith(
    "/admin/submissions?after=&state=&customer=c-1",
    expect.anything(),
    expect.anything(),
  );
});
