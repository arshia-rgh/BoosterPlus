import "../../tests/dialog";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EditorPriceNotice, PriceBadges, PriceChecks } from "./price-alerts";
import {
  alertBody,
  belowCost,
  bySeverity,
  intervalLabel,
  shortTime,
  usdCents,
  usdDecimal,
} from "./price-format";
import type { PriceReview, PriceSync } from "./model";
import { useResource } from "../orders/resource";
import { APIError, post } from "../identity/api";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
const review = (
  status: PriceReview["status"],
  title: string,
  more: Partial<PriceReview> = {},
): PriceReview => ({
  product_id: title.toLowerCase().replaceAll(" ", "-"),
  title,
  game: "Mobile Legends",
  state: "published",
  supplier_product_id: "mlbb:diamonds:86",
  status,
  attention: "open",
  version: 2,
  quantity: "1",
  baseline_total: "1.005",
  supplier_total: "1.2",
  selling_minor: "1234",
  failures: 2,
  checked_at: "2026-10-22T08:00:00Z",
  detected_at: "2026-10-22T00:00:00Z",
  repriced_at: null,
  repriced_from_minor: "",
  repriced_to_minor: "",
  repriced_from_total: "",
  repriced_to_total: "",
  ...more,
});
let sync: PriceSync;
const reload = vi.fn();
beforeEach(() => {
  sync = {
    automatic: [],
    automatic_count: 0,
    last_success_at: "2026-10-22T08:05:00Z",
    interval_minutes: 480,
    configured: true,
    last_run: {
      state: "complete",
      started_at: "2026-10-22T08:00:00Z",
      finished_at: "2026-10-22T08:05:00Z",
      checked: 224,
      repriced: 0,
      flagged: 2,
      deferred: 0,
      failed: 0,
      issue: "",
    },
    next_check_at: "2026-10-22T16:00:00Z",
    attention_count: 2,
    attention: [
      review("override_changed", "Cheap pass", {
        quantity: "5",
        supplier_total: "5.25",
        selling_minor: "499",
      }),
      review("requirements_changed", "Blocked pass"),
    ],
    repriced: [],
  };
  vi.mocked(useResource).mockImplementation(() => ({
    data: sync,
    error: null,
    loading: false,
    reload,
  }));
});
afterEach(() => vi.clearAllMocks());
function mount(element: React.ReactNode) {
  const router = createMemoryRouter([{ path: "/", element }], {
    initialEntries: ["/"],
  });
  return render(<RouterProvider router={router} />);
}
it("formats exact amounts, intervals and cost comparisons without rounding", () => {
  expect(usdCents("1234")).toBe("USD 12.34");
  expect(usdCents("x")).toBe("Not available");
  expect(usdDecimal("1.005")).toBe("USD 1.005");
  expect(usdDecimal("3")).toBe("USD 3.00");
  expect(usdDecimal("01.2")).toBe("Not available");
  expect(usdDecimal("")).toBe("Not available");
  expect(belowCost("499", "5.25")).toBe(true);
  expect(belowCost("525", "5.25")).toBe(false);
  expect(belowCost("100", "1.001")).toBe(true);
  expect(belowCost("101", "1.001")).toBe(false);
  expect(belowCost("100", "bad")).toBe(false);
  expect(intervalLabel(480)).toBe("8 hours");
  expect(intervalLabel(60)).toBe("1 hour");
  expect(intervalLabel(90)).toBe("90 minutes");
  expect(intervalLabel(150)).toBe("2 hours 30 minutes");
  expect(shortTime("not a date")).toBe("");
  expect(
    bySeverity([
      review("check_failed", "A"),
      review("override_changed", "B"),
      review("requirements_changed", "C"),
    ]).map((item) => item.title),
  ).toEqual(["C", "B", "A"]);
});
it("leads with blocking alerts and keeps a fixed price after review", async () => {
  vi.mocked(post).mockResolvedValue({
    ...review("override_changed", "Cheap pass"),
    attention: "acknowledged",
  });
  const changed = vi.fn();
  mount(<PriceChecks search="q=pass" onChanged={changed} />);
  expect(
    screen.getByRole("heading", { level: 2, name: "Supplier checks" }),
  ).toBeTruthy();
  const titles = screen
    .getAllByRole("heading", { level: 3 })
    .map((node) => node.textContent);
  expect(titles).toEqual(["Needs attention (2)", "Blocked pass", "Cheap pass"]);
  expect(screen.getByText("Supplier cost for 5 units")).toBeTruthy();
  expect(
    screen.getByText("Your price is below the new supplier cost."),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Keep my price/ }));
  await waitFor(() => {
    expect(screen.getByText("Kept your price for Cheap pass.")).toBeTruthy();
  });
  expect(post).toHaveBeenCalledWith(
    "/admin/shop/price-sync/cheap-pass/acknowledge",
    { version: 2 },
    expect.anything(),
  );
  expect(reload).toHaveBeenCalled();
  expect(changed).toHaveBeenCalled();
  expect(
    screen.getByRole("heading", { level: 2, name: "Supplier checks" }),
  ).toBeTruthy();
});
it("explains a stale acknowledgement and offers a reload", async () => {
  const stale = new APIError("conflict");
  stale.status = 409;
  stale.code = "shop_conflict";
  vi.mocked(post).mockRejectedValue(stale);
  mount(<PriceChecks search="" />);
  fireEvent.click(screen.getByRole("button", { name: /Keep my price/ }));
  await waitFor(() => {
    expect(
      screen.getByText("This alert changed since you loaded it."),
    ).toBeTruthy();
  });
  fireEvent.click(screen.getByRole("button", { name: "Reload alerts" }));
  await waitFor(() => {
    expect(screen.getByText("Alerts reloaded.")).toBeTruthy();
  });
});
it("shows quiet and failed schedule states", () => {
  sync = {
    ...sync,
    attention: [],
    attention_count: 0,
    last_run: sync.last_run && {
      ...sync.last_run,
      state: "failed",
      issue: "supplier_unavailable",
    },
  };
  mount(<PriceChecks search="" />);
  expect(
    screen.getByRole("heading", { level: 2, name: "Supplier checks" }),
  ).toBeTruthy();
  expect(screen.getByText(/Couldn’t check the supplier/)).toBeTruthy();
});
it("renders row badges and the editor notice", async () => {
  vi.mocked(post).mockResolvedValue({
    ...review("unavailable", "Pass"),
    attention: "acknowledged",
  });
  const { unmount } = mount(
    <PriceBadges
      status="override_changed"
      attention="open"
      repricedAt="2026-10-21T08:00:00Z"
    />,
  );
  expect(screen.getByText("Supplier price changed")).toBeTruthy();
  expect(screen.getByText(/Price updated/)).toBeTruthy();
  unmount();
  const changed = vi.fn();
  mount(
    <EditorPriceNotice
      review={review("unavailable", "Pass")}
      onChanged={changed}
    />,
  );
  expect(
    screen.getByRole("heading", { name: "Supplier offer unavailable" }),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Dismiss/ }));
  await waitFor(() => {
    expect(screen.getByText("Alert dismissed.")).toBeTruthy();
  });
  expect(changed).toHaveBeenCalled();
});

