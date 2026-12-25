import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import type { Topup } from "./model";
import { TopupNotice, TopupNoticeAmount } from "./topup-notice";

type Notice = NonNullable<Topup["notice"]>;
const show = (kind: Notice["kind"], credited = false, amount = "3092") => {
  const notice: Notice = { kind, credited, amount_minor: amount };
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
it("mentions a paused wallet only when credited money was refunded", () => {
  expect(show("refunded", false, "")).toHaveTextContent(
    "Your wallet is paused while we check it.",
  );
  expect(show("refunded_unpaid", false, "")).not.toHaveTextContent("paused");
});
