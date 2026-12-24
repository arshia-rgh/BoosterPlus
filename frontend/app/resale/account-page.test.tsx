import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import {
  createMemoryRouter,
  MemoryRouter,
  Route,
  RouterProvider,
  Routes,
} from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import "../../tests/dialog";
import { APIError, command, get, post } from "../identity/api";
import {
  SaveAccountButton,
  SavedAccountsProvider,
} from "../orders/save-account";
import AskAccount from "../support/ask-account";
import { AccountPage, BuyRows } from "./account-page";
import { AccountAlertCard } from "../availability/account-alert-card";
import { FeaturedAccounts } from "../catalog/featured-accounts";
import { AccountMarket } from "./market";
import { MarketCard } from "./market-card";
import type { PublicListing } from "./model";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  command: vi.fn(),
  get: vi.fn(),
  post: vi.fn(),
}));
const listing: PublicListing = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  release_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  game: "Mobile Legends",
  slug: "mobile-legends",
  state: "published",
  images: [],
  product: {
    title: "Reviewed account",
    description: "",
    region: "",
    rank: "Unlisted rank",
    attributes: [],
    media_ids: [],
    currency: "USD",
    amount_minor: "10395",
    sale_terms: "Sale",
    transfer_requirements: "Transfer",
    dispute_terms: "Dispute",
    acknowledgement_terms: "Receipt",
    dispute_hours: 48,
    delivery_min_hours: 1,
    delivery_max_hours: 24,
    commission: {
      version: "account_commission_v1",
      base_minor: "9900",
      fee_minor: "495",
      total_minor: "10395",
    },
  },
};
const session = { user: { id: "buyer" }, mfa_required: false };
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path === "/auth/session" ? session : { favorites: [], next: "" },
    ),
  );
});
const page = (children: React.ReactNode) =>
  render(
    <MemoryRouter initialEntries={["/accounts?rank=Epic"]}>
      <Routes>
        <Route path="/accounts" element={children} />
        <Route path="/login" element={<h1>Sign in</h1>} />
        <Route path="/support/:id" element={<h1>Conversation</h1>} />
      </Routes>
    </MemoryRouter>,
  );
const heart = () =>
  screen.getByRole("button", { name: "Save this account: Reviewed account" });

it("adds up: price, 5% commission and total without a discount", () => {
  page(<BuyRows listing={listing} />);
  const rows = [
    ...document.querySelectorAll<HTMLElement>(".account-buy-rows > div"),
  ].map((row) => row.textContent);
  expect(rows).toEqual([
    "Account priceUSD 99.00",
    "Buyer commission (5%)USD 4.95",
    "Total priceUSD 103.95",
  ]);
});

it("saves and removes an account with its heart", async () => {
  vi.mocked(post).mockResolvedValue({ id: "favorite" });
  vi.mocked(command).mockResolvedValue(undefined);
  page(
    <SavedAccountsProvider>
      <SaveAccountButton listing={listing} />
    </SavedAccountsProvider>,
  );
  await waitFor(() => {
    expect(get).toHaveBeenCalledTimes(2);
  });
  fireEvent.click(heart());
  await waitFor(() => {
    expect(heart()).toHaveAttribute("aria-pressed", "true");
  });
  expect(vi.mocked(post).mock.calls[0]?.[1]).toEqual({
    kind: "account",
    slug: "mobile-legends",
    service: "",
    package: listing.id,
  });
  await waitFor(() => {
    expect(heart()).not.toHaveAttribute("aria-busy");
  });
  fireEvent.click(heart());
  await waitFor(() => {
    expect(heart()).toHaveAttribute("aria-pressed", "false");
  });
  expect(command).toHaveBeenCalledWith("/me/favorites/favorite/remove");
});

it("says under the card when saving failed, and leaves the heart as it was", async () => {
  vi.mocked(post).mockRejectedValue(new APIError("Unavailable"));
  page(
    <SavedAccountsProvider>
      <SaveAccountButton listing={listing} />
    </SavedAccountsProvider>,
  );
  fireEvent.click(heart());
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(heart()).toHaveAttribute("aria-pressed", "false");
});

