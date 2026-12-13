import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { PanelState } from "./feedback";
import { Loading } from "./loading";
import { Note } from "./note";
import { Button } from "./primitives";
import { RecordShell } from "./record-shell";
import { Switch } from "./primitives/switch";
import { revealInRow } from "./primitives/tabs";

// Card #555: the design system 2.1 shared components.

it("announces a danger note and keeps other notes polite", () => {
  render(
    <>
      <Note tone="danger" action={<button type="button">Try again</button>}>
        We couldn’t load your orders.
      </Note>
      <Note tone="warning" title="Your sign-in stays private">
        Send it only through the protected form.
      </Note>
    </>,
  );
  expect(screen.getByRole("alert")).toHaveAttribute("data-tone", "danger");
  expect(screen.getByRole("alert")).toHaveTextContent(
    "We couldn’t load your orders.Try again",
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "Your sign-in stays private",
  );
});

it("switches with role switch and reports the new state", () => {
  const change = vi.fn();
  render(<Switch checked={false} onChange={change} label="Reduce motion" />);
  const control = screen.getByRole("switch", { name: "Reduce motion" });
  expect(control).toHaveAttribute("aria-checked", "false");
  fireEvent.click(control);
  expect(change).toHaveBeenCalledWith(true);
});

function box(left: number, right: number) {
  return { left, right, top: 0, bottom: 48, width: right - left } as DOMRect;
}

it("scrolls a tab row, never the page, so the selected tab clears the end fade", () => {
  const row = document.createElement("div");
  const tab = document.createElement("button");
  row.append(tab);
  document.body.append(row);
  row.getBoundingClientRect = () => box(0, 400);
  // Past the end: scrolled forward until 40 px of fade remain after it.
  tab.getBoundingClientRect = () => box(350, 420);
  revealInRow(row, tab);
  expect(row.scrollLeft).toBe(60);
  // Before the start: scrolled back by the overlap.
  row.scrollLeft = 100;
  tab.getBoundingClientRect = () => box(-30, 40);
  revealInRow(row, tab);
  expect(row.scrollLeft).toBe(70);
  // In view: unchanged.
  tab.getBoundingClientRect = () => box(100, 200);
  revealInRow(row, tab);
  expect(row.scrollLeft).toBe(70);
  row.remove();
});

it("mirrors the reveal in right-to-left rows", () => {
  const row = document.createElement("div");
  row.dir = "rtl";
  const tab = document.createElement("button");
  row.append(tab);
  document.body.append(row);
  row.getBoundingClientRect = () => box(0, 400);
  // Past the end (the left side in RTL): scrollLeft moves toward negative.
  tab.getBoundingClientRect = () => box(-20, 60);
  revealInRow(row, tab);
  expect(row.scrollLeft).toBe(-60);
  row.remove();
});

it("draws empty, loading and error states with their own marks", () => {
  const { container, rerender } = render(
    <PanelState
      kind="empty"
      title="No orders yet"
      description="They appear here."
    />,
  );
  expect(container.querySelector(".ui-state-icon .icon")).not.toBeNull();
  rerender(
    <PanelState kind="loading" title="Loading" description="One moment." />,
  );
  expect(container.querySelector(".portal-loader")).not.toBeNull();
  rerender(
    <PanelState kind="error" title="Not loaded" description="Try again." />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Try again.");
  expect(container.querySelector(".portal-loader")).toBeNull();
});

it("shows the split-portal loader with a hidden status", () => {
  const { container } = render(<Loading label="Checking sign-in" />);
  expect(screen.getByRole("status")).toHaveTextContent("Checking sign-in");
  const loader = container.querySelector(".portal-loader");
  expect(loader).toHaveAttribute("aria-hidden", "true");
  expect(loader?.querySelectorAll("path")).toHaveLength(2);
});

it("gives a busy Button the portal ring in its visible label only", () => {
  const { rerender, container } = render(
    <Button busy={false} busyLabel="Recording your payment…">
      Pay
    </Button>,
  );
  const busyLabel = () =>
    container.querySelectorAll(".ui-button-label")[1] as HTMLElement;
  // Hidden while idle; loading.css keeps its ring still until it shows.
  expect(busyLabel()).toHaveAttribute("data-visible", "false");
  expect(busyLabel().querySelector(".portal-loader")).not.toBeNull();
  rerender(
    <Button busy busyLabel="Recording your payment…">
      Pay
    </Button>,
  );
  expect(busyLabel()).toHaveAttribute("data-visible", "true");
  expect(screen.getByRole("button")).toHaveAttribute("aria-busy", "true");
});

it("scrolls the current tab into view in a record without a sticky status", () => {
  const rect = vi
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains("record-sections")) return box(0, 300);
      return this.getAttribute("aria-current") ? box(500, 600) : box(0, 100);
    });
  render(
    <MemoryRouter initialEntries={["/orders/1?section=payment"]}>
      <RecordShell
        id="PL-1042"
        title="Order"
        workspace="My account"
        status="Paid"
        back={{ to: "/orders", label: "Orders" }}
        sections={[
          { id: "overview", label: "Overview" },
          { id: "messages", label: "Messages" },
          { id: "payment", label: "Payment" },
        ]}
      >
        {() => <p>Section</p>}
      </RecordShell>
    </MemoryRouter>,
  );
  const row = screen.getByRole("navigation", { name: /sections/ });
  expect(row.scrollLeft).toBeGreaterThan(0);
  rect.mockRestore();
});
