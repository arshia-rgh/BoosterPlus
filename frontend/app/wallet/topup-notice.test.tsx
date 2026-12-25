import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import type { Topup, Wallet } from "./model";
import { PausedNote, TopupNotice, TopupNoticeAmount } from "./topup-notice";

type Notice = NonNullable<Topup["notice"]>;
const show = (
  kind: Notice["kind"],
  credited = false,
  amount = "3092",
  short = false,
) => {
  const notice: Notice = { kind, credited, amount_minor: amount, short };
  return render(
    <MemoryRouter>
      <TopupNotice notice={notice} />
      <TopupNoticeAmount notice={notice} />
    </MemoryRouter>,
  ).container;
};
it.each([
  ["partial", "Don't send the rest.", "USD 30.92 received"],
  ["late", "Don't use the old link again.", "USD 30.92 received"],
  ["overpaid", "We're checking the extra money.", "USD 30.92 extra received"],
  ["extra_partial", "You paid for it again.", "USD 30.92 received again"],
  ["extra_full", "You paid for it again.", "USD 30.92 received again"],
  [
    "full",
    "Your payment arrived, but it wasn't added automatically.",
    "USD 30.92 received",
  ],
] as const)("says what happens to a %s payment", (kind, words, amount) => {
  const view = show(kind);
  expect(view).toHaveTextContent("Under review");
  expect(view).toHaveTextContent(words);
  expect(view).toHaveTextContent(amount);
});
it("says a credited payment was added, and gives no next step", () => {
  const view = show("partial", true);
  expect(view).toHaveTextContent("Credited");
  expect(view).toHaveTextContent("USD 30.92 added");
  expect(view).not.toHaveTextContent("We're checking");
});
it.each([
  ["unknown", "Don't pay again for this top-up."],
  ["refunded_unpaid", "We didn't add it to your wallet."],
] as const)("offers a message for a %s payment", (kind, words) => {
  expect(show(kind, false, "")).toHaveTextContent(words);
  expect(screen.getByRole("link", { name: "Message PLAYORA" })).toHaveAttribute(
    "href",
    "/support",
  );
});
it("says what a refund after the credit takes from the wallet", () => {
  const view = show("refunded", false, "2000");
  expect(view).toHaveTextContent("after we added it.");
  expect(view).toHaveTextContent("You don't need to do anything.");
  expect(view).toHaveTextContent("USD 20.00 to take back");
  expect(show("refunded", false, "2000", true)).toHaveTextContent(
    "Your available cash doesn't cover it yet.",
  );
  expect(show("refunded_unpaid", false, "")).not.toHaveTextContent(
    "available cash",
  );
});
it("closes a refunded top-up once the money was taken back", () => {
  const view = show("taken_back", false, "2000");
  expect(view).toHaveTextContent("We took the money from your available cash.");
  expect(view).toHaveTextContent("USD 20.00 taken back");
  expect(view).not.toHaveTextContent("Under review");
});
const paused = (refunds: Wallet["refunds"]) =>
  render(
    <MemoryRouter>
      <PausedNote refunds={refunds} />
    </MemoryRouter>,
  ).container;
it("tells the customer why the wallet is paused and what happens next", () => {
  expect(
    paused({ amounts_minor: ["2000"], missing_minor: "0" }),
  ).toHaveTextContent(
    "We'll take USD 20.00 from your available cash. Then you can spend and withdraw again.",
  );
  expect(
    paused({ amounts_minor: ["2000", "350"], missing_minor: "0" }),
  ).toHaveTextContent(
    "We'll take USD 20.00 and USD 3.50 from your available cash.",
  );
  expect(
    paused({ amounts_minor: ["2000", "350", "100"], missing_minor: "0" }),
  ).toHaveTextContent(
    "We'll take USD 24.50 in total from your available cash.",
  );
});
it("tells the customer how much is missing", () => {
  const view = paused({ amounts_minor: ["2000"], missing_minor: "1400" });
  expect(view).toHaveTextContent("You need USD 14.00 more in available cash.");
  expect(view).toHaveTextContent("We need to take USD 20.00");
});
it("keeps the general words when a refund is not the reason", () => {
  expect(paused(null)).toHaveTextContent("while our team reviews a payment.");
});
