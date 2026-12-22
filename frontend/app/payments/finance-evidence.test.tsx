import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { PaymentsView } from "./finance-payments";

beforeEach(() => {
  // jsdom has no modal dialogs; open it the way a browser would.
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
});

type Queue = Parameters<typeof PaymentsView>[0]["queue"];

// #570 replaced the inline evidence list with one "Inspect evidence" dialog.
it("separates exact crypto observations from order price and preserves stale-check context", () => {
  const reconcile = vi.fn();
  const attempt = {
    id: "a1000000-0000-4000-8000-000000000001",
    order_id: "05000000-0000-4000-8000-000000000001",
    state: "partially_paid",
    issue: "provider_unavailable",
    currency: "USD",
    amount_minor: "1234",
    route: { selection: "provider", label: "" },
    created_at: "2026-09-27T11:00:00Z",
    expires_at: "2026-09-27T13:00:00Z",
    more_evidence: true,
    evidence: [
      {
        payment_id: "123",
        state: "partially_paid",
        issue: "provider_unavailable",
        expected_amount: "12.34000001",
        received_amount: "0.1234567890123456789",
        currency: "usdttrc20",
        network: "trx",
        checked_at: "2026-09-27T12:00:30Z",
        observed_at: "2026-09-27T12:00:00Z",
        reading: false,
      },
    ],
  };
  const queue = {
    data: { enabled: true, next: "", attempts: [attempt], records: [] },
    error: null,
    loading: false,
    reload: vi.fn(),
  } as unknown as Queue;
  render(
    <MemoryRouter>
      <PaymentsView
        queue={queue}
        filter=""
        setFilter={vi.fn()}
        after=""
        setAfter={vi.fn()}
        reconcile={reconcile}
        financeSearch=""
      />
    </MemoryRouter>,
  );
  fireEvent.click(
    screen.getByRole("button", { name: /^Inspect evidence Attempt / }),
  );
  expect(
    screen.getByRole("heading", { name: "Provider payment 123" }),
  ).toBeInTheDocument();
  expect(
    screen.getByText("USDTTRC20 0.1234567890123456789"),
  ).toBeInTheDocument();
  expect(screen.getByText(/latest provider check failed/)).toBeInTheDocument();
  expect(
    screen.getByText(/Additional records are not included/),
  ).toBeInTheDocument();
  expect(
    document.querySelector('time[datetime="2026-09-27T12:00:00Z"]'),
  ).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Use payment 123 for reconciliation" }),
  );
  expect(reconcile).toHaveBeenCalledWith("123");
});

it("re-reads the payment queue from its card (#570 engineer round 5)", () => {
  const reload = vi.fn();
  const queue = {
    data: { enabled: true, next: "", attempts: [], records: [] },
    error: null,
    loading: false,
    reload,
  } as unknown as Queue;
  render(
    <MemoryRouter>
      <PaymentsView
        queue={queue}
        filter=""
        setFilter={vi.fn()}
        after=""
        setAfter={vi.fn()}
        reconcile={vi.fn()}
        financeSearch=""
      />
    </MemoryRouter>,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Refresh payment queue" }),
  );
  expect(reload).toHaveBeenCalledOnce();
});
