import type { ReactElement } from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { I18nProvider } from "../i18n/provider";
import ar from "../i18n/locales/ar/wallet.json";
import { FinanceWalletActivity } from "./staff-history";
import { signedUSD } from "./activity";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));

const row = (
  id: string,
  kind: string,
  cash: string,
  held = "0",
  promo = "0",
) => ({
  id,
  kind,
  amount_minor: String(BigInt(cash) + BigInt(held) + BigInt(promo)),
  cash_delta: cash,
  promo_delta: promo,
  held_delta: held,
  created_at: "2026-12-20T12:00:00Z",
  balance_after: null,
  source: { kind: "", id: "", title: "", href: "" },
  description: "",
  person: {
    id: "c1",
    portal: "customer",
    display_name: "Sample",
    email: "s@example.test",
  },
  actor_id: "",
  actor_name: "",
  actor_staff: false,
  reason: "",
});
type Row = ReturnType<typeof row>;
function amounts(entries: Row[], wrap = (ui: ReactElement) => ui) {
  vi.mocked(useResource).mockReturnValue({
    data: { entries, next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    wrap(
      <MemoryRouter>
        <FinanceWalletActivity />
      </MemoryRouter>,
    ),
  );
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((line) =>
      [
        ...(line.querySelector("td[data-end] .finance-cell")?.children ?? []),
      ].map((part) => part.textContent),
    );
}
/** The cash a reader adds up: the first, unnamed figure of each row. */
const cashTotal = (rows: (string | null)[][]) =>
  rows
    .map(([first]) => first ?? "")
    .filter((text) => /^[-+]?USD/.test(text.replace("−", "-")))
    .reduce(
      (sum, text) =>
        sum +
        Number(text.replace("−", "-").replace(/USD\s/, "").replace("+", "")),
      0,
    );

beforeEach(() => vi.mocked(useResource).mockReset());

it("tells a purchase from a refund of the same amount", () => {
  const [bought, refunded] = amounts([
    row("1", "purchase", "-2000"),
    row("2", "refund", "2000"),
  ]);
  expect(bought).toEqual([signedUSD("-2000")]);
  expect(refunded).toEqual(["+USD 20.00"]);
  expect(bought).not.toEqual(refunded);
});
it("counts a completed withdrawal once: the completion comes out of held money", () => {
  const rows = amounts([
    row("1", "withdrawal_hold", "-2000", "2000"),
    row("2", "withdrawal_completed", "0", "-2000"),
  ]);
  expect(rows).toEqual([
    [signedUSD("-2000"), "Withdrawal hold +USD 20.00"],
    ["USD 0.00", `Withdrawal hold ${signedUSD("-2000")}`],
  ]);
  expect(cashTotal(rows)).toBe(-20);
});
it("returns the cash when a withdrawal is released", () => {
  const rows = amounts([
    row("1", "withdrawal_hold", "-2000", "2000"),
    row("2", "withdrawal_release", "2000", "-2000"),
  ]);
  expect(rows[1]).toEqual([
    "+USD 20.00",
    `Withdrawal hold ${signedUSD("-2000")}`,
  ]);
  expect(cashTotal(rows)).toBe(0);
});
it("names spending credit apart from cash", () => {
  expect(
    amounts([
      row("1", "purchase", "-1500", "0", "-500"),
      row("2", "grant", "0", "0", "2500"),
    ]),
  ).toEqual([
    [signedUSD("-1500"), `Spending credit ${signedUSD("-500")}`],
    ["Spending credit +USD 25.00"],
  ]);
});
it("keeps the signs and the names in Arabic, right to left", () => {
  const rows = amounts(
    [row("1", "withdrawal_hold", "-2000", "2000"), row("2", "refund", "2000")],
    (ui) => (
      <I18nProvider locale="ar" resources={{ ar: { wallet: ar } }}>
        {ui}
      </I18nProvider>
    ),
  );
  const held = ar.canvas.holdAfter.replace(
    "<money>{{value}}</money>",
    signedUSD("2000", "ar"),
  );
  expect(rows).toEqual([
    [signedUSD("-2000", "ar"), held],
    [signedUSD("2000", "ar")],
  ]);
  expect(signedUSD("-2000", "ar")).not.toBe(signedUSD("2000", "ar"));
});