it("sends a signed-out visitor to sign in instead of saving", async () => {
  vi.mocked(get).mockResolvedValue({ user: null, mfa_required: false });
  page(
    <SavedAccountsProvider>
      <SaveAccountButton listing={listing} />
    </SavedAccountsProvider>,
  );
  await waitFor(() => {
    expect(get).toHaveBeenCalled();
  });
  await Promise.resolve();
  fireEvent.click(heart());
  await screen.findByRole("heading", { name: "Sign in" });
  expect(post).not.toHaveBeenCalled();
});

it("shows the game's art without a picture, and leaves missing facts out", () => {
  page(
    <ul>
      <MarketCard
        listing={listing}
        heading="h2"
        market=""
        globalMarket={false}
        eager={false}
      />
    </ul>,
  );
  expect(
    document.querySelector(".market-card-art img")?.getAttribute("src"),
  ).toBe("/catalog-assets/game-mlbb-640.jpg");
  expect(screen.getByText("Unlisted rank")).toBeVisible();
  expect(document.querySelector(".market-card-facts")).toBeEmptyDOMElement();
});

it.each([
  ["mobile-legends", "lazy"],
  [undefined, "eager"],
])(
  "lets the picture behind a game's heading load before the cards (%s)",
  async (gameSlug, loading) => {
    const image = `/api/v1/accounts/${listing.id}/images/0?release=${listing.release_id}`;
    vi.mocked(get).mockImplementation((path) =>
      Promise.resolve(
        path.startsWith("/accounts?")
          ? { items: [{ ...listing, images: [image] }], games: [], next: "" }
          : path === "/auth/session"
            ? session
            : { items: [], games: [], regions: [], ranks: [], next: "" },
      ),
    );
    render(
      <RouterProvider
        router={createMemoryRouter([
          { path: "/", element: <AccountMarket gameSlug={gameSlug} /> },
        ])}
      />,
    );
    const card = await screen.findByRole("link", { name: "Reviewed account" });
    expect(card.closest("li")?.querySelector("img")).toHaveAttribute(
      "loading",
      loading,
    );
  },
);

it("asks for a question before sending, and never repeats one that may have gone", async () => {
  page(<AskAccount listing={listing.id} person="buyer" close={vi.fn()} />);
  const field = await screen.findByLabelText("Your question");
  expect(field).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Send question" }));
  expect(await screen.findByText("Write your question.")).toBeVisible();
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(field, { target: { value: "Is the email changeable?" } });
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("down"), { status: 503 }),
  );
  for (const sends of [1, 2]) {
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));
    await waitFor(() => {
      expect(post).toHaveBeenCalledTimes(sends);
      expect(screen.getByRole("alert")).toHaveTextContent(
        "We couldn’t confirm whether your question was sent. Check Messages before you send it again.",
      );
    });
  }
  expect(field).toHaveValue("Is the email changeable?");
  const [first, second] = vi.mocked(post).mock.calls;
  expect(second).toEqual(first);
});

