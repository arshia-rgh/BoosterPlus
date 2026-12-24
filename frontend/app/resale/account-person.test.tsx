import "../../tests/dialog";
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
import { afterEach, expect, it, vi } from "vitest";
import { liveSession } from "../../tests/another-person";
import {
  SaveAccountButton,
  SavedAccountsProvider,
} from "../orders/save-account";
import { AccountProduct } from "./account-product";
import { AccountMarket, PausedMarket } from "./market";

vi.mock("../identity/api", async (original) => {
  const actual = await original<typeof import("../identity/api")>();
  return { ...actual, get: vi.fn(actual.get), post: vi.fn(actual.post) };
});
afterEach(() => {
  vi.unstubAllGlobals();
});
const listing = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  release_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  game: "Game",
  slug: "game",
  state: "published",
  images: [],
  product: {
    title: "Reviewed account",
    description: "",
    region: "Europe",
    rank: "Advanced",
    attributes: [],
    media_ids: [],
    currency: "USD",
    amount_minor: "5000",
    sale_terms: "Sale",
    transfer_requirements: "Transfer",
    dispute_terms: "Dispute",
    acknowledgement_terms: "Receipt",
    dispute_hours: 48,
    delivery_min_hours: 1,
    delivery_max_hours: 24,
  },
};
const answer = (url: string) =>
  url.includes("/me/favorites") ? { favorites: [], next: "" } : listing;
const asSomeoneElse = /You’re now signed in as someone else/;

async function writeQuestion() {
  const live = await liveSession("customer", answer);
  render(
    <MemoryRouter initialEntries={["/" + listing.id]}>
      <Routes>
        <Route path="/:id" element={<AccountProduct gameSlug="game" />} />
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Ask about this account" }),
  );
  fireEvent.change(await screen.findByLabelText("Your question"), {
    target: { value: "A private question" },
  });
  return live;
}
const send = () => {
  fireEvent.click(screen.getByRole("button", { name: "Send question" }));
};

it("never sends one person's question as the next person", async () => {
  const live = await writeQuestion();
  live.id = "second-person";
  send();
  expect(await screen.findByText(asSomeoneElse)).toBeVisible();
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  expect(live.writes).toEqual([]);
  fireEvent.click(
    await screen.findByRole("button", { name: "Ask about this account" }),
  );
  expect(await screen.findByLabelText("Your question")).toHaveValue("");
});

it("keeps the question its writer's own after a sign-out", async () => {
  const live = await writeQuestion();
  live.id = "";
  send();
  expect(await screen.findByRole("alert")).toBeVisible();
  live.id = "second-person";
  send();
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  expect(live.writes).toEqual([]);
});

it("keeps the question its writer's own while the sign-in can't be read", async () => {
  const live = await writeQuestion();
  live.id = "second-person";
  const read = vi.mocked(fetch).getMockImplementation();
  let reads = 0;
  vi.mocked(fetch).mockImplementation((url, init) =>
    // The send's own check answers; the page's reading after it fails.
    (url as string).endsWith("/session") && ++reads === 2
      ? Promise.resolve(new Response("{}", { status: 503 }))
      : (read?.(url, init) ?? Promise.reject(new TypeError("Offline"))),
  );
  send();
  expect(
    await within(screen.getByRole("dialog")).findByText(asSomeoneElse),
  ).toBeVisible();
  expect(screen.queryByText(/couldn’t confirm/)).not.toBeInTheDocument();
  await waitFor(() => {
    expect(reads).toBeGreaterThan(1);
  });
  if (screen.queryByRole("button", { name: "Send question" })) send();
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(live.writes).toEqual([]);
});

it("never saves an account for the next person", async () => {
  const live = await liveSession("customer", answer);
  render(
    <MemoryRouter>
      <SavedAccountsProvider>
        <SaveAccountButton listing={listing} />
      </SavedAccountsProvider>
    </MemoryRouter>,
  );
  await waitFor(() => {
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/me/favorites"),
      expect.anything(),
    );
  });
  live.id = "second-person";
  const heart = screen.getByRole("button", { name: /Save this account/ });
  fireEvent.click(heart);
  expect(await screen.findByRole("alert")).toHaveTextContent(asSomeoneElse);
  expect(live.writes).toEqual([]);
  expect(heart).toHaveAttribute("aria-pressed", "false");
});

