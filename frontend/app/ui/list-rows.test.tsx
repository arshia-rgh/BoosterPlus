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

it("shows status as a word plus one mark: an icon on amber and rose, a dot otherwise, none once ended (R-004)", () => {
  const { container } = render(
    <>
      <ListPill tone="action">Waiting for you</ListPill>
      <ListPill tone="problem">Delivery failed</ListPill>
      <ListPill tone="working">In queue</ListPill>
      <ListPill tone="done">Completed</ListPill>
      <ListPill tone="closed">Cancelled</ListPill>
    </>,
  );
  const pill = (text: string) => screen.getByText(text);
  for (const text of ["Waiting for you", "Delivery failed"]) {
    expect(pill(text).querySelector(".icon")).not.toBeNull();
    expect(pill(text).querySelector(".list-status-dot")).toBeNull();
  }
  for (const text of ["In queue", "Completed"]) {
    expect(pill(text).querySelector(".icon")).toBeNull();
    expect(pill(text).querySelector(".list-status-dot")).not.toBeNull();
  }
  expect(pill("Cancelled").children).toHaveLength(0);
  // A list row never draws the tinted record-header pill.
  expect(container.querySelector(".status-pill")).toBeNull();
});

it("keeps the one tinted pill for the order-record header", () => {
  render(<StatusPill tone="done">Completed</StatusPill>);
  expect(screen.getByText("Completed")).toHaveClass("status-pill");
});

it("formats list dates with the one formatter", () => {
  const now = new Date("2026-11-15T12:00:00Z");
  expect(listDate("2026-11-15T09:12:30Z", now)).toBe("15 Nov, 09:12");
  expect(listDate("2025-11-15T09:12:30Z", now)).toBe("15 Nov 2025, 09:12");
  expect(listDate("nonsense", now)).toBe("nonsense");
});
