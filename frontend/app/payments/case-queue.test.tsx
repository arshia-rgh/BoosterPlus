import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { OutgoingLine } from "./case-queue";

// AB1: plain words, and an empty part drops its separator.
const line = (record: { issue: string; state: string; checked_at: string }) =>
  render(<OutgoingLine record={record} />).container.querySelector("p")
    ?.textContent ?? "";

it("reads issue and state in sentence case with no trailing separator", () => {
  expect(
    line({ issue: "amount_mismatch", state: "active", checked_at: "" }),
  ).toBe("Amount mismatch · Active");
});
it("drops an empty issue's separator and keeps the check time", () => {
  const text = line({
    issue: "",
    state: "standard",
    checked_at: "2026-11-23T11:51:00Z",
  });
  expect(text).toMatch(/^Standard · \S/);
  expect(text).not.toMatch(/·\s*$/);
});
it("shows only the time when issue and state are empty", () => {
  expect(
    line({ issue: " ", state: "", checked_at: "2026-11-23T11:51:00Z" }),
  ).not.toMatch(/·/);
});
it("leaves out an unreadable check time with its separator", () => {
  expect(
    line({ issue: "Mobile Legends", state: "standard", checked_at: "Ready" }),
  ).toBe("Mobile Legends · Standard");
});
