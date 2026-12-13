import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ListPill, StatusPill, listDate, pillText } from "./list-rows";

it("writes status pill words in sentence case (§2.3)", () => {
  expect(pillText("submitted")).toBe("Submitted");
  expect(pillText("in queue")).toBe("In queue");
  expect(pillText("awaiting_payment")).toBe("Awaiting payment");
  expect(pillText("Waiting for you")).toBe("Waiting for you");
  render(<ListPill tone="working">in_progress</ListPill>);
  expect(screen.getByText("In progress")).toHaveClass("list-pill");
});

it("shows status as a tinted pill with one word and no mark (design system 2.1)", () => {
  const { container } = render(
    <>
      <ListPill tone="action">Waiting for you</ListPill>
      <ListPill tone="problem">Delivery failed</ListPill>
      <ListPill tone="working">In queue</ListPill>
      <ListPill tone="done">Completed</ListPill>
      <ListPill tone="closed">Cancelled</ListPill>
    </>,
  );
  for (const [text, tone] of [
    ["Waiting for you", "action"],
    ["Delivery failed", "problem"],
    ["In queue", "working"],
    ["Completed", "done"],
    ["Cancelled", "closed"],
  ] as const) {
    const pill = screen.getByText(text);
    expect(pill).toHaveAttribute("data-tone", tone);
    expect(pill.children).toHaveLength(0);
  }
  expect(container.querySelector(".status-pill")).toBeNull();
});

it("draws the order-record header status with the same pill", () => {
  render(<StatusPill tone="done">Completed</StatusPill>);
  expect(screen.getByText("Completed")).toHaveClass("status-pill");
  expect(screen.getByText("Completed")).toHaveAttribute("data-tone", "done");
});

it("formats list dates with the one formatter", () => {
  const now = new Date("2026-11-15T12:00:00Z");
  expect(listDate("2026-11-15T09:12:30Z", now)).toBe("15 Nov, 09:12");
  expect(listDate("2025-11-15T09:12:30Z", now)).toBe("15 Nov 2025, 09:12");
  expect(listDate("nonsense", now)).toBe("nonsense");
});
