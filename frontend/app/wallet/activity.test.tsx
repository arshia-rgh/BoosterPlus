import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import WalletActivity, { WalletEntryReceipt } from "./activity";
import { walletEntrySchema } from "./model";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());
const entry = walletEntrySchema.parse({
  id: "entry",
  kind: "refund",
  amount_minor: "1234",
  cash_delta: "734",
  promo_delta: "500",
  held_delta: "0",
  created_at: "2026-11-03T12:00:00Z",
  balance_after: { cash_minor: "734", promo_minor: "500", held_minor: "0" },
  source: {
    kind: "order",
    id: "order",
    title: "MLBB account purchase · order 123",
    href: "/orders/order?section=help",
  },
  description: "Approved refund for the account purchase",
});
it("identifies the original source and distinguishes restored cash from restricted credit", () => {
  render(
    <MemoryRouter>
      <WalletEntryReceipt entry={entry} />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("link", { name: /MLBB account purchase/ }),
  ).toHaveAttribute("href", "/orders/order?section=help");
  expect(screen.getByText("+USD 7.34")).toBeVisible();
  expect(screen.getByText("+USD 5.00")).toBeVisible();
  fireEvent.click(screen.getByText("Balance and reference"));
  expect(screen.getByText("Cash after this activity")).toBeVisible();
  expect(screen.getByText("USD 7.34")).toBeVisible();
});
it("does not fabricate a balance for historical entries or link an unapproved destination", () => {
  render(
    <MemoryRouter>
      <WalletEntryReceipt
        entry={{
          ...entry,
          balance_after: null,
          source: { ...entry.source, href: "https://example.com" },
        }}
      />
    </MemoryRouter>,
  );
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
  fireEvent.click(screen.getByText("Balance and reference"));
  expect(
    screen.getByText("The balance after this older entry was not recorded."),
  ).toBeVisible();
});
it("loads an old selected receipt independently and keeps existing wallet context while paging", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.endsWith(id)
      ? entry
      : { entries: [entry], next: "older-cursor" },
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  render(
    <MemoryRouter
      initialEntries={[`/account/wallet?entry=${id}&withdrawal=receipt`]}
    >
      <WalletActivity />
    </MemoryRouter>,
  );
  expect(vi.mocked(useResource)).toHaveBeenCalledWith(
    `/wallet/activity/${id}`,
    expect.anything(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Older activity" }));
  expect(vi.mocked(useResource)).toHaveBeenCalledWith(
    "/wallet/activity?after=older-cursor",
    expect.anything(),
  );
  expect(screen.getByRole("heading", { name: "Wallet receipt" })).toBeVisible();
});

it("shows exact original grant restrictions on a selected refund without adding the allocation twice", () => {
  render(
    <MemoryRouter>
      <WalletEntryReceipt
        entry={{
          ...entry,
          sources: [
            {
              grant_id: "grant",
              amount_minor: "500",
              categories: ["shop", "accounts"],
              customer_message: "Reviewed goodwill credit",
              href: "/account/wallet?grant=grant",
            },
          ],
        }}
      />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("heading", { name: "Original spending credit sources" }),
  ).toBeVisible();
  expect(
    screen.getByText(
      /These amounts are included in the spending credit change above/,
    ),
  ).toBeVisible();
  expect(
    screen.getByRole("link", { name: "View this credit grant" }),
  ).toHaveAttribute("href", "/account/wallet?grant=grant");
  expect(screen.getByText(/For Shop, Accounts/)).toBeVisible();
});
