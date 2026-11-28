import "../../tests/dialog";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import {
  PurchaseReviewDialog,
  ReviewFacts,
  ReviewSummary,
  namedByItem,
} from "./purchase-review-dialog";

function Review({ busy = false }: { busy?: boolean }) {
  return (
    <PurchaseReviewDialog
      item="Fixture item"
      close={vi.fn()}
      busy={busy}
      buying={<p>Contents</p>}
      steps={["First", "Second", "Third"]}
    >
      <button type="button">Buy</button>
    </PurchaseReviewDialog>
  );
}

it("renders on the server without a portal so a direct review link cannot crash", () => {
  const html = renderToString(<Review />);
  expect(html).not.toContain("<dialog");
  expect(html).toContain("<span hidden");
});

it("opens with focus on its title and only one footer action", () => {
  render(<Review />);
  expect(
    screen.getByRole("heading", { name: "Review your order" }),
  ).toHaveFocus();
  expect(screen.getByRole("dialog")).toHaveClass("purchase-review");
  expect(screen.getByRole("dialog")).toHaveAttribute("data-money-dialog");
  expect(screen.getByRole("button", { name: "Buy" })).toBeVisible();
});

it("leaves the Your details and Terms groups out when a flow has none", () => {
  render(<Review />);
  expect(screen.queryByRole("heading", { name: "Your details" })).toBeNull();
  expect(screen.queryByRole("heading", { name: "Terms" })).toBeNull();
});

it("registers its guard inside the dialog, so busy disables Close", () => {
  render(<Review busy />);
  expect(screen.getByRole("button", { name: "Close form" })).toBeDisabled();
});

it("suspends while the form it opened from is hidden, and hands focus to the notice", async () => {
  const view = (hidden: boolean) => (
    <>
      <section>
        <h2 tabIndex={-1}>Your request was saved</h2>
      </section>
      <div hidden={hidden}>
        <Review />
      </div>
    </>
  );
  const { rerender } = render(view(false));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  await act(async () => {
    rerender(view(true));
    await Promise.resolve();
  });
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  expect(
    screen.getByRole("heading", { name: "Your request was saved" }),
  ).toHaveFocus();
  await act(async () => {
    rerender(view(false));
    await Promise.resolve();
  });
  await screen.findByRole("dialog");
});

it("marks the body only while content continues below its edge", async () => {
  render(<Review />);
  const body = screen.getByRole("dialog").querySelector(".form-dialog-body");
  if (!(body instanceof HTMLElement)) throw new Error("Missing body");
  Object.defineProperties(body, {
    scrollHeight: { configurable: true, value: 900 },
    clientHeight: { configurable: true, value: 300 },
    scrollTop: { configurable: true, writable: true, value: 0 },
  });
  fireEvent.scroll(body);
  await waitFor(() => {
    expect(body).toHaveAttribute("data-more");
  });
  body.scrollTop = 600;
  fireEvent.scroll(body);
  await waitFor(() => {
    expect(body).not.toHaveAttribute("data-more");
  });
});

it("packs short facts together and does not repeat what the item line says", () => {
  render(
    <ReviewFacts
      facts={[
        { label: "Long", value: "48–120 hours after payment and any access" },
        { label: "Short", value: "One" },
      ]}
    />,
  );
  const terms = screen.getAllByRole("term").map((node) => node.textContent);
  expect(terms).toEqual(["Short", "Long"]);
  expect(namedByItem("56 Diamonds · Global", "global")).toBe(true);
  expect(namedByItem("56 Diamonds", "Global")).toBe(false);
  expect(namedByItem("56 Diamonds", undefined)).toBe(true);
});

it("puts the server's price lines under the item and the consent last in the body", () => {
  render(
    <PurchaseReviewDialog
      item="Fixture item"
      close={vi.fn()}
      buying={<p>Contents</p>}
      summary={
        <ReviewSummary
          currency="USD"
          lines={[
            { key: "subtotal", label: "Subtotal", amount_minor: "2990" },
            { key: "discount", label: "Discount (−20%)", amount_minor: "-598" },
          ]}
          total="2392"
        />
      }
      consent={<input type="checkbox" aria-label="Consent" />}
      steps={["First", "Second", "Third"]}
    >
      <button type="button">Continue to payment</button>
    </PurchaseReviewDialog>,
  );
  const buying = screen.getByRole("region", { name: "What you’re buying" });
  expect(buying).toHaveTextContent("SubtotalUSD 29.90");
  expect(buying).toHaveTextContent("Discount (−20%)−USD 5.98");
  expect(buying).toHaveTextContent("TotalUSD 23.92");
  const terms = screen.getByRole("region", { name: "Terms" });
  expect(terms).toContainElement(screen.getByRole("checkbox"));
  // The consent is in the scrolling body; the footer keeps the one action.
  expect(
    screen.getByRole("checkbox").closest(".form-dialog-body"),
  ).not.toBeNull();
  expect(
    screen
      .getByRole("button", { name: "Continue to payment" })
      .closest(".form-dialog-foot"),
  ).not.toBeNull();
});

it("leaves the summary out when there is nothing but the total", () => {
  const { container } = render(
    <ReviewSummary currency="USD" lines={[]} total="2392" />,
  );
  expect(container).toBeEmptyDOMElement();
});