it.each([
  ["a paused game", <PausedMarket key="" gameSlug="game" />, "published"],
  ["the list", <AccountMarket key="" gameSlug="game" />, "published"],
  ["a reserved account", <AccountProduct key="" gameSlug="game" />, "reserved"],
])(
  "never saves an alert with the consent of someone else, from %s",
  async (_, element, state) => {
    const live = await liveSession("customer", (url) => {
      if (url.includes("/accounts/filters")) return { regions: [], ranks: [] };
      if (url.includes("/accounts/" + listing.id)) return { ...listing, state };
      return { favorites: [], items: [], next: "" };
    });
    render(
      <RouterProvider
        router={createMemoryRouter([{ path: "/:id", element }], {
          initialEntries: ["/" + listing.id],
        })}
      />,
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: state === "reserved" ? "Get alerts" : "Save account alert",
      }),
    );
    const dialog = within(await screen.findByRole("dialog"));
    // The window has read who opened it.
    await new Promise((resolve) => setTimeout(resolve, 50));
    fireEvent.click(dialog.getByRole("checkbox"));
    live.id = "second-person";
    const save = () => {
      fireEvent.click(
        dialog.getByRole("button", { name: "Save account alert" }),
      );
    };
    save();
    await waitFor(() => {
      expect(dialog.getByRole("checkbox")).not.toBeChecked();
    });
    expect(dialog.getByText(asSomeoneElse)).toBeVisible();
    save();
    expect(await dialog.findByText("Tick this box to continue.")).toBeVisible();
    expect(live.writes).toEqual([]);
    fireEvent.click(dialog.getByRole("checkbox"));
    save();
    await waitFor(() => {
      expect(live.writes).toEqual(["second-person /api/v1/availability"]);
    });
  },
);

it("keeps the consent its giver's own while the sign-in can't be read", async () => {
  const live = await liveSession("customer", () => ({
    regions: [],
    ranks: [],
  }));
  render(
    <MemoryRouter>
      <PausedMarket gameSlug="game" />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Save account alert" }));
  const dialog = within(await screen.findByRole("dialog"));
  await new Promise((resolve) => setTimeout(resolve, 50));
  fireEvent.click(dialog.getByRole("checkbox"));
  live.id = "second-person";
  const read = vi.mocked(fetch).getMockImplementation();
  let reads = 0;
  vi.mocked(fetch).mockImplementation((url, init) =>
    // The save's own check answers; the window's reading after it fails.
    (url as string).endsWith("/session") && ++reads === 2
      ? Promise.resolve(new Response("{}", { status: 503 }))
      : (read?.(url, init) ?? Promise.reject(new TypeError("Offline"))),
  );
  for (let press = 0; press < 2; press++) {
    fireEvent.click(dialog.getByRole("button", { name: "Save account alert" }));
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  expect(reads).toBeGreaterThan(2);
  expect(dialog.getByText(asSomeoneElse)).toBeVisible();
  expect(live.writes).toEqual([]);
});

it("takes no consent before it knows who gives it", async () => {
  const live = await liveSession("customer", () => ({
    regions: [],
    ranks: [],
  }));
  live.offline = true;
  render(
    <MemoryRouter>
      <PausedMarket gameSlug="game" />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Save account alert" }));
  const dialog = within(await screen.findByRole("dialog"));
  const again = await dialog.findByRole("button", { name: "Try again" });
  expect(
    dialog.getByText("We couldn’t check whether you’re signed in."),
  ).toBeVisible();
  expect(dialog.queryByRole("checkbox")).not.toBeInTheDocument();
  live.offline = false;
  again.focus();
  fireEvent.click(again);
  expect(await dialog.findByRole("checkbox")).not.toBeChecked();
  expect(dialog.getByText(/We email you when an account/)).toHaveFocus();
  expect(live.writes).toEqual([]);
});
