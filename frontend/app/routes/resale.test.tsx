import {
  createMemoryRouter,
  RouterContextProvider,
  RouterProvider,
} from "react-router";
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import GameAccounts, {
  meta as gameAccountsMeta,
  loader as gameAccountsLoader,
} from "./game-accounts";
import GameAccount, {
  meta as gameAccountMeta,
  loader as gameAccountLoader,
} from "./game-account";
import { loadAccountProduct } from "../catalog/product-loader.server";
import { loadGame } from "../catalog/loaders.server";
import Market, { meta as marketMeta, loader as marketLoader } from "./accounts";
import { loadListingsSeed } from "../resale/listings-loader.server";
import Product, { meta as productMeta } from "./account-product";
import Inventory, { meta as inventoryMeta } from "./accounts-admin";
import Editor, { meta as editorMeta } from "./account-listing-admin";
import Wanted, { meta as wantedMeta } from "./wanted-accounts-admin";
vi.mock("../identity/identity", () => ({
  default: ({
    children,
    capability,
  }: {
    children: ReactNode;
    capability: string;
  }) => <section aria-label={capability}>{children}</section>,
}));
vi.mock("../resale/market", () => ({
  AccountMarket: () => <p>Available account market</p>,
}));
vi.mock("../resale/account-product", () => ({
  AccountProduct: () => <p>Public product agreement</p>,
}));
vi.mock("../resale/listings-loader.server", () => ({
  loadListingsSeed: vi.fn(() => Promise.resolve(null)),
}));
vi.mock("../resale/wanted-admin", () => ({
  WantedAccountsAdmin: () => <p>Wanted accounts workspace</p>,
}));
vi.mock("../resale/inventory", () => ({
  AccountInventory: () => <p>Private account inventory</p>,
  AddPlayoraAccountLink: () => <a href="/admin/accounts?new=1">Add</a>,
  InventoryDetail: () => <p>Reviewed listing editor</p>,
}));
it("exposes public listings and protects both inventory routes", async () => {
  for (const meta of [
    marketMeta,
    productMeta,
    inventoryMeta,
    editorMeta,
    wantedMeta,
  ])
    expect(meta().find((entry) => "title" in entry)?.title).toContain(
      "PLAYORA",
    );
  // The market reads its loader's first page (round 7), so it renders in a
  // data router.
  const market = createMemoryRouter([
    {
      path: "/",
      element: <Market />,
      loader: () => ({ initialListings: null }),
    },
  ]);
  render(<RouterProvider router={market} />);
  expect(
    await screen.findByText("Available account market"),
  ).toBeInTheDocument();
  render(
    <>
      <Product />
      <Inventory />
      <Editor />
      <Wanted />
    </>,
  );
  expect(screen.getAllByRole("region", { name: "admin" })).toHaveLength(3);
  expect(screen.getByText("Wanted accounts workspace")).toBeVisible();
  expect(screen.getByText("Available account market")).toBeVisible();
  expect(screen.getByText("Public product agreement")).toBeVisible();
  expect(screen.getByText("Reviewed listing editor")).toBeVisible();
});

vi.mock("../catalog/game-accounts", () => ({
  GameAccounts: ({ detail }: { detail?: unknown }) => (
    <p>{detail ? "Embedded detail" : "Embedded market"}</p>
  ),
}));
vi.mock("../catalog/product-loader.server", () => ({
  loadAccountProduct: vi.fn(),
}));
vi.mock("../catalog/loaders.server", () => ({ loadGame: vi.fn() }));
it("binds account browsing routes to the authoritative game loader", async () => {
  const context = new RouterContextProvider();
  const request = new Request(
    "https://playora.example/games/example/accounts/listing",
  );
  await gameAccountsLoader({ request, params: { slug: "example" }, context });
  await gameAccountLoader({
    request,
    params: { slug: "example", id: "listing" },
    context,
  });
  expect(vi.mocked(loadGame).mock.calls).toEqual([
    ["example", request, context],
  ]);
  expect(loadAccountProduct).toHaveBeenCalledWith({
    request,
    params: { slug: "example", id: "listing" },
    context,
  });
  for (const meta of [gameAccountsMeta, gameAccountMeta])
    expect(meta().find((entry) => "title" in entry)?.title).toContain(
      "PLAYORA",
    );
  render(
    <>
      <GameAccounts />
      <GameAccount />
    </>,
  );
  expect(screen.getByText("Embedded market")).toBeVisible();
  expect(screen.getByText("Embedded detail")).toBeVisible();
});

it("reads the market's first page on the server (round 7)", async () => {
  const request = new Request("https://playora.example/accounts?rank=Mythic");
  expect(await marketLoader({ request })).toEqual({ initialListings: null });
  expect(loadListingsSeed).toHaveBeenLastCalledWith(request);
  expect(await marketLoader()).toEqual({ initialListings: null });
});
