import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import "../../tests/dialog";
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
function PageQuery() {
  return <output aria-label="Page query">{useLocation().search}</output>;
}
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
  // AA2 (D1): amounts take the money style, their labels do not.
  expect(screen.getByText("+USD 7.34")).toHaveClass("money");
  expect(screen.getByText("+USD 5.00")).toHaveClass("money");
  expect(screen.getByText("Cash")).not.toHaveClass("money");
  fireEvent.click(screen.getByText("Balance and reference"));
  expect(screen.getByText("Cash after this activity")).toBeVisible();
  expect(screen.getByText("USD 7.34")).toBeVisible();
  expect(screen.getByText("USD 7.34")).toHaveClass("money");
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
it("names a take-back once on its receipt", () => {
  render(
    <MemoryRouter>
      <WalletEntryReceipt
        entry={{
          ...entry,
          kind: "topup_takeback",
          description: "Refunded top-up taken back from available cash.",
          source: { ...entry.source, kind: "topup", title: "Refunded top-up" },
        }}
      />
    </MemoryRouter>,
  );
  expect(screen.getByText("Refunded top-up taken back")).toBeVisible();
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
      <PageQuery />
    </MemoryRouter>,
  );
  expect(vi.mocked(useResource)).toHaveBeenCalledWith(
    `/wallet/activity/${id}`,
    expect.anything(),
  );
  expect(screen.getByRole("heading", { name: "Wallet receipt" })).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Close Wallet receipt" }));
  expect(
    screen.getByText("Recent balance activity").closest("button"),
  ).toHaveFocus();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(screen.getByText("Recent balance activity"));
  fireEvent.click(screen.getByRole("button", { name: "Older activity" }));
  expect(vi.mocked(useResource)).toHaveBeenCalledWith(
    "/wallet/activity?after=older-cursor",
    expect.anything(),
  );
  expect(screen.getByLabelText("Page query")).toHaveTextContent(
    "withdrawal=receipt&activity_after=older-cursor",
  );
});

it("keeps history compact and restores the receipt link after a detail closes", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.endsWith(id)
      ? { ...entry, id }
      : { entries: [{ ...entry, id }], next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  render(
    <MemoryRouter>
      <WalletActivity />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("link", { name: /View receipt:/, hidden: true }),
  ).not.toBeVisible();
  fireEvent.click(screen.getByText("Recent balance activity"));
  const trigger = screen.getByRole("link", { name: /View receipt:/ });
  trigger.focus();
  fireEvent.click(trigger);
  expect(screen.getByRole("dialog", { name: "Wallet receipt" })).toBeVisible();
  expect(
    screen.getByText("Approved refund for the account purchase"),
  ).toBeVisible();
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
  expect(trigger).toHaveFocus();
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
it("labels known kinds and shows no eyebrow for an unknown one, never the page title (round 33)", () => {
  const { container, rerender } = render(
    <MemoryRouter>
      <WalletEntryReceipt entry={{ ...entry, kind: "legacy_refund" }} />
    </MemoryRouter>,
  );
  expect(container.querySelector(".eyebrow")).toHaveTextContent("Refund");
  for (const kind of ["mystery_adjustment", "constructor", "toString"]) {
    rerender(
      <MemoryRouter>
        <WalletEntryReceipt entry={{ ...entry, kind }} />
      </MemoryRouter>,
    );
    expect(container.querySelector(".eyebrow")).toBeNull();
    expect(screen.queryByText("Wallet activity")).toBeNull();
  }
});
it("names spending credit apart from cash in the activity table", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const grant = {
    ...entry,
    id: "22222222-2222-4222-8222-222222222222",
    cash_delta: "0",
    promo_delta: "2000",
  };
  vi.mocked(useResource).mockReturnValue({
    data: { entries: [{ ...entry, id }, grant], next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter>
      <WalletActivity table="customer" />
    </MemoryRouter>,
  );
  // Cash leads; the credit part is named, so it is never read as cash.
  expect(screen.getByText("+USD 7.34")).toHaveClass("money");
  const subtle = (text: string) =>
    screen.getAllByText(
      (_, node) =>
        node?.classList.contains("wl-subtle") === true &&
        node.textContent === text,
    );
  expect(subtle("Spending credit +USD 5.00")).toHaveLength(1);
  // The balance's credit part is a balance, not a change: no sign, in champagne.
  const after = screen.getAllByText(
    (_, node) =>
      node?.classList.contains("wl-subtle") === true &&
      /^Spending credit USD \d/.test(node.textContent),
  );
  expect(after.length).toBeGreaterThan(0);
  for (const line of after) expect(line.querySelector(".money")).not.toBeNull();
  expect(screen.getByText("+USD 20.00")).toHaveClass("money");
  expect(screen.queryByText("+USD 12.34")).toBeNull();
});

it("names a booster row's kind once, keeping only the source details it adds", () => {
  const earned = {
    ...entry,
    id: "33333333-3333-4333-8333-333333333333",
    kind: "booster_earnings",
    source: {
      ...entry.source,
      title: "Mobile Legends · Boost earnings · Rank boost",
    },
  };
  const held = {
    ...entry,
    id: "44444444-4444-4444-8444-444444444444",
    kind: "withdrawal_hold",
    source: { ...entry.source, title: "Withdrawal" },
  };
  vi.mocked(useResource).mockReturnValue({
    data: { entries: [earned, held], next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter>
      <WalletActivity table="booster" />
    </MemoryRouter>,
  );
  const [first, second] = screen.getAllByRole("row").slice(1);
  expect(first).toHaveTextContent("Boost earningsMobile Legends · Rank boost");
  expect(second?.querySelector("td[data-primary] .wl-subtle")).toBeNull();
});

it("does not repeat the kind under a top-up's own generic title", () => {
  const topup = {
    ...entry,
    id: "55555555-5555-4555-8555-555555555555",
    kind: "topup",
    source: {
      kind: "topup",
      id: "topup",
      title: "Confirmed wallet top-up",
      href: "/account/wallet?topup=topup",
    },
  };
  vi.mocked(useResource).mockReturnValue({
    data: { entries: [topup], next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter>
      <WalletActivity table="customer" />
    </MemoryRouter>,
  );
  const row = screen.getAllByRole("row")[1];
  expect(row).toHaveTextContent("Confirmed wallet top-up");
  expect(
    row?.querySelector("td[data-primary] .wl-subtle"),
  ).not.toHaveTextContent("Wallet top-up");
});
