import { movesMoney } from "../../tests/another-person";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { WithdrawalQueue } from "./finance-withdrawals";
import { FinanceWalletActivity } from "./staff-history";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
beforeEach(() => {
  vi.mocked(useResource).mockReturnValue({
    data: { withdrawals: [], entries: [], next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
});
afterEach(() => vi.clearAllMocks());
function PageQuery() {
  return <output aria-label="Page query">{useLocation().search}</output>;
}
function latestQuery(path: string) {
  const call = vi
    .mocked(useResource)
    .mock.calls.filter(([url]) => url.startsWith(path))
    .at(-1);
  expect(call).toBeDefined();
  const query = new URL(call?.[0] ?? "", "https://example.invalid")
    .searchParams;
  expect(query.has("portal")).toBe(false);
  return query;
}
it.each(["customer", "booster"])(
  "maps the %s withdrawal page identity to person_portal without changing navigation",
  (portal) => {
    render(
      <MemoryRouter
        initialEntries={[
          `/admin/finance/withdrawals?portal=${portal}&withdrawal=request&state=pending&user_id=person`,
        ]}
      >
        <WithdrawalQueue />
        <PageQuery />
      </MemoryRouter>,
    );
    expect(movesMoney()).toBe(true);
    const query = latestQuery("/admin/finance/withdrawals?");
    expect(query.get("person_portal")).toBe(portal);
    expect(query.get("withdrawal")).toBe("request");
    expect(query.get("state")).toBe("pending");
    expect(query.get("user_id")).toBe("person");
    expect(
      screen.getByRole("link", { name: `View all ${portal} withdrawals` }),
    ).toHaveAttribute("href", `/admin/finance/withdrawals?portal=${portal}`);
    fireEvent.click(
      screen.getByRole("button", { name: "Booster withdrawals" }),
    );
    expect(
      latestQuery("/admin/finance/withdrawals?").get("person_portal"),
    ).toBe("booster");
    const page = new URLSearchParams(
      screen.getByLabelText("Page query").textContent,
    );
    expect(page.get("portal")).toBe("booster");
    expect(page.has("person_portal")).toBe(false);
  },
);
it.each(["", "customer", "booster"])(
  "maps the activity identity filter %s to person_portal while preserving page filters",
  (portal) => {
    render(
      <MemoryRouter
        initialEntries={[
          `/admin/finance/wallet-activity?portal=${portal}&kind=refund&user_id=person&after=cursor`,
        ]}
      >
        <FinanceWalletActivity />
        <PageQuery />
      </MemoryRouter>,
    );
    const query = latestQuery("/admin/finance/wallet-activity?");
    expect(query.get("person_portal")).toBe(portal);
    expect(query.get("kind")).toBe("refund");
    expect(query.get("user_id")).toBe("person");
    expect(query.get("after")).toBe("cursor");
    // Wallet identity is a segmented view switch that applies at once.
    fireEvent.click(
      within(screen.getByRole("group", { name: "Wallet identity" })).getByRole(
        "button",
        { name: "Customers" },
      ),
    );
    expect(
      latestQuery("/admin/finance/wallet-activity?").get("person_portal"),
    ).toBe("customer");
    const page = new URLSearchParams(
      screen.getByLabelText("Page query").textContent,
    );
    expect(page.get("portal")).toBe("customer");
    expect(page.has("person_portal")).toBe(false);
  },
);