const automated = (hold = "unreleased", state = "draft"): PriceReview =>
  review("unreleased", "Approved diamonds", {
    attention: "",
    state,
    automation: {
      hold,
      availability: hold === "unreleased" ? "unknown" : "unavailable",
      issue: "",
      last_success_at: "2026-10-25T12:00:00Z",
      next_check_at: "2026-10-25T12:15:00Z",
      recoveries: 0,
      publish_when_ready: hold === "unreleased" && state === "draft",
      last_action: "",
      last_action_at: null,
    },
  });
it("keeps waiting drafts and automatic holds apart from staff decisions", () => {
  sync = {
    ...sync,
    attention: [],
    attention_count: 0,
    automatic: [
      automated(),
      { ...automated("unavailable", "paused"), product_id: "paused-diamonds" },
    ],
    automatic_count: 2,
  };
  mount(<PriceChecks search="" />);
  expect(screen.getByRole("heading", { name: "Supplier checks" })).toBeTruthy();
  expect(screen.queryByRole("heading", { name: /Needs attention/ })).toBeNull();
  expect(
    screen.getByText("Approved for automatic publication after checks pass."),
  ).toBeTruthy();
  expect(
    screen.getByText("Paused by staff. Supplier checks will not resume sales."),
  ).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Dismiss/ })).toBeNull();
});
it("labels a sync as an action and preserves fixed prices", async () => {
  vi.mocked(post).mockResolvedValue({ queued: true });
  mount(<PriceChecks search="" />);
  expect(
    screen.getByText(
      "Applies automatic updates to eligible markup listings. Fixed prices stay unchanged.",
    ),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Sync now" }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/admin/shop/price-sync",
      {},
      expect.anything(),
    );
  });
  expect(
    screen.getByText("Supplier sync queued. Reload status to see the results."),
  ).toBeTruthy();
});
it("shows availability and the current publication blocker in the editor", () => {
  const item = automated("needs_refresh");
  item.status = "needs_refresh";
  item.attention = "open";
  if (item.automation) {
    item.automation.issue = "draft_changed";
  }
  mount(<EditorPriceNotice review={item} onChanged={() => {}} />);
  expect(screen.queryByText(/Released|Unreleased|Release status/)).toBeNull();
  expect(screen.getByText(/This draft changed after approval/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Dismiss/ })).toBeNull();
});

