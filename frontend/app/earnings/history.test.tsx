import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { earningsSchema } from "./model";
import { EarningsDetail, EarningsList } from "./page";

afterEach(() => {
  vi.useRealTimers();
});
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());
const accepted = {
  id: "accepted",
  revision: 1,
  state: "accepted",
  net_minor: "2500",
  terms: "Complete the agreed twenty ranked wins",
  reason: "Initial reviewed assignment",
  created_at: "2026-11-03T12:00:00Z",
  accepted_at: "2026-11-03T12:10:00Z",
  replaces_id: "",
};
const proposed = {
  ...accepted,
  id: "proposal",
  revision: 3,
  state: "proposed",
  net_minor: "1000",
  terms: "Complete the remaining eight ranked wins",
  accepted_at: null,
  replaces_id: "accepted",
};
const value = earningsSchema.parse({
  id: "assignment",
  order_id: "order",
  game: "MLBB",
  service: "Ranked wins",
  order_state: "in_progress",
  version: 4,
  current: true,
  agreement: proposed,
  accepted_agreement: accepted,
  agreements: [proposed],
  agreements_next: 3,
  released: null,
  settlement_required: false,
  release_eligible: false,
  release_blocks: [
    "agreement_not_accepted",
    "work_not_approved",
    "unrecognized_future_review",
  ],
  history: [],
  created_at: accepted.created_at,
});
it("keeps the agreed pay and the new offer readable during a reduction and loads earlier terms", () => {
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("/agreements?")
      ? { agreements: [accepted], next: 0 }
      : value,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  render(
    <MemoryRouter initialEntries={["/booster/earnings/assignment"]}>
      <Routes>
        <Route path="/booster/earnings/:id" element={<EarningsDetail />} />
      </Routes>
    </MemoryRouter>,
  );
  // One line says whose turn it is and what declining keeps.
  const pay = screen.getByText("Agreed pay").nextElementSibling;
  expect(pay?.querySelector(".money")).toHaveTextContent(/^USD 25\.00$/);
  expect(screen.getByText("Your turn")).toBeVisible();
  expect(
    screen.getByText("Accept USD 10.00, or decline to keep USD 25.00."),
  ).toBeVisible();
  // While an offer waits, both the agreed and the new terms are open to read.
  const terms = within(
    screen
      .getByRole("button", { name: "Work and pay terms" })
      .closest(".disclosure") as HTMLElement,
  );
  expect(terms.getByText(accepted.terms)).toBeVisible();
  expect(
    terms
      .getByRole("heading", { name: "New offer · USD 10.00" })
      .querySelector(".money"),
  ).toHaveTextContent(/^USD 10\.00$/);
  expect(terms.getByText(proposed.terms)).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Accept USD 10.00" }),
  ).toBeVisible();
  expect(
    screen.queryByText("unrecognized_future_review"),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "History" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Load older agreements" }),
  );
  expect(vi.mocked(useResource)).toHaveBeenCalledWith(
    "/booster/earnings/assignment/agreements?before=3",
    expect.anything(),
  );
  expect(
    screen
      .getByRole("button", {
        // AB1: sentence-case state, no-break separators.
        name: "Revision 1\u00a0· USD 25.00 net\u00a0· Accepted",
      })
      .querySelector(".money"),
  ).toHaveTextContent(/^USD 25\.00$/);
  expect(
    screen.queryByRole("button", { name: "Load older agreements" }),
  ).not.toBeInTheDocument();
});

