import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import CaseQueue from "./case-queue";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());

type Record = { issue: string; state: string; checked_at: string };
function stateCell(record: Record) {
  vi.mocked(useResource).mockImplementation((path: string) => ({
    data: path.startsWith("/admin/cases")
      ? { cases: [], next: "" }
      : {
          enabled: false,
          next: "",
          records: [
            { id: "r1", payment_id: "520", attempt_id: "a1", ...record },
          ],
        },
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  render(
    <MemoryRouter>
      <CaseQueue />
    </MemoryRouter>,
  );
  const row = screen.getAllByRole("row")[1];
  if (!row) throw new Error("no record row");
  return within(row).getAllByRole("cell");
}

// AB1: plain words, never a raw key; one value per pill.
it("shows the issue as the state pill and the state beneath it", () => {
  const cells = stateCell({
    issue: "amount_mismatch",
    state: "active",
    checked_at: "",
  });
  expect(cells[1]?.textContent).toBe("Amount mismatchActive");
});
it("shows the state alone when there is no issue", () => {
  const cells = stateCell({
    issue: " ",
    state: "standard",
    checked_at: "2026-11-23T11:51:00Z",
  });
  expect(cells[1]?.textContent).toBe("Standard");
  expect(cells[2]?.textContent).not.toBe("—");
});
it("leaves out an unreadable check time", () => {
  const cells = stateCell({
    issue: "",
    state: "standard",
    checked_at: "Ready",
  });
  expect(cells[2]?.textContent).toBe("—");
});
it("states that automatic provider transfers are paused", () => {
  stateCell({ issue: "", state: "standard", checked_at: "" });
  expect(
    screen.getByText(
      "Automatic provider transfers: paused. Provider observations cannot create an approval.",
    ),
  ).toBeTruthy();
});

// The case list used to arrive above the other two cards and push them down.
it("shows the lower cards once the case list has answered, and keeps them while it pages", () => {
  const outgoing = { enabled: false, next: "", records: [] };
  let cases: { data: unknown; error: unknown } = { data: null, error: null };
  vi.mocked(useResource).mockImplementation((path: string) => ({
    ...(path.startsWith("/admin/cases")
      ? cases
      : { data: outgoing, error: null }),
    loading: false,
    reload: vi.fn(),
  }));
  const page = () => (
    <MemoryRouter>
      <CaseQueue />
    </MemoryRouter>
  );
  const lower = () =>
    screen.queryByRole("region", { name: "Outgoing exceptions" });
  const { rerender } = render(page());
  expect(screen.getByText("Loading service cases…")).toBeVisible();
  expect(lower()).toBeNull();
  cases = { data: null, error: new Error("offline") };
  rerender(page());
  expect(lower()).toBeVisible();
  cases = { data: null, error: null };
  rerender(page());
  expect(lower()).toBeVisible();
});
