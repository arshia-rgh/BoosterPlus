import { fireEvent, render, screen } from "@testing-library/react";
import type { SyntheticEvent } from "react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { PanelState, RegionError } from "./feedback";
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

it("scrolls a tab row, never the page, so the selected tab clears both fades", () => {
  const row = document.createElement("div");
  const tab = document.createElement("button");
  row.append(tab);
  document.body.append(row);
  row.getBoundingClientRect = () => box(0, 400);
  // Past the end: scrolled forward until 40 px of fade remain after it.
  tab.getBoundingClientRect = () => box(350, 420);
  revealInRow(row, tab);
  expect(row.scrollLeft).toBe(60);
  // Before the start: scrolled back until 40 px of fade remain before it.
  row.scrollLeft = 100;
  tab.getBoundingClientRect = () => box(-30, 40);
  revealInRow(row, tab);
  expect(row.scrollLeft).toBe(30);
  // In view: unchanged.
  tab.getBoundingClientRect = () => box(100, 200);
  revealInRow(row, tab);
  expect(row.scrollLeft).toBe(30);
  // Wider than the clear space: its start shows, not its end.
  tab.getBoundingClientRect = () => box(60, 500);
  revealInRow(row, tab);
  expect(row.scrollLeft).toBe(50);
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

it("shows the ring with visible busy words in the label's cell (#637)", () => {
  const { rerender, container } = render(
    <Button busy={false} busyLabel="Recording your payment…">
      Pay
    </Button>,
  );
  // The busy row is laid out (hidden) while idle, so the width never jumps.
  const [idle, waiting] = container.querySelectorAll(".ui-button-label");
  expect(idle).toHaveAttribute("data-visible", "true");
  expect(waiting).toHaveAttribute("data-visible", "false");
  expect(waiting).toHaveTextContent("Recording your payment…");
  rerender(
    <Button busy busyLabel="Recording your payment…">
      Pay
    </Button>,
  );
  expect(
    screen.getByRole("button", { name: "Recording your payment…" }),
  ).toHaveAttribute("aria-busy", "true");
  expect(idle).toHaveAttribute("data-visible", "false");
  expect(waiting).toHaveAttribute("data-visible", "true");
  expect(waiting?.querySelector(".portal-loader")).not.toBeNull();
});

it("keeps its own label beside the ring when no busy words are given (#637)", () => {
  render(<Button busy>Pause</Button>);
  const button = screen.getByRole("button", { name: "Pause" });
  expect(button).toHaveAttribute("aria-busy", "true");
  expect(button).not.toHaveTextContent("Please wait");
});

it("keeps focus on a busy Button and ignores its clicks", () => {
  const press = vi.fn();
  const submit = vi.fn((event: SyntheticEvent) => {
    event.preventDefault();
  });
  const view = (busy: boolean) => (
    <form onSubmit={submit}>
      <Button type="submit" busy={busy} onClick={press}>
        Save
      </Button>
    </form>
  );
  const { rerender } = render(view(false));
  const button = screen.getByRole("button");
  button.focus();
  rerender(view(true));
  expect(button).not.toBeDisabled();
  expect(button).toHaveAttribute("aria-disabled", "true");
  expect(button).toHaveFocus();
  // Enter, Space and a form's implicit submission all arrive as a click.
  fireEvent.click(button);
  expect(press).not.toHaveBeenCalled();
  expect(submit).not.toHaveBeenCalled();
  rerender(view(false));
  fireEvent.click(button);
  expect(press).toHaveBeenCalledTimes(1);
  expect(submit).toHaveBeenCalledTimes(1);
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

it("keeps a busy Try again focused and ignores presses until the retry ends (#654)", () => {
  const retry = vi.fn();
  const { rerender } = render(
    <RegionError
      error={new Error("down")}
      message="It didn’t load."
      retry={retry}
    />,
  );
  const button = screen.getByRole("button", { name: "Try again" });
  button.focus();
  rerender(
    <RegionError
      error={new Error("down")}
      message="It didn’t load."
      retry={retry}
      busy
    />,
  );
  expect(button).toBeEnabled();
  expect(button).toHaveAttribute("aria-disabled", "true");
  expect(button).toHaveFocus();
  fireEvent.click(button);
  expect(retry).not.toHaveBeenCalled();
  rerender(
    <RegionError
      error={new Error("down")}
      message="It didn’t load."
      retry={retry}
    />,
  );
  expect(button).not.toHaveAttribute("aria-disabled");
  fireEvent.click(button);
  expect(retry).toHaveBeenCalledOnce();
});