it("uses authoritative whole-order totals rather than adding the current page and keeps order scope when paging", () => {
  vi.mocked(useResource).mockReturnValue({
    data: {
      earnings: [value],
      next: "next-share",
      totals: {
        order_id: "order",
        assignments: 4,
        agreed_minor: "7000",
        released_minor: "2000",
        pending_minor: "5000",
      },
    },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter
      initialEntries={[
        "/admin/finance/booster-earnings?order_id=order&state=proposed&user_id=person",
      ]}
    >
      <EarningsList admin />
    </MemoryRouter>,
  );
  expect(screen.getByText("USD 70.00")).toHaveClass("money");
  const share = screen.getByRole("article").querySelector("strong");
  expect(share?.querySelector(".money")).toHaveTextContent(/^USD 25\.00$/);
  expect(share).toHaveTextContent("USD 25.00 agreed net");
  expect(share).not.toHaveClass("money");
  expect(screen.getByText("USD 20.00")).toBeVisible();
  expect(screen.getByText("USD 50.00")).toBeVisible();
  expect(screen.queryByLabelText("Earnings status")).not.toBeInTheDocument();
  expect(vi.mocked(useResource)).toHaveBeenCalledWith(
    "/admin/finance/booster-earnings?after=&order_id=order",
    expect.anything(),
  );
  fireEvent.click(screen.getByRole("button", { name: "More agreements" }));
  expect(vi.mocked(useResource)).toHaveBeenCalledWith(
    "/admin/finance/booster-earnings?after=next-share&order_id=order",
    expect.anything(),
  );
});

it("says approved work waits for payout and keeps unchanged terms closed until asked", () => {
  vi.mocked(useResource).mockReturnValue({
    data: {
      ...value,
      agreement: accepted,
      accepted_agreement: accepted,
      work_approved: true,
      release_eligible: true,
      release_blocks: [],
    },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter initialEntries={["/booster/earnings/assignment"]}>
      <Routes>
        <Route path="/booster/earnings/:id" element={<EarningsDetail />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(
    screen.getByText("Work approved. Waiting for staff to pay you."),
  ).toBeVisible();
  expect(screen.getByText("Not yet")).toBeVisible();
  const summary = screen.getByRole("button", { name: "Work and pay terms" });
  expect(summary).toHaveAttribute("aria-expanded", "false");
  expect(summary.closest(".disclosure")).not.toHaveAttribute("data-open");
  expect(screen.getByText(accepted.terms)).not.toBeVisible();
  fireEvent.click(summary);
  expect(screen.getByText(accepted.terms)).toBeVisible();
});
it("puts the pay terms being accepted in the consent box above a versioned tick", () => {
  vi.useFakeTimers({ now: new Date("2026-11-15T12:00:00Z"), toFake: ["Date"] });
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("/agreements?")
      ? { agreements: [accepted], next: 0 }
      : value,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  render(
    <MemoryRouter initialEntries={["/booster/earnings/assignment"]}>
      <Routes>
        <Route path="/booster/earnings/:id" element={<EarningsDetail />} />
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Accept USD 10.00" }));
  const box = screen.getByRole("region", { name: "Terms for this pay" });
  expect(box).toHaveTextContent(proposed.terms);
  expect(box.closest(".disclosure")).toBeNull();
  const tick = screen.getByRole("checkbox", {
    name: "I accept USD 10.00 for this work. (version 3, 3 Nov)",
  });
  expect(tick).not.toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Accept this pay" }));
  expect(tick).toHaveAttribute("aria-invalid", "true");
});

it("puts a final pay amount in the money style on the list line (AA2)", () => {
  const final = { ...accepted, id: "final", revision: 2, net_minor: "1000" };
  vi.mocked(useResource).mockReturnValue({
    data: {
      earnings: [
        earningsSchema.parse({
          ...value,
          agreement: final,
          accepted_agreement: final,
          agreements: [final],
          final: true,
          final_from_minor: "2500",
        }),
      ],
      next: "",
    },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter initialEntries={["/admin/finance/booster-earnings"]}>
      <EarningsList admin />
    </MemoryRouter>,
  );
  const line = screen.getByText(/^Final pay/, { selector: "p" });
  expect(line.textContent).toBe("Final pay · USD 10.00");
  expect(line.querySelector(".money")).toHaveTextContent(/^USD 10\.00$/);
});
