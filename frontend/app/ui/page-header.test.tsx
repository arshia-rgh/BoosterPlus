import { act, render, screen } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import {
  OwnedPageTitle,
  PageDocumentTitle,
  PageHeader,
  PageTitleProvider,
} from "./page-header";
import { RecordShell } from "./record-shell";
import { WalletHead } from "../wallet/ledger";
import { OrdersHead } from "../orders/orders-head";
import { WorkHead } from "../fulfillment/work-head";

// Round 12 (L4): a record's visible title is the page's single h1. The page
// header used to keep its own h1 in the page, visually hidden ("Order
// 208636ff" in a 1 × 478 px box), beside the record's visible h2.
function Page({
  heading,
  pending = false,
  show = true,
}: {
  heading?: string;
  pending?: boolean;
  show?: boolean;
}) {
  return (
    <MemoryRouter>
      <PageTitleProvider>
        <PageDocumentTitle fallback="Order 208636ff" />
        <PageHeader title="Order 208636ff" />
        {show && (
          <RecordShell
            id="208636ff-0de7-4000-8000-000000000004"
            title="Order"
            workspace="Admin workspace"
            compactReference
            heading={heading}
            pending={pending}
            status="Queued"
            sections={[{ id: "overview", label: "Overview" }]}
          >
            {() => <p>Record</p>}
          </RecordShell>
        )}
      </PageTitleProvider>
    </MemoryRouter>
  );
}

it("makes the record's visible title the page's single h1", () => {
  render(<Page heading="Mythic to Honor · 25-star climb" />);
  const headings = screen.getAllByRole("heading", { level: 1 });
  expect(headings).toHaveLength(1);
  expect(headings[0]).toHaveTextContent("Mythic to Honor · 25-star climb");
  expect(headings[0]).toHaveClass("record-title");
  expect(headings[0]).toHaveAttribute("tabindex", "-1");
  expect(document.querySelector(".page-heading")).toBeNull();
  expect(document.title).toBe("Mythic to Honor · 25-star climb — PLAYORA");
});

it("keeps the route's document title when the read has no title", () => {
  render(<Page />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Order 208636ff",
  );
  expect(document.querySelector(".page-heading")).toBeNull();
  expect(document.title).toBe("Order 208636ff — PLAYORA");
});

it("keeps the page header's h1 while the record waits behind a skeleton", () => {
  const view = render(<Page heading="Mythic to Honor" pending />);
  expect(document.querySelector(".page-heading h1")).toHaveTextContent(
    "Order 208636ff",
  );
  expect(document.querySelector(".record-title")).not.toBeNull();
  expect(document.title).toBe("Order 208636ff — PLAYORA");
  view.rerender(<Page heading="Mythic to Honor" />);
  expect(document.querySelector(".page-heading")).toBeNull();
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(document.title).toBe("Mythic to Honor — PLAYORA");
});

it("moves route focus from the page header's h1 to the record's title", () => {
  const view = render(<Page heading="Mythic to Honor" pending />);
  const pageHeading =
    document.querySelector<HTMLHeadingElement>(".page-heading h1");
  pageHeading?.focus();
  expect(document.activeElement).toBe(pageHeading);
  view.rerender(<Page heading="Mythic to Honor" />);
  expect(document.activeElement).toHaveTextContent("Mythic to Honor");
  expect(document.activeElement).toHaveClass("record-title");
});

it("gives the page header its h1 back when the record leaves", () => {
  const view = render(<Page heading="Mythic to Honor" />);
  view.rerender(<Page heading="Mythic to Honor" show={false} />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Order 208636ff",
  );
  expect(document.title).toBe("Order 208636ff — PLAYORA");
});

it("lets a record without RecordShell own the heading too", () => {
  function Discount() {
    const [loaded, setLoaded] = useState(false);
    return (
      <PageTitleProvider>
        <PageHeader title="Discount" />
        {loaded ? (
          <OwnedPageTitle className="discount-record-title">
            Season 38 launch
          </OwnedPageTitle>
        ) : (
          <button
            type="button"
            onClick={() => {
              setLoaded(true);
            }}
          >
            Load
          </button>
        )}
      </PageTitleProvider>
    );
  }
  render(<Discount />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Discount",
  );
  act(() => {
    screen.getByRole("button", { name: "Load" }).click();
  });
  const headings = screen.getAllByRole("heading", { level: 1 });
  expect(headings).toHaveLength(1);
  expect(headings[0]).toHaveTextContent("Season 38 launch");
  expect(headings[0]).toHaveClass("discount-record-title", "record-title");
});

it.each([
  ["wallet", <WalletHead key="wallet" title="Board" />],
  ["orders", <OrdersHead key="orders" title="Board" lead="Lead" />],
  ["work", <WorkHead key="work" title="Board" />],
])(
  "shows the page's note once under the %s board's title (#862)",
  (_, head) => {
    render(
      <PageTitleProvider note={<p>Not sent.</p>}>
        <PageHeader title="Route" />
        {head}
      </PageTitleProvider>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Board",
    );
    expect(screen.getAllByText("Not sent.")).toHaveLength(1);
  },
);
