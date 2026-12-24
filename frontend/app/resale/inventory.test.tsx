import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setConnection } from "../ui/connection-notice-store";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { PageHeader, PageTitleProvider } from "../ui/page-header";
import { InventoryDetail } from "./inventory";
import type { Listing } from "./model";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
const id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const fixture: Listing = {
  id,
  submission_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  offer_id: "offer",
  origin: "consignment",
  ownership: "seller",
  version: 1,
  state: "draft",
  game: "Game",
  slug: "game",
  release_id: "",
  draft: {
    title: "Reviewed listing",
    description: "Ordinary account description",
    region: "Europe",
    rank: "Advanced",
    attributes: [],
    media_ids: [],
    currency: "USD",
    amount_minor: "5250",
    commission: {
      version: "account_commission_v1",
      base_minor: "5000",
      fee_minor: "250",
      total_minor: "5250",
    },
    sale_terms: "Sale terms reviewed for this specific account",
    transfer_requirements: "Protected account delivery checklist",
    dispute_terms: "Dispute terms reviewed for this account",
    acknowledgement_terms: "Confirm receipt after the access checks",
    dispute_hours: 48,
    delivery_min_hours: 1,
    delivery_max_hours: 24,
  },
};
const reload = vi.fn();
let row: Listing;
let error: unknown = null;
beforeEach(() => {
  row = structuredClone(fixture);
  error = null;
  HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.startsWith("/admin/account-listings/") && !error ? row : null,
    error: path.startsWith("/admin/account-listings/") ? error : null,
    loading: false,
    reload,
  }));
});
afterEach(() => vi.clearAllMocks());
// The page's buttons sit in its header, which the route supplies.
const page = (router: ReturnType<typeof createMemoryRouter>) => (
  <PageTitleProvider>
    <PageHeader title="Account listing" afterSlot />
    <RouterProvider router={router} />
  </PageTitleProvider>
);
function mount(section = "details") {
  const router = createMemoryRouter(
    [
      { path: "/admin/accounts/:id", element: <InventoryDetail /> },
      {
        path: "/admin/submissions/:id",
        element: <h1>Seller agreement destination</h1>,
      },
    ],
    {
      initialEntries: [
        {
          pathname: `/admin/accounts/${id}`,
          search: `?section=${section}`,
          state: { inventorySearch: "state=draft&after=cursor" },
        },
      ],
    },
  );
  return { ...render(page(router)), router };
}
const variant = (name: string) =>
  // A shared button keeps its busy words beside its label.
  screen
    .getAllByText(name)[0]
    ?.closest(".btn, .ui-button")
    ?.getAttribute("data-variant");
