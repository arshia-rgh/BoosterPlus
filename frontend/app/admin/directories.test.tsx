import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import {
  createMemoryRouter,
  MemoryRouter,
  RouterProvider,
  useLocation,
} from "react-router";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { APIError, command } from "../identity/api";
import { useResource } from "../orders/resource";
import { AlertDirectory, MediaDirectory } from "./directories";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  command: vi.fn(),
}));
const show = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "showModal",
);
const hide = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "close",
);
beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = false;
    },
  });
});
afterAll(() => {
  if (show)
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", show);
  if (hide) Object.defineProperty(HTMLDialogElement.prototype, "close", hide);
});
afterEach(() => vi.clearAllMocks());

function Query() {
  return <output aria-label="Query">{useLocation().search}</output>;
}
const file = {
  id: "aaaaaaaa-0000-4000-8000-000000000001",
  user_id: "user-1",
  conversation_id: "",
  order_id: "order-1",
  state: "queued",
  bound: false,
  size: 2048,
  content_type: "image/png",
  created_at: "2026-11-01T10:00:00Z",
  expires_at: "2026-11-02T10:00:00Z",
  purged_at: null as string | null,
};

function media(files: (typeof file)[], extra = {}) {
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: { files, next: "" },
    error: null,
    loading: false,
    reload,
    ...extra,
  });
  return reload;
}

