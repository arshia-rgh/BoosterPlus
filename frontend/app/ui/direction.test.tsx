import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Tabs } from "./primitives/tabs";
import { TableRegion } from "./primitives";
import { RecordShell } from "./record-shell";

beforeEach(() => {
  document.documentElement.setAttribute("dir", "rtl");
});
afterEach(() => {
  document.documentElement.removeAttribute("dir");
  vi.restoreAllMocks();
});

const items = ["First", "Second", "Third"].map((label) => ({
  id: label,
  label,
  content: <p>{label} content</p>,
}));

it("uses visual left/right keys for RTL tabs and keeps Home/End logical", () => {
  render(<Tabs label="Details" items={items} />);
  fireEvent.keyDown(screen.getByRole("tab", { name: "First" }), {
    key: "ArrowLeft",
  });
  expect(screen.getByRole("tab", { name: "Second" })).toHaveFocus();
  fireEvent.keyDown(screen.getByRole("tab", { name: "Second" }), {
    key: "ArrowRight",
  });
  expect(screen.getByRole("tab", { name: "First" })).toHaveFocus();
  fireEvent.keyDown(screen.getByRole("tab", { name: "First" }), { key: "End" });
  expect(screen.getByRole("tab", { name: "Third" })).toHaveFocus();
  fireEvent.keyDown(screen.getByRole("tab", { name: "Third" }), {
    key: "Home",
  });
  expect(screen.getByRole("tab", { name: "First" })).toHaveFocus();
});

it("respects an explicitly LTR tab group inside the Arabic page", () => {
  render(
    <div dir="ltr">
      <Tabs label="Details" items={items} />
    </div>,
  );
  fireEvent.keyDown(screen.getByRole("tab", { name: "First" }), {
    key: "ArrowRight",
  });
  expect(screen.getByRole("tab", { name: "Second" })).toHaveFocus();
});

it("keeps table arrow scrolling physical and leaves child inputs alone", () => {
  render(
    <TableRegion label="Orders">
      <input aria-label="Filter" />
    </TableRegion>,
  );
  const region = screen.getByRole("region");
  const scroll = vi.fn();
  region.scrollBy = scroll;
  fireEvent.keyDown(region, { key: "ArrowLeft" });
  expect(scroll).toHaveBeenLastCalledWith({ left: -80 });
  fireEvent.keyDown(region, { key: "ArrowRight" });
  expect(scroll).toHaveBeenLastCalledWith({ left: 80 });
  fireEvent.keyDown(screen.getByRole("textbox"), { key: "ArrowLeft" });
  expect(scroll).toHaveBeenCalledTimes(2);
});

it("brings the current record section back into view after switching direction without losing a draft", async () => {
  document.documentElement.setAttribute("dir", "ltr");
  render(
    <MemoryRouter initialEntries={["/orders/order-1/messages"]}>
      <RecordShell
        id="order-1"
        title="Order"
        workspace="My account"
        status="Open"
        stickyStatus="Open"
        back={{ to: "/orders", label: "Orders" }}
        sections={[
          { id: "overview", label: "Overview" },
          { id: "messages", label: "Messages" },
        ]}
      >
        {() => <input aria-label="Draft" defaultValue="Keep this message" />}
      </RecordShell>
    </MemoryRouter>,
  );
  const navigation = screen.getByRole("navigation", { name: "Order sections" });
  const selected = screen.getByRole("link", { name: "Messages" });
  vi.spyOn(navigation, "getBoundingClientRect").mockReturnValue(
    new DOMRect(100, 0, 300, 44),
  );
  vi.spyOn(selected, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(-200 - navigation.scrollLeft, 0, 140, 44),
  );
  screen.getByRole("textbox", { name: "Draft" }).focus();
  document.documentElement.setAttribute("dir", "rtl");
  await waitFor(() => {
    expect(navigation.scrollLeft).toBe(-340);
  });
  expect(screen.getByRole("textbox", { name: "Draft" })).toHaveFocus();
  expect(screen.getByRole("textbox", { name: "Draft" })).toHaveValue(
    "Keep this message",
  );
});