it("shows the page's buttons while the account still loads, so nothing moves", () => {
  vi.mocked(useResource).mockReturnValue({
    data: null,
    error: null,
    loading: true,
    reload,
  });
  mount();
  expect(screen.getByText("Checking current inventory…")).toBeVisible();
  expect(
    screen.getByRole("button", { name: /Refresh inventory item/ }),
  ).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Save account listing" }),
  ).toBeDisabled();
});
it("draws saving and the next tab as the primaries while editing (canvas AdmAccount)", () => {
  mount();
  expect(variant("Save account listing")).toBe("primary");
  expect(variant("Continue to listing media")).toBe("primary");
  expect(variant("Refresh inventory item")).toBe("secondary");
});
it("moves to the next section's tab when continuing from the end of one", async () => {
  mount();
  fireEvent.click(
    screen.getByRole("link", { name: "Continue to listing media" }),
  );
  await waitFor(() => {
    expect(screen.getByRole("link", { name: "Listing media" })).toHaveFocus();
  });
});
it("keeps Publish primary, and Save off until something changed (canvas AdmAccount)", () => {
  mount("publication");
  expect(variant("Publish account listing")).toBe("primary");
  expect(
    screen.getByRole("button", { name: "Save account listing" }),
  ).toBeDisabled();
});
it("keeps saving out of reach while an order holds the account", () => {
  row.state = "reserved";
  mount();
  expect(screen.getByText(/inventory is locked/)).toBeVisible();
  expect(screen.getByLabelText("Public account title")).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Save account listing" }),
  ).toBeDisabled();
});
it.each(["reserved", "sold"])(
  "leaves publishing out of a %s account, but keeps its preview",
  (state) => {
    row.state = state;
    mount("publication");
    expect(screen.queryByText("Before publishing")).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Publish account listing" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Preview saved listing" }),
    ).toBeEnabled();
  },
);
it("keeps the edited base and one validation summary when the server rejects a consignment reprice", async () => {
  row.draft.dispute_hours = 168;
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(
      new APIError("Review the highlighted account details before continuing."),
      {
        status: 422,
        code: "resale_invalid",
        issues: [
          {
            path: "product.commission.base_minor",
            message: "Use the accepted seller base.",
          },
        ],
      },
    ),
  );
  mount();
  const input = await screen.findByLabelText("Account base price (USD)");
  fireEvent.change(input, { target: { value: "60" } });
  fireEvent.click(screen.getByRole("button", { name: "Save account listing" }));
  await waitFor(() => expect(input).toHaveFocus());
  expect(input).toHaveValue("60");
  expect(input).toHaveAccessibleDescription(/Use the accepted seller base/);
  expect(
    screen.getAllByRole("link", { name: /Use the accepted seller base/ }),
  ).toHaveLength(1);
  expect(
    screen.queryByText(/The service is unavailable/),
  ).not.toBeInTheDocument();
  expect(post).toHaveBeenCalledOnce();
});
it("keeps local listing drafts and requires an explicit choice before leaving the record", async () => {
  const { router } = mount();
  fireEvent.change(screen.getByLabelText("Public account title"), {
    target: { value: "Unsaved listing title" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Buyer terms" }));
  await screen.findByLabelText("Buyer sale terms");
  fireEvent.click(screen.getByRole("link", { name: "Listing details" }));
  expect(await screen.findByLabelText("Public account title")).toHaveValue(
    "Unsaved listing title",
  );
  fireEvent.click(
    screen.getByRole("link", { name: row.submission_id.slice(0, 8) }),
  );
  expect((await screen.findByRole("alert")).parentElement).toHaveFocus();
  expect(router.state.location.pathname).toBe(`/admin/accounts/${id}`);
  fireEvent.click(screen.getByRole("button", { name: "Stay with this draft" }));
  expect(screen.getByLabelText("Public account title")).toHaveValue(
    "Unsaved listing title",
  );
  fireEvent.click(
    screen.getByRole("link", { name: row.submission_id.slice(0, 8) }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Discard draft and leave" }),
  );
  await screen.findByRole("heading", { name: "Seller agreement destination" });
  expect(router.state.location.state).toEqual({
    inventoryID: id,
    inventorySection: "details",
    inventorySearch: "state=draft&after=cursor",
  });
  expect(post).not.toHaveBeenCalled();
});
it("retains an ordinary draft during a recoverable failure but removes it after access loss", async () => {
  const view = mount();
  fireEvent.change(screen.getByLabelText("Public account title"), {
    target: { value: "Retained ordinary draft" },
  });
  error = Object.assign(new APIError("Connection unavailable"), {
    status: 503,
  });
  view.rerender(page(view.router));
  // A local navigation forces the resource consumer to observe the changed fixture.
  await act(async () => {
    await view.router.navigate(`?section=terms`);
  });
  expect(screen.getByText(/listing is hidden while/)).toBeVisible();
  // Only the title and one notice stay (#919).
  expect(
    screen.getByRole("heading", { level: 1, name: "Account listing" }),
  ).toBeVisible();
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  for (const name of ["Refresh inventory item", "Save account listing"])
    expect(screen.queryByRole("button", { name })).toBeNull();
  // The page closes with its drafts, so the promise goes (#907).
  const retry = vi.fn();
  act(() => {
    setConnection({
      phase: "lost",
      trying: false,
      tries: 0,
      closesAt: new Date(2026, 11, 23, 14, 5).getTime(),
      entry: false,
      retry,
      dismiss: vi.fn(),
    });
  });
  // A link that stays still asks before the draft is lost.
  await act(async () => {
    await view.router.navigate("/admin/submissions/other");
  });
  expect(screen.getByText("Keep your listing draft?")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Stay with this draft" }));
  expect(screen.queryByText("Keep your listing draft?")).toBeNull();
  expect(screen.queryByText(/listing is hidden while/)).toBeNull();
  expect(screen.getByText(/Reconnect by 14:05/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalledTimes(1);
  act(() => {
    setConnection(null);
  });
  error = null;
  await act(async () => {
    await view.router.navigate(`?section=details`);
  });
  expect(await screen.findByLabelText("Public account title")).toHaveValue(
    "Retained ordinary draft",
  );
  error = Object.assign(new APIError("Access denied"), { status: 403 });
  await act(async () => {
    await view.router.navigate(`?section=terms`);
  });
  expect(await screen.findByText(/Inventory access changed/)).toBeVisible();
  expect(
    screen.queryByDisplayValue("Retained ordinary draft"),
  ).not.toBeInTheDocument();
});
it("does not publish unsaved or unpreviewed changes and preserves the original revision on conflict", async () => {
  mount();
  fireEvent.change(screen.getByLabelText("Public account title"), {
    target: { value: "Edited listing" },
  });
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("Listing changed"), { status: 409 }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Save account listing" }));
  await screen.findByText("Listing changed");
  expect(post).toHaveBeenCalledWith(
    `/admin/account-listings/${id}/save`,
    expect.objectContaining({ version: 1 }),
    expect.anything(),
  );
  fireEvent.click(screen.getByRole("link", { name: "Preview & publication" }));
  fireEvent.click(
    await screen.findByLabelText(/I reviewed every public field/),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Preview saved listing" }),
  );
  await screen.findByRole("heading", {
    name: "Customer preview · private draft",
  });
  // Another person's change is on the server: publishing waits for a refresh.
  expect(
    screen.getByRole("button", { name: "Publish account listing" }),
  ).toBeDisabled();
  await waitFor(() => {
    expect(post).toHaveBeenCalledOnce();
  });
});

it("names a listing without a title in its preview", async () => {
  row.draft.title = "";
  mount("publication");
  fireEvent.click(
    screen.getByRole("button", { name: "Preview saved listing" }),
  );
  const preview = await screen.findByRole("region", {
    name: "Private staff listing preview",
  });
  const headings = within(preview).getAllByRole("heading");
  expect(headings.map((heading) => heading.textContent)).not.toContain("");
  expect(
    within(preview).getAllByRole("heading", { name: "Untitled account" }),
  ).toHaveLength(2);
});

it("reveals the invalid listing section and preserves the other draft fields", async () => {
  mount();
  await screen.findByLabelText("Public account title");
  fireEvent.change(screen.getByLabelText("Public account title"), {
    target: { value: "" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Buyer terms" }));
  fireEvent.change(screen.getByLabelText("Buyer sale terms"), {
    target: { value: "These terms stay while correcting the title." },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save account listing" }));
  await waitFor(() => {
    expect(screen.getByLabelText("Public account title")).toHaveFocus();
  });
  expect(screen.getByLabelText("Public account title")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("link", { name: "Buyer terms" }));
  expect(screen.getByLabelText("Buyer sale terms")).toHaveValue(
    "These terms stay while correcting the title.",
  );
});

const publish = () => {
  fireEvent.click(
    screen.getByRole("button", { name: "Publish account listing" }),
  );
};
function ready() {
  row.origin = "playora";
  row.ownership = "playora";
  row.submission_id = "";
  row.offer_id = "";
  row.blockers = [];
  row.draft.dispute_hours = 168;
  row.draft.hero_count = 118;
  row.draft.skin_count = 214;
  row.draft.thumbnail_id = "00000000-0000-4000-8000-000000000001";
}

it("publishes only after every item is done and the box is ticked", async () => {
  ready();
  mount("publication");
  publish();
  expect(await screen.findByText(/Finish the items marked/)).toBeVisible();
  expect(
    screen.getByRole("region", { name: "Before publishing" }),
  ).toHaveFocus();
  fireEvent.click(
    screen.getByRole("button", { name: "Preview the saved listing" }),
  );
  expect(screen.queryByText(/Finish the items marked/)).toBeNull();
  publish();
  const box = screen.getByLabelText(/I confirm PLAYORA owns this account/);
  await waitFor(() => {
    expect(box).toHaveFocus();
  });
  // Named on its own box, not again at the top of the page (DESIGN §6.9).
  expect(screen.getAllByText("Tick this box to continue.")).toHaveLength(1);
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(box);
  vi.mocked(post).mockResolvedValueOnce({
    ...row,
    version: 2,
    state: "published",
    release_id: "release",
  });
  publish();
  const note = await screen.findByText(
    "Published. Buyers can now find this account on the Game Accounts page.",
  );
  await waitFor(() => {
    expect(note.closest("[tabindex]")).toHaveFocus();
  });
  expect(screen.queryByText("Before publishing")).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Publish account listing" }),
  ).toBeNull();
});

it("offers to pause only a live listing, and pausing keeps unsaved edits", async () => {
  ready();
  const view = mount("publication");
  expect(screen.queryByText("Pause public listing")).toBeNull();
  view.unmount();
  row.state = "published";
  mount();
  fireEvent.change(screen.getByLabelText("Public account title"), {
    target: { value: "Unsaved title" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Preview & publication" }));
  // Unsaved changes are not public: the checklist is back.
  expect(await screen.findByText("Save your listing changes")).toBeVisible();
  vi.mocked(post).mockResolvedValueOnce({
    ...row,
    version: 2,
    state: "withdrawn",
  });
  fireEvent.click(screen.getByRole("button", { name: "Pause public listing" }));
  expect(await screen.findByText(/This listing is paused/)).toBeVisible();
  expect(screen.queryByText("Pause public listing")).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "Listing details" }));
  expect(await screen.findByLabelText("Public account title")).toHaveValue(
    "Unsaved title",
  );
  // The next save goes against the paused version.
  vi.mocked(post).mockResolvedValueOnce({ ...row, version: 3 });
  fireEvent.click(screen.getByRole("button", { name: "Save account listing" }));
  await waitFor(() => {
    expect(post).toHaveBeenLastCalledWith(
      `/admin/account-listings/${id}/save`,
      expect.objectContaining({ version: 2 }),
      expect.anything(),
    );
  });
});

it("offers publishing again while saved changes are not public yet", () => {
  ready();
  row.state = "published";
  row.unpublished_changes = true;
  mount("publication");
  expect(screen.getByText(/Publishing again replaces/)).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Publish account listing" }),
  ).toBeEnabled();
  expect(
    screen.getByRole("button", { name: "Pause public listing" }),
  ).toBeEnabled();
});

it("does not say that buyers can find an account whose game sells none", () => {
  ready();
  row.state = "published";
  row.blockers = ["game_unavailable"];
  mount("publication");
  expect(screen.getByText(/buyers can’t see this account/)).toBeVisible();
  expect(screen.queryByText(/Buyers can now find/)).toBeNull();
});

it("removes a characteristic and keeps the keyboard's place", async () => {
  row.draft.attributes = [{ label: "Emblems", value: "Maxed" }];
  mount();
  fireEvent.click(
    screen.getByRole("button", { name: "Remove characteristic 1" }),
  );
  expect(screen.queryByLabelText("Characteristic 1 name")).toBeNull();
  await waitFor(() => {
    expect(
      screen.getByRole("button", { name: "Add account characteristic" }),
    ).toHaveFocus();
  });
});