// Card #936: a question that may have gone gets another warning than a typed one.
it("asks before it closes on a typed question, and closes an empty one at once", async () => {
  const close = vi.fn();
  page(<AskAccount listing={listing.id} person="buyer" close={close} />);
  const field = await screen.findByLabelText("Your question");
  const cancel = screen.getByRole("button", { name: "Cancel" });
  fireEvent.change(field, { target: { value: "  " } });
  fireEvent.click(cancel);
  expect(close).toHaveBeenCalledTimes(1);
  fireEvent.change(field, { target: { value: "Is the email changeable?" } });
  fireEvent.click(cancel);
  expect(
    screen.getByRole("alertdialog", { name: "Discard your message?" }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Keep writing" }));
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("down"), { status: 503 }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Send question" }));
  await waitFor(() => {
    expect(field).toBeDisabled();
    expect(cancel).toBeEnabled();
  });
  fireEvent.click(cancel);
  const question = screen.getByRole("alertdialog", {
    name: "We don’t know yet if your message was sent",
  });
  expect(question).toHaveAccessibleDescription(
    "Your message may already be sent. Go back to retry it safely. Closing doesn’t cancel it.",
  );
  fireEvent.click(within(question).getByRole("button", { name: "Go back" }));
  expect(field).toHaveValue("Is the email changeable?");
  expect(close).toHaveBeenCalledTimes(1);
  fireEvent.click(cancel);
  fireEvent.click(
    within(screen.getByRole("alertdialog")).getByRole("button", {
      name: "Close",
    }),
  );
  expect(close).toHaveBeenCalledTimes(2);
});

it("shows eight skins, then all of them, and keeps the keyboard's place", () => {
  const names = Array.from({ length: 11 }, (_, i) => `Skin ${String(i + 1)}`);
  const product = {
    ...listing.product,
    skin_count: 40,
    skin_collection: {
      schema_version: 1,
      groups: [{ category: "Epic", count: "11", names }],
    },
  };
  page(<AccountPage listing={{ ...listing, product }} purchase={null} />);
  const list = screen.getByText("Skin 1").closest("ul");
  expect(list?.children).toHaveLength(8);
  expect(screen.getByText("11 of 40 listed")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Show all 11 skins" }));
  expect(list?.children).toHaveLength(11);
  expect(list).toHaveFocus();
  expect(screen.queryByRole("button", { name: /Show all/ })).toBeNull();
});

it("puts the video second and opens every picture from the third", () => {
  const image = (n: number) =>
    `/api/v1/images/00000000-0000-4000-8000-00000000000${String(n)}`;
  const id = "00000000-0000-4000-8000-00000000000";
  page(
    <AccountPage
      listing={{
        ...listing,
        images: [image(1), image(2), image(3)],
        video: {
          url: `/api/v1/videos/${id}8`,
          duration_ms: 42_000,
          width: 1280,
          height: 720,
        },
      }}
      purchase={null}
    />,
  );
  const tiles = within(
    screen.getByRole("region", { name: "Account gallery" }),
  ).getAllByRole("button");
  expect(tiles.map((tile) => tile.getAttribute("aria-label"))).toEqual([
    "Open picture 1 of 4",
    "Play video, 0:42",
    "Open all 4 pictures",
  ]);
  const last = tiles[2];
  if (!last) throw new Error("No third tile");
  fireEvent.click(last);
  const viewer = screen.getByRole("dialog", { name: "Account media" });
  expect(viewer).toHaveTextContent("3 of 4");
  fireEvent.click(within(viewer).getByRole("button", { name: /Close/ }));
  expect(viewer).not.toHaveAttribute("open");
});

it("saves an alert from the list's filters and moves to the note", async () => {
  vi.mocked(get).mockResolvedValue({ regions: ["EU"], ranks: ["Epic"] });
  vi.mocked(post).mockResolvedValue({});
  page(
    <AccountAlertCard
      slug="mobile-legends"
      params={new URLSearchParams("rank=Epic&max_minor=1901")}
    />,
  );
  const open = screen.getByRole("button", { name: "Save account alert" });
  open.focus();
  fireEvent.click(open);
  const dialog = await screen.findByRole("dialog", {
    name: "Account availability alerts",
  });
  expect(within(dialog).getByLabelText("Account rank")).toHaveValue("Epic");
  expect(within(dialog).getByLabelText("Maximum price (USD)")).toHaveValue(
    "19.01",
  );
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(open).toHaveFocus();
  fireEvent.click(open);
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "Save account alert",
    }),
  );
  const manage = await screen.findByRole("link", {
    name: "Manage your alerts",
  });
  expect(manage).toHaveAttribute("href", "/availability");
  expect(manage.closest("[tabindex]")).toHaveFocus();
  expect(screen.queryByRole("dialog")).toBeNull();
});

it.each([
  [2, "published"],
  [0, "reserved"],
])("draws %i highlights when the second one is %s", async (cards, second) => {
  vi.mocked(get).mockImplementation((path) => {
    if (path === "/auth/session") return Promise.resolve(session);
    if (path === "/accounts/one") return Promise.resolve(listing);
    if (path === "/accounts/two")
      return Promise.resolve({
        ...listing,
        id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
        state: second,
      });
    return Promise.reject(new APIError("down"));
  });
  const router = createMemoryRouter([
    {
      path: "/",
      element: (
        <FeaturedAccounts value={["one", "two"]}>
          <AccountMarket gameSlug="mobile-legends" />
        </FeaturedAccounts>
      ),
    },
  ]);
  render(<RouterProvider router={router} />);
  await waitFor(() => {
    expect(get).toHaveBeenCalledWith(
      "/accounts/two",
      expect.anything(),
      "customer",
      expect.anything(),
    );
  });
  if (cards)
    expect(
      within(
        await screen.findByRole("region", { name: "Account highlights" }),
      ).getAllByRole("listitem"),
    ).toHaveLength(cards);
  else {
    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeVisible();
    });
    expect(screen.queryByText("Account highlights")).toBeNull();
  }
});
