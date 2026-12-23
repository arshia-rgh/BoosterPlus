import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { movesMoney } from "../../tests/another-person";
import { post } from "../identity/api";
import Finance from "./finance";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({
  useResource: (path: string) => ({
    data: path.includes("/finance/reconciliation?")
      ? {
          direction: "incoming",
          payment_id: "123",
          found: false,
          state: "",
          issue: "",
          order_id: "",
          case_id: "",
          transfer_id: "",
          submission_id: "",
          checked_at: null,
          observed_at: null,
          reading: false,
          job: null,
        }
      : null,
    error: null,
    loading: false,
    reload: vi.fn(),
  }),
}));
vi.mock("./case-queue", () => ({ default: () => null }));
vi.mock("../resale/payout-queue", () => ({ default: () => null }));
vi.mock("./policy-editor", () => ({ default: () => null }));
afterEach(() => vi.clearAllMocks());
it("keeps reconciliation failures visible in the active view and locks repeated requests", async () => {
  let reject: (error: Error) => void = () => {};
  vi.mocked(post).mockImplementation(
    () =>
      new Promise((_resolve, failure) => {
        reject = failure;
      }),
  );
  render(
    <RouterProvider
      router={createMemoryRouter(
        [{ path: "/admin/finance/:view?", element: <Finance /> }],
        { initialEntries: ["/admin/finance/reconcile"] },
      )}
    />,
  );
  fireEvent.change(screen.getByLabelText("Provider payment ID"), {
    target: { value: "123" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Inspect provider reference" }),
  );
  fireEvent.change(screen.getByLabelText("Reason for reconciliation"), {
    target: { value: "Reviewed the provider exception." },
  });
  const submit = screen.getByRole("button", { name: "Reconcile payment" });
  fireEvent.click(submit);
  fireEvent.click(submit);
  expect(post).toHaveBeenCalledOnce();
  reject(new Error("Unavailable"));
  await waitFor(() => {
    expect(screen.getByRole("alert")).toBeVisible();
  });
  expect(submit).toBeEnabled();
  expect(
    screen.queryByRole("heading", { name: "Payment queue" }),
  ).not.toBeInTheDocument();
});

it.each([
  ["payouts", true],
  ["payments", false],
  ["reconcile", false],
  ["cases", false],
  ["wallet-activity", false],
])("marks Finance %s as moving money: %s (#862)", (view, money) => {
  render(
    <RouterProvider
      router={createMemoryRouter(
        [{ path: "/admin/finance/:view?", element: <Finance /> }],
        { initialEntries: [`/admin/finance/${view}`] },
      )}
    />,
  );
  expect(movesMoney()).toBe(money);
});

it("keeps wallet settings out of non-owner Finance even when requested directly", () => {
  render(
    <RouterProvider
      router={createMemoryRouter(
        [{ path: "/admin/finance/:view?", element: <Finance /> }],
        { initialEntries: ["/admin/finance/wallet-settings"] },
      )}
    />,
  );
  expect(
    screen.queryByRole("link", { name: "Wallet settings" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "Wallet settings" }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Withdrawals" })).toBeVisible();
});

it("links each Finance view to its own sub-route and marks the current one (03 §3.1)", () => {
  render(
    <RouterProvider
      router={createMemoryRouter(
        [{ path: "/admin/finance/:view?", element: <Finance /> }],
        { initialEntries: ["/admin/finance/reconcile?payoutAfter=kept"] },
      )}
    />,
  );
  const views = screen.getByRole("navigation", { name: "Finance views" });
  const current = views.querySelector('[aria-current="page"]');
  expect(current).toHaveTextContent("Reconciliation");
  expect(screen.getByRole("link", { name: "Withdrawals" })).toHaveAttribute(
    "href",
    "/admin/finance/withdrawals?payoutAfter=kept",
  );
  expect(screen.getByRole("link", { name: "Refunds" })).toHaveAttribute(
    "href",
    "/admin/finance/cases?payoutAfter=kept",
  );
});

it("still reads the older ?view= form until the route redirects it", () => {
  render(
    <RouterProvider
      router={createMemoryRouter(
        [{ path: "/admin/finance/:view?", element: <Finance /> }],
        { initialEntries: ["/admin/finance?view=reconcile"] },
      )}
    />,
  );
  expect(
    screen
      .getByRole("navigation", { name: "Finance views" })
      .querySelector('[aria-current="page"]'),
  ).toHaveTextContent("Reconciliation");
});

it("paints only the selected view's row skeleton until the payment queue answers (round 11, J4)", () => {
  render(
    <RouterProvider
      router={createMemoryRouter(
        [{ path: "/admin/finance/:view?", element: <Finance /> }],
        { initialEntries: ["/admin/finance"] },
      )}
    />,
  );
  expect(screen.getByText("Loading payment queue…")).toBeInTheDocument();
  // Nothing below the queue is painted yet, so nothing collapses later.
  expect(
    screen.queryByRole("heading", {
      name: "Provider records requiring attention",
    }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByText("Wallet top-ups requiring attention"),
  ).not.toBeInTheDocument();
});