it("shows quiet hold and recovery badges independently of price alerts", () => {
  const view = mount(<PriceBadges supplierHold="unavailable" attention="" />);
  expect(screen.getByText("Supplier hold")).toBeTruthy();
  view.unmount();
  mount(<PriceBadges supplierHold="recovering" attention="" />);
  expect(screen.getByText("Confirming availability")).toBeTruthy();
});

it("shows actual failures before an approved draft message", () => {
  const item = automated();
  if (!item.automation) throw new Error("fixture missing automation");
  item.automation.issue = "check_failed";
  expect(alertBody(item)).toContain("Couldn’t check the supplier");
  item.automation.issue = "";
  item.automation.hold = "unavailable";
  expect(alertBody(item)).toContain("This approved draft stays private");
  item.automation.recoveries = 1;
  expect(alertBody(item)).toContain("second successful check");
  item.automation.hold = "requirements_changed";
  expect(alertBody(item)).toContain("could not be updated automatically");
});
it("explains legacy and normalized metadata holds without release claims", () => {
  for (const hold of ["unreleased", "availability_pending"]) {
    const item = automated(hold, "published");
    expect(alertBody(item)).toContain("Availability check pending");
  }
});

it("identifies historical metadata checks as pending, not failed", () => {
  const item = automated();
  mount(<EditorPriceNotice review={item} onChanged={() => {}} />);
  expect(
    screen.getByText("Availability check pending", { selector: "strong" }),
  ).toBeTruthy();
  expect(screen.getByText(/Previous supplier check:/)).toBeTruthy();
  expect(screen.queryByText("Couldn’t check availability")).toBeNull();
});

it("keeps price risk visible above products and reviews an exact alert in a dialog", async () => {
  mount(
    <PriceChecks search="q=pass">
      <input aria-label="Product search draft" defaultValue="Keep my search" />
    </PriceChecks>,
  );
  expect(
    screen.getByText(/Some listed selling prices are below supplier cost/),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: /Keep my price/ }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Review 2 issues" }));
  screen.getByRole("button", { name: "Review Cheap pass" }).focus();
  fireEvent.click(screen.getByRole("button", { name: "Review Cheap pass" }));
  const dialog = await screen.findByRole("dialog", { name: "Cheap pass" });
  expect(dialog).toBeVisible();
  // The hidden "to" between two amounts keeps a space on both sides.
  expect(dialog.querySelector("dd")?.textContent).toMatch(/ to USD /);
  expect(
    screen.getByText("Your price is below the new supplier cost."),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: /Keep my price/ })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Close Cheap pass" }));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Review Cheap pass" }),
    ).toHaveFocus(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Products" }));
  expect(screen.getByLabelText("Product search draft")).toHaveValue(
    "Keep my search",
  );
  expect(post).not.toHaveBeenCalled();
});

it("closes a refreshed stale-alert dialog before restoring page focus", async () => {
  const stale = Object.assign(new APIError("conflict"), {
    status: 409,
    code: "shop_conflict",
  });
  vi.mocked(post).mockRejectedValueOnce(stale);
  mount(
    <PriceChecks search="q=pass">
      <input aria-label="Product search draft" defaultValue="Keep my search" />
    </PriceChecks>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Review 2 issues" }));
  fireEvent.click(screen.getByRole("button", { name: "Review Cheap pass" }));
  expect(
    await screen.findByRole("dialog", { name: "Cheap pass" }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /Keep my price/ }));
  const reloadAlert = await screen.findByRole("button", {
    name: "Reload alerts",
  });
  await waitFor(() => expect(reloadAlert).toHaveFocus());
  expect(post).toHaveBeenCalledWith(
    "/admin/shop/price-sync/cheap-pass/acknowledge",
    { version: 2 },
    expect.anything(),
  );
  fireEvent.click(reloadAlert);
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(screen.getByText("Alerts reloaded.")).toBeVisible();
  await waitFor(() =>
    expect(
      screen.getByRole("heading", { name: "Supplier checks" }),
    ).toHaveFocus(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Products" }));
  expect(screen.getByLabelText("Product search draft")).toHaveValue(
    "Keep my search",
  );
});
