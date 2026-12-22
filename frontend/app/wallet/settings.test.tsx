import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { OwnerWalletSettings } from "./finance";
import { EditorLockContext } from "../ui/editor-lock";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());
const saved = {
  version: 6,
  fee_mode: "customer",
  rate_mode: "fixed",
  min_topup_minor: "500",
  min_withdraw_minor: "2000",
};
// #570: NOWPayments refuses a floating rate when the customer pays its fee,
// so the board's segmented Floating stays unavailable until PLAYORA pays.
it("keeps a floating rate unavailable while the customer pays the fee", () => {
  vi.mocked(useResource).mockReturnValue({
    data: saved,
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter>
      <OwnerWalletSettings />
    </MemoryRouter>,
  );
  const floating = screen.getByRole("button", { name: "Floating" });
  expect(floating).toBeDisabled();
  expect(screen.getByText(/requires a fixed rate/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "PLAYORA" }));
  expect(floating).toBeEnabled();
  expect(screen.queryByText(/requires a fixed rate/)).not.toBeInTheDocument();
  fireEvent.click(floating);
  expect(floating).toHaveAttribute("aria-pressed", "true");
  // Back to the customer: the rate returns to fixed.
  fireEvent.click(screen.getByRole("button", { name: "Customer" }));
  expect(screen.getByRole("button", { name: "Fixed" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // Back at the saved terms: nothing to save.
  expect(
    screen.getByRole("button", { name: "Save wallet settings" }),
  ).toBeDisabled();
});

// #570 (Q13): "Saved [date]" shows only a recorded save; settings saved before
// migration 66 have none, and no date is invented for them.
it.each([
  [null, false],
  ["2026-12-20T10:30:00Z", true],
])("shows the save time only when one is recorded (%s)", (updated, shown) => {
  vi.mocked(useResource).mockReturnValue({
    data: { ...saved, updated_at: updated },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter>
      <OwnerWalletSettings />
    </MemoryRouter>,
  );
  const line = screen.getByText(/Saved revision 6/);
  expect(/· Saved \S/.test(line.textContent)).toBe(shown);
  expect(
    document.querySelector('time[datetime="2026-12-20T10:30:00Z"]') !== null,
  ).toBe(shown);
});

// #570 designer round 1: below 768 (R-088) the page shows the saved settings
// read-only instead of a hidden form.
it("shows the saved settings read-only while the editor is locked", () => {
  vi.mocked(useResource).mockReturnValue({
    data: saved,
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter>
      <EditorLockContext.Provider value={true}>
        <OwnerWalletSettings />
      </EditorLockContext.Provider>
    </MemoryRouter>,
  );
  expect(
    screen.queryByRole("button", { name: "Save wallet settings" }),
  ).toBeNull();
  expect(screen.getByText("Customer")).toBeVisible();
  expect(screen.getByText("Fixed")).toBeVisible();
  expect(screen.getByText("USD 5.00")).toBeVisible();
  expect(screen.getByText("USD 20.00")).toBeVisible();
});