it("lists media as table rows with the source record and confirms a removal in a dialog (canvas AdmMedia)", async () => {
  const reload = media([file]);
  vi.mocked(command).mockResolvedValue(undefined);
  render(
    <MemoryRouter initialEntries={["/admin/media?state=queued"]}>
      <MediaDirectory />
    </MemoryRouter>,
  );
  const table = screen.getByRole("table", { name: "Media files" });
  const row = within(table).getAllByRole("row")[1];
  if (!row) throw new Error("Missing media row");
  expect(row).toHaveTextContent("aaaaaaaa");
  expect(row).toHaveTextContent("image/png · 2,048 bytes");
  expect(row).toHaveTextContent("Unattached upload");
  expect(
    within(row).getByRole("link", { name: "View source order" }),
  ).toHaveAttribute("href", "/admin/orders/order-1?section=request");
  fireEvent.click(
    within(row).getByRole("button", { name: "Remove upload aaaaaaaa" }),
  );
  const dialog = await screen.findByRole("dialog", {
    name: "Remove unattached upload",
  });
  expect(within(dialog).getByText(file.id)).toBeVisible();
  // Unbound, but still from an order: the dialog links it (as on main).
  expect(
    within(dialog).getByRole("link", { name: "View source order" }),
  ).toHaveAttribute("href", "/admin/orders/order-1?section=request");
  expect(
    within(dialog).queryByText(
      "This upload is not attached to a source record.",
    ),
  ).not.toBeInTheDocument();
  fireEvent.click(
    within(dialog).getByRole("button", {
      name: "Revoke this unattached file and queue object cleanup",
    }),
  );
  await waitFor(() => {
    expect(command).toHaveBeenCalledWith(`/admin/media/${file.id}/remove`, {});
  });
  expect(reload).toHaveBeenCalled();
  expect(
    await screen.findByText("Action recorded for aaaaaaaa."),
  ).toBeVisible();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("says a removable upload with no source record is unattached (card #573)", async () => {
  media([{ ...file, order_id: "" }]);
  render(
    <MemoryRouter initialEntries={["/admin/media"]}>
      <MediaDirectory />
    </MemoryRouter>,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Remove upload aaaaaaaa" }),
  );
  const dialog = await screen.findByRole("dialog", {
    name: "Remove unattached upload",
  });
  expect(
    within(dialog).getByText("This upload is not attached to a source record."),
  ).toBeVisible();
  expect(within(dialog).queryByRole("link")).not.toBeInTheDocument();
});
it("retries an exhausted scan only after its confirmation, and keeps a refusal in the dialog", async () => {
  const reload = media([file]);
  vi.mocked(command).mockRejectedValueOnce(
    new APIError("A scan is still active."),
  );
  render(
    <MemoryRouter initialEntries={["/admin/media"]}>
      <MediaDirectory />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Retry scan aaaaaaaa" }));
  const dialog = await screen.findByRole("dialog", {
    name: "Retry exhausted scan",
  });
  expect(command).not.toHaveBeenCalled();
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Retry exhausted scan" }),
  );
  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "A scan is still active.",
  );
  expect(command).toHaveBeenCalledWith(`/admin/media/${file.id}/retry`, {});
  expect(reload).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("offers no media actions on bound evidence and shows the board's cleanup states", () => {
  media([
    { ...file, id: "bbbbbbbb-1", bound: true, state: "ready" },
    {
      ...file,
      id: "cccccccc-1",
      state: "deleted",
      purged_at: "2026-11-03T10:00:00Z",
    },
  ]);
  render(
    <MemoryRouter initialEntries={["/admin/media"]}>
      <MediaDirectory />
    </MemoryRouter>,
  );
  const [, bound, deleted] = screen.getAllByRole("row");
  expect(bound).toHaveTextContent("Bound evidence");
  expect(bound).toHaveTextContent("—");
  expect(within(bound as HTMLElement).queryByRole("button")).toBeNull();
  expect(deleted).toHaveTextContent("Object purge confirmed");
  expect(within(deleted as HTMLElement).queryByRole("button")).toBeNull();
});

it("shows the loading, empty and error states of the media list", () => {
  media([], { data: undefined, loading: true });
  const view = render(
    <MemoryRouter initialEntries={["/admin/media"]}>
      <MediaDirectory />
    </MemoryRouter>,
  );
  expect(screen.getByRole("status")).toHaveTextContent("Loading media…");
  media([]);
  view.rerender(
    <MemoryRouter initialEntries={["/admin/media"]}>
      <MediaDirectory />
    </MemoryRouter>,
  );
  expect(screen.getByText("No matching media")).toBeInTheDocument();
  expect(
    screen.getByText("Change the account or status filter."),
  ).toBeInTheDocument();
  const reload = media([], {
    data: undefined,
    error: new APIError("Service unavailable."),
  });
  view.rerender(
    <MemoryRouter initialEntries={["/admin/media"]}>
      <MediaDirectory />
    </MemoryRouter>,
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Your filters are kept.");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reload).toHaveBeenCalled();
});

it("keeps filters in the URL and says when an account ID is incomplete", () => {
  media([]);
  render(
    <MemoryRouter initialEntries={["/admin/media?customer=abc"]}>
      <MediaDirectory />
      <Query />
    </MemoryRouter>,
  );
  expect(
    screen.getByText(
      "Enter a complete account ID, or leave it blank for all accounts.",
    ),
  ).toBeInTheDocument();
  expect(useResource).toHaveBeenCalledWith("/admin/media?", expect.anything());
  fireEvent.change(screen.getByLabelText("Status"), {
    target: { value: "rejected" },
  });
  expect(screen.getByLabelText("Query")).toHaveTextContent(
    "?customer=abc&state=rejected",
  );
});

it("keeps an account ID search still loading when Status changes (#658)", async () => {
  media([]);
  const id = "5eed819a-a8d2-4736-81b1-06bfdc29d800";
  let land = () => {};
  const gate = new Promise<null>((resolve) => {
    land = () => {
      resolve(null);
    };
  });
  const router = createMemoryRouter(
    [
      {
        path: "/admin/media",
        element: <MediaDirectory />,
        // The search navigation stays pending until the test lets it land.
        loader: ({ request }) =>
          new URL(request.url).searchParams.get("customer") ? gate : null,
      },
    ],
    { initialEntries: ["/admin/media"] },
  );
  render(<RouterProvider router={router} />);
  const filters = await screen.findByRole("search", {
    name: "Filter this list",
  });
  fireEvent.change(within(filters).getByLabelText("Uploader account ID"), {
    target: { value: id },
  });
  fireEvent.submit(filters);
  fireEvent.change(within(filters).getByLabelText("Status"), {
    target: { value: "rejected" },
  });
  await act(async () => {
    land();
    await gate;
  });
  await waitFor(() => {
    const params = new URLSearchParams(router.state.location.search);
    expect(params.get("customer")).toBe(id);
    expect(params.get("state")).toBe("rejected");
  });
});

const subscription = (
  id: string,
  state = "active",
  extra: Record<string, unknown> = {},
) => ({
  subscription: {
    id,
    version: 3,
    state,
    slug: "mlbb",
    package: "pack",
    variant: "v",
    label: `Pass ${id}`,
    available: false,
    updated_at: "2026-11-01T10:00:00Z",
  },
  user_id: "5eed819a-a8d2-4736-81b1-06bfdc29d800",
  consent_version: "c1",
  suppression_reason: "",
  delivery_state: "",
  last_sent_at: null,
  ...extra,
});
function alerts(rows: ReturnType<typeof subscription>[]) {
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: { subscriptions: rows, next: "" },
    error: null,
    loading: false,
    reload,
  });
  return reload;
}

it("suppresses an alert after its confirmation dialog and reports it on the list (canvas AdmAlerts)", async () => {
  const reload = alerts([
    subscription("sub-1", "active", { delivery_state: "sent" }),
    subscription("sub-2", "suppressed"),
  ]);
  vi.mocked(command).mockResolvedValue(undefined);
  render(
    <MemoryRouter initialEntries={["/admin/alerts"]}>
      <AlertDirectory />
    </MemoryRouter>,
  );
  // Only an active subscription can be suppressed.
  expect(
    screen.queryByRole("button", { name: "Suppress emails for Pass sub-2" }),
  ).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Suppress emails for Pass sub-1" }),
  );
  const dialog = await screen.findByRole("dialog", {
    name: "Suppress availability emails",
  });
  expect(dialog).toHaveTextContent("Pass sub-1");
  expect(dialog).toHaveTextContent("Active");
  expect(command).not.toHaveBeenCalled();
  fireEvent.click(
    within(dialog).getByRole("button", {
      name: "Stop future deliveries for this subscription",
    }),
  );
  await waitFor(() => {
    expect(command).toHaveBeenCalledWith("/admin/availability/sub-1/suppress", {
      version: 3,
    });
  });
  expect(reload).toHaveBeenCalled();
  expect(
    await screen.findByText("Future deliveries stopped for Pass sub-1."),
  ).toBeVisible();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("names the customer as a profile link, says No name without one, and keeps the sent time together (round 13, M6; card #150)", () => {
  alerts([
    subscription("sub-a", "active", {
      customer_name: "Maya Rahimi",
      last_sent_at: "2026-11-08T16:03:00Z",
    }),
    subscription("sub-b", "unsubscribed"),
  ]);
  render(
    <MemoryRouter initialEntries={["/admin/alerts"]}>
      <AlertDirectory />
    </MemoryRouter>,
  );
  const [, named, unnamed] = screen.getAllByRole("row");
  if (!named || !unnamed) throw new Error("Missing alert rows");
  expect(
    within(named).getByRole("link", { name: "Maya Rahimi" }),
  ).toHaveAttribute(
    "href",
    "/admin/customers/5eed819a-a8d2-4736-81b1-06bfdc29d800",
  );
  // Card #150 (R-090): the name, or "No name", never an ID fragment.
  expect(within(unnamed).getByRole("link", { name: "No name" })).toBeVisible();
  expect(unnamed).not.toHaveTextContent("5eed819a");
  expect(unnamed).toHaveTextContent("Unsubscribed");
  expect(unnamed).not.toHaveTextContent("unsubscribed");
  expect(unnamed).toHaveTextContent("Never sent");
  const sent = named.querySelector("time");
  expect(sent?.textContent).toMatch(/\d/);
  expect(sent?.textContent).not.toMatch(/ /);
  expect(sent?.parentElement?.textContent).toBe(
    `Last\u00a0sent\u00a0${sent?.textContent ?? ""}`,
  );
});

it("shows the empty state of the alerts list", () => {
  alerts([]);
  render(
    <MemoryRouter initialEntries={["/admin/alerts"]}>
      <AlertDirectory />
    </MemoryRouter>,
  );
  expect(screen.getByText("No matching subscriptions")).toBeInTheDocument();
  expect(
    screen.getByText("Change the customer or status filter."),
  ).toBeInTheDocument();
});
