import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Tabs } from "./tabs";
import { ToastRegion, announce, toast } from "./toast";

afterEach(() => {
  vi.useRealTimers();
});

it("moves between tabs with arrow keys and activates them", () => {
  render(
    <Tabs
      label="Product details"
      items={[
        { id: "overview", label: "Overview", content: <p>Overview body</p> },
        { id: "terms", label: "Terms", content: <p>Terms body</p> },
      ]}
    />,
  );
  const overview = screen.getByRole("tab", { name: "Overview" });
  expect(overview).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("tabpanel")).toHaveTextContent("Overview body");
  fireEvent.keyDown(overview, { key: "ArrowRight" });
  const terms = screen.getByRole("tab", { name: "Terms" });
  expect(terms).toHaveAttribute("aria-selected", "true");
  expect(terms).toHaveFocus();
  expect(screen.getByRole("tabpanel")).toHaveTextContent("Terms body");
  fireEvent.keyDown(terms, { key: "Home" });
  expect(overview).toHaveFocus();
});

it("announces toasts politely or assertively and dismisses them after 5 s", () => {
  vi.useFakeTimers();
  render(<ToastRegion />);
  act(() => {
    toast("Saved to favourites");
    toast("Connection lost", { assertive: true });
  });
  expect(screen.getByRole("status")).toHaveTextContent("Saved to favourites");
  expect(screen.getByRole("alert")).toHaveTextContent("Connection lost");
  act(() => {
    vi.advanceTimersByTime(5000);
  });
  expect(screen.getByRole("status")).toHaveTextContent("");
  expect(screen.getByRole("status").querySelector(".toast")).toBeNull();
});

it("announces a sentence in the existing polite region, inside an open dialog when there is one", () => {
  vi.useFakeTimers();
  render(<ToastRegion />);
  act(() => {
    announce("Price changed. Please review and accept again.");
    vi.advanceTimersByTime(20);
  });
  // No visible toast: the root polite region's hidden announcer speaks.
  expect(screen.getByRole("status").querySelector(".toast")).toBeNull();
  expect(screen.getByRole("status")).toHaveTextContent(
    "Price changed. Please review and accept again.",
  );
  const dialog = document.createElement("dialog");
  dialog.setAttribute("open", "");
  const inside = document.createElement("p");
  inside.setAttribute("aria-live", "polite");
  inside.setAttribute("data-announcer", "");
  dialog.append(inside);
  document.body.append(dialog);
  act(() => {
    announce("Amount changed.");
    vi.advanceTimersByTime(20);
  });
  expect(inside).toHaveTextContent("Amount changed.");
  dialog.remove();
});
