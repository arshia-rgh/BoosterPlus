import "../../tests/dialog";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import {
  AccountInventory,
  AddPlayoraAccountLink,
  InventoryDetail,
} from "./inventory";
import type { Listing } from "./model";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
const game = "11111111-1111-4111-8111-111111111111";
const base: Listing = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  submission_id: "",
  offer_id: "",
  origin: "playora",
  ownership: "playora",
  blockers: ["listing_price", "listing_terms", "publication"],
  version: 1,
  state: "draft",
  game: "Mobile Legends",
  slug: "mobile-legends",
  release_id: "",
  draft: {
    title: "Mythic account",
    description: "",
    region: "",
    rank: "",
    attributes: [],
    media_ids: [],
    currency: "USD",
    amount_minor: "",
    sale_terms: "Approved buyer sale terms for every account purchase.",
    transfer_requirements: "Approved buyer transfer requirements text.",
    dispute_terms: "Approved buyer dispute terms for every account.",
    acknowledgement_terms: "Approved buyer acknowledgement terms text.",
    dispute_hours: 168,
    delivery_min_hours: 0,
    delivery_max_hours: 0,
  },
};
const rows: Listing[] = [
  base,
  {
    ...base,
    id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    origin: "buy_first",
    submission_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    offer_id: "offer",
    seller_payout_confirmed: false,
    state: "draft",
    draft: { ...base.draft, title: "Bought account", amount_minor: "10500" },
  },
  {
    ...base,
    id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    origin: "consignment",
    ownership: "seller",
    submission_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
    offer_id: "offer2",
    state: "withdrawn",
    draft: { ...base.draft, title: "Seller account", amount_minor: "5250" },
  },
];
/** Staff may add an account from 768 px. */
function screenIs(size: "wide" | "phone") {
  vi.stubGlobal("matchMedia", () => ({
    matches: size === "wide",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}
const paths: string[] = [];
let detail: Listing = base;
beforeEach(() => {
  paths.length = 0;
  detail = structuredClone(base);
  HTMLElement.prototype.scrollIntoView = vi.fn();
  screenIs("wide");
  vi.mocked(useResource).mockImplementation((path) => {
    paths.push(path);
    if (path.startsWith("/admin/account-listings?"))
      return {
        data: {
          items: path.includes("ownership=seller")
            ? rows.filter((row) => row.ownership === "seller")
            : path.includes("state=sold")
              ? []
              : rows,
          next: "",
          counts: { playora: 2, seller: 1 },
        },
        error: null,
        loading: false,
        reload: vi.fn(),
      };
    if (path.startsWith("/admin/catalog/games"))
      return {
        data: {
          games: [
            {
              id: game,
              slug: "mobile-legends",
              name: "Mobile Legends",
              published: true,
              paused: false,
              archived: false,
            },
            {
              id: "22222222-2222-4222-8222-222222222222",
              slug: "closed",
              name: "Closed game",
              published: true,
              paused: true,
              archived: false,
            },
          ],
          next: "",
        },
        error: null,
        loading: false,
        reload: vi.fn(),
      };
    if (path.startsWith("/admin/account-listings/"))
      return { data: detail, error: null, loading: false, reload: vi.fn() };
    return { data: null, error: null, loading: true, reload: vi.fn() };
  });
});
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
function mount(entry: string) {
  const router = createMemoryRouter(
    [
      {
        path: "/admin/accounts",
        element: (
          <>
            <AddPlayoraAccountLink />
            <AccountInventory />
          </>
        ),
      },
      { path: "/admin/accounts/:id", element: <InventoryDetail /> },
    ],
    { initialEntries: [entry] },
  );
  return { ...render(<RouterProvider router={router} />), router };
}

it("separates ownership with server counts and says what is on sale", async () => {
  const { router } = mount("/admin/accounts");
  const group = await screen.findByRole("group", { name: "Ownership" });
  const choice = (name: string) => within(group).getByRole("button", { name });
  expect(choice("All (3)")).toHaveAttribute("aria-pressed", "true");
  expect(choice("PLAYORA-owned (2)")).toBeVisible();
  const cells = (title: string) =>
    within(
      screen.getByRole("link", { name: title }).closest("tr") as HTMLElement,
    )
      .getAllByRole("cell")
      .slice(1)
      .map((cell) => cell.textContent);
  expect(cells("Mythic account")).toEqual([
    "Draft",
    "Mobile Legends",
    "PLAYORA-owned",
    "No",
    "Price not set",
    "",
  ]);
  expect(cells("Bought account")).toEqual([
    "Draft",
    "Mobile Legends",
    "PLAYORA-owned",
    "NoSeller payout not confirmed yet.",
    "USD 105.00",
    "",
  ]);
  // The status shows the editor's own word for a withdrawn listing.
  expect(cells("Seller account").slice(0, 4)).toEqual([
    "Paused",
    "Mobile Legends",
    "Seller consignment",
    "No",
  ]);
  fireEvent.click(choice("Seller consignment (1)"));
  await waitFor(() => {
    expect(router.state.location.search).toBe("?owner=consignment");
  });
  expect(
    paths.filter((path) => path.startsWith("/admin/account-listings?")).at(-1),
  ).toContain("ownership=seller");
  expect(choice("Seller consignment (1)")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

it("counts a reserved account as on sale and a sold one as not", async () => {
  const [first, second] = [rows[0], rows[1]];
  rows[0] = { ...base, state: "reserved" };
  rows[1] = {
    ...base,
    id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
    state: "sold",
  };
  try {
    mount("/admin/accounts");
    const table = await screen.findByRole("table");
    const [, reserved, sold] = within(table).getAllByRole("row");
    expect(reserved).toHaveTextContent(/Reserved.*Yes/);
    expect(sold).toHaveTextContent(/Sold.*No/);
  } finally {
    rows.splice(0, 2, first as Listing, second as Listing);
  }
});

it("does not call an account on sale while its game sells none", async () => {
  const first = rows[0];
  rows[0] = { ...base, state: "published", blockers: ["game_unavailable"] };
  try {
    mount("/admin/accounts");
    const table = await screen.findByRole("table");
    expect(within(table).getAllByRole("row")[1]).toHaveTextContent(
      /Published.*No/,
    );
  } finally {
    rows.splice(0, 1, first as Listing);
  }
});

it("replaces an unknown ownership filter and offers a way out of an empty status view", async () => {
  const { router } = mount("/admin/accounts?owner=mine&state=sold");
  await waitFor(() => {
    expect(router.state.location.search).toBe("?state=sold");
  });
  expect(await screen.findByText("No listings are sold.")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Show all statuses" }));
  await waitFor(() => {
    expect(router.state.location.search).toBe("");
  });
});

it("creates one private draft and reuses its request key after an uncertain failure", async () => {
  const created = { ...base, id: "ffffffff-ffff-4fff-8fff-ffffffffffff" };
  vi.mocked(post)
    .mockRejectedValueOnce(new TypeError("Failed to fetch"))
    .mockResolvedValueOnce(created);
  const { router } = mount("/admin/accounts?owner=playora");
  fireEvent.click(
    await screen.findByRole("link", { name: "Add a PLAYORA account" }),
  );
  const select = await screen.findByLabelText("Game");
  await waitFor(() => {
    expect(select).toHaveFocus();
  });
  expect(
    screen.getByRole("option", { name: "Closed game (account sales off)" }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Create private draft" }));
  await waitFor(() => {
    expect(select).toHaveAttribute("aria-invalid", "true");
  });
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(select, { target: { value: game } });
  fireEvent.change(screen.getByLabelText("Public account title"), {
    target: { value: "Mythic account" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create private draft" }));
  expect(
    await screen.findByText(/couldn’t confirm the draft was created/),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Create private draft" }));
  await waitFor(() => {
    expect(router.state.location.pathname).toBe(
      "/admin/accounts/ffffffff-ffff-4fff-8fff-ffffffffffff",
    );
  });
  const [first, second] = vi.mocked(post).mock.calls;
  expect(first?.[0]).toBe("/admin/account-listings");
  expect(first?.[1]).toEqual(second?.[1]);
  expect(first?.[1]).toMatchObject({ game_id: game, title: "Mythic account" });
  expect(router.state.location.state).toEqual({
    inventorySearch: "owner=playora",
  });
});

it("asks before discarding a typed new listing", async () => {
  mount("/admin/accounts");
  fireEvent.click(
    await screen.findByRole("link", { name: "Add a PLAYORA account" }),
  );
  fireEvent.change(await screen.findByLabelText("Public account title"), {
    target: { value: "Typed" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(
    await screen.findByRole("heading", { name: "Discard this new listing?" }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Discard new listing" }));
  await waitFor(() => {
    expect(screen.queryByLabelText("Public account title")).toBeNull();
  });
  await waitFor(() => {
    expect(
      screen.getByRole("link", { name: "Add a PLAYORA account" }),
    ).toHaveFocus();
  });
});

it("edits a PLAYORA listing without seller agreement, selling progress or chat images", async () => {
  mount(`/admin/accounts/${base.id}?section=details`);
  expect(await screen.findByText("Created by staff")).toBeVisible();
  expect(screen.getByText("No seller payout.")).toBeVisible();
  expect(
    screen.queryByRole("link", { name: "Seller agreement and sale progress" }),
  ).toBeNull();
  expect(
    screen.getByLabelText("Account base price (USD)"),
  ).toHaveAccessibleDescription("The buyer pays 5% more.");
  expect(paths.some((path) => path.startsWith("/admin/submissions/"))).toBe(
    false,
  );
  fireEvent.click(screen.getByRole("link", { name: "Listing media" }));
  expect(await screen.findByText("Shown on account cards.")).toBeVisible();
  expect(
    screen.getByLabelText("Card picture: Add picture"),
  ).toBeInTheDocument();
  // PLAYORA-owned listings have no seller originals.
  expect(screen.queryByText(/Seller originals/)).toBeNull();
  expect(screen.queryByText("Existing artwork path")).toBeNull();
  expect(paths.some((path) => path.includes("/conversations/"))).toBe(false);
  fireEvent.click(screen.getByRole("link", { name: "Preview & publication" }));
  expect(
    await screen.findByRole("link", {
      name: "Check the listing price and commissions",
    }),
  ).toBeVisible();
  expect(
    screen.getByLabelText(/I confirm PLAYORA owns this account/),
  ).toBeVisible();
});

it("shows the closed-sales message when publication is refused for the game", async () => {
  detail = {
    ...structuredClone(base),
    blockers: ["publication"],
    draft: {
      ...base.draft,
      description: "A complete reviewed account description.",
      region: "Europe",
      rank: "Mythic",
      amount_minor: "10500",
      commission: {
        version: "account_commission_v1",
        base_minor: "10000",
        fee_minor: "500",
        total_minor: "10500",
      },
      delivery_min_hours: 1,
      delivery_max_hours: 24,
    },
  };
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(
      new APIError(
        "Account sales are off for this game. Turn on its Accounts service in the catalog, then publish.",
      ),
      { status: 409, code: "resale_game_unavailable" },
    ),
  );
  mount(`/admin/accounts/${base.id}?section=publication`);
  fireEvent.click(
    await screen.findByLabelText(/I confirm PLAYORA owns this account/),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Preview saved listing" }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Publish account listing" }),
  );
  expect(await screen.findByText(/Account sales are off/)).toBeVisible();
  expect(post).toHaveBeenCalledWith(
    `/admin/account-listings/${base.id}/publish`,
    expect.objectContaining({ public_reviewed: true }),
    expect.anything(),
  );
});

it("lists inventory as table rows and opens the add dialog from the page action's URL", async () => {
  const { router } = mount("/admin/accounts?owner=playora");
  expect(
    await screen.findByRole("table", { name: "Account inventory" }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("link", { name: "Add a PLAYORA account" }));
  await waitFor(() => {
    expect(router.state.location.search).toBe("?owner=playora&new=1");
  });
  const dialog = await screen.findByRole("dialog", {
    name: "Add a PLAYORA account",
  });
  expect(within(dialog).getByLabelText("Public account title")).toBeVisible();
});

it("adds no account on a phone, even from the dialog's own link (R-088)", async () => {
  screenIs("phone");
  mount("/admin/accounts?new=1");
  expect(
    await screen.findByRole("table", { name: "Account inventory" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).toBeNull();
});
