import "../../tests/dialog";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import Finance from "./finance";
import { emptyRemedies, remedyLabels, type Settings } from "./model";

const settings: Settings = {
  version: 1,
  configured: true,
  enabled: true,
  published: null,
  draft: {
    label: "Reviewed saved policy",
    text: "Reviewed synthetic customer payment terms.",
    method: "wallet",
    currencies: ["USD"],
    routes: [],
    fee_mode: "customer",
    rate_mode: "fixed",
    window_minutes: 30,
    remedies: {
      ...emptyRemedies,
      ...Object.fromEntries(
        remedyLabels.map(([key]) => [
          key,
          "Reviewed synthetic service remedy terms.",
        ]),
      ),
      dispute_hours: 48,
    },
  },
};
vi.mock("../orders/resource", () => ({
  useResource: (path: string) => ({
    data: path === "/admin/finance/policy" ? settings : null,
    loading: false,
    error: null,
    reload: vi.fn(),
  }),
}));
vi.mock("./case-queue", () => ({ default: () => null }));
vi.mock("./reconciliation", () => ({ default: () => null }));
vi.mock("../wallet/finance", () => ({
  OwnerWalletSettings: () => null,
  TopupExceptions: () => null,
  WithdrawalQueue: () => null,
}));
vi.mock("../wallet/staff-history", () => ({
  Deposits: () => null,
  FinanceWalletActivity: () => null,
}));
vi.mock("../earnings/page", () => ({ EarningsList: () => null }));
// Use the actual Finance view containers and policy editor. The payout fixture
// registers the same draft/busy contract without issuing a financial request.
vi.mock("../resale/payout-queue", async () => {
  const { useState } = await import("react");
  const { useRecordDraft } = await import("../ui/record-drafts");
  return {
    default: function PayoutDraft() {
      const [draft, setDraft] = useState("");
      const [busy, setBusy] = useState(false);
      useRecordDraft(!!draft, busy);
      return (
        <section aria-label="Synthetic payout review">
          <label>
            Payout review draft
            <textarea
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => {
              setBusy(!busy);
            }}
          >
            {busy
              ? "Finish synthetic payout request"
              : "Start synthetic payout request"}
          </button>
        </section>
      );
    },
  };
});
afterEach(() => {
  vi.restoreAllMocks();
});
function setup(entries = ["/admin/finance/policy?payoutAfter=current"]) {
  const router = createMemoryRouter(
    [
      { path: "/admin/finance/:view?", element: <Finance /> },
      { path: "/admin/orders", element: <h1>Orders destination</h1> },
    ],
    { initialEntries: entries },
  );
  render(<RouterProvider router={router} />);
  return router;
}
it("uses one visible Finance guard for policy and payout drafts after switching away from both editors", async () => {
  const warn = vi.spyOn(console, "warn");
  const router = setup();
  const policy = await screen.findByLabelText("Policy title");
  fireEvent.click(screen.getByText("Payment wording", { exact: true }));
  fireEvent.change(policy, { target: { value: "Unsent policy title" } });
  fireEvent.click(screen.getByRole("link", { name: "Seller earnings" }));
  const payout = screen.getByLabelText("Payout review draft");
  expect(payout).toBeVisible();
  fireEvent.change(payout, { target: { value: "Unsent settlement details" } });
  fireEvent.click(screen.getByRole("link", { name: "Order payments" }));
  expect(router.state.location.search).toContain("payoutAfter=current");
  expect(payout).not.toBeVisible();
  expect(policy).not.toBeVisible();
  await act(async () => {
    await router.navigate("/admin/orders");
  });
  const prompt = await screen.findByRole("alertdialog");
  expect(prompt).toBeVisible();
  expect(
    screen.getByRole("heading", {
      name: "Leave without saving these changes?",
    }),
  ).toHaveFocus();
  expect(
    screen.getByRole("heading", {
      name: "Leave without saving these changes?",
    }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Stay" }));
  expect(payout).toHaveValue("Unsent settlement details");
  fireEvent.click(screen.getByRole("link", { name: "Payment policy" }));
  expect(policy).toHaveValue("Unsent policy title");
  fireEvent.change(policy, { target: { value: settings.draft.label } });
  fireEvent.click(screen.getByRole("link", { name: "Order payments" }));
  await act(async () => {
    await router.navigate("/admin/orders");
  });
  expect(await screen.findByRole("alertdialog")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Stay" }));
  fireEvent.click(screen.getByRole("link", { name: "Seller earnings" }));
  fireEvent.change(payout, { target: { value: "" } });
  await act(async () => {
    await router.navigate("/admin/orders");
  });
  expect(
    await screen.findByRole("heading", { name: "Orders destination" }),
  ).toBeVisible();
  expect(warn.mock.calls.flat().join(" ")).not.toContain(
    "A router only supports one blocker",
  );
});
it("guards payout cursor Back and removal while pending, then allows navigation after the draft is cleared", async () => {
  const router = setup([
    "/admin/finance/payouts?payoutAfter=older",
    "/admin/finance/payouts?payoutAfter=current",
  ]);
  await screen.findByLabelText("Policy title");
  fireEvent.change(screen.getByLabelText("Payout review draft"), {
    target: { value: "Pending review" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Start synthetic payout request" }),
  );
  await act(async () => {
    await router.navigate(-1);
  });
  expect(await screen.findByRole("alertdialog")).toBeVisible();
  expect(router.state.location.search).toContain("payoutAfter=current");
  expect(
    screen.getByRole("button", { name: "Leave without saving" }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Stay" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Finish synthetic payout request" }),
  );
  await act(async () => {
    await router.navigate("/admin/finance/payments");
  });
  expect(await screen.findByRole("alertdialog")).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Leave without saving" }),
  ).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Stay" }));
  expect(screen.getByLabelText("Payout review draft")).toHaveValue(
    "Pending review",
  );
  fireEvent.change(screen.getByLabelText("Payout review draft"), {
    target: { value: "" },
  });
  await act(async () => {
    await router.navigate(-1);
  });
  await waitFor(() => {
    expect(router.state.location.search).toContain("payoutAfter=older");
  });
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
});
