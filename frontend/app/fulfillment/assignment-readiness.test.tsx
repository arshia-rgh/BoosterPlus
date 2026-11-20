import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import { Assignment } from "./actions";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
afterEach(() => vi.resetAllMocks());
it("keeps invalid assignment drafts and accepts 4,000 pay-term and 2,000 customer-message code points", async () => {
  vi.mocked(useResource).mockReturnValue({
    data: { staff: [{ id: "booster", alias: "Mina", role: "booster" }] },
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter>
      <Assignment id="order" orderVersion={1} work={null} reload={vi.fn()} />
    </MemoryRouter>,
  );
  const terms = screen.getByLabelText("Work and pay terms");
  const reason = screen.getByLabelText("Message to the customer");
  const confirm = screen.getByRole("checkbox", { name: /checked the booster/ });
  const save = screen.getByRole("button", { name: "Assign booster" });
  fireEvent.change(screen.getByLabelText("Booster"), {
    target: { value: "booster" },
  });
  fireEvent.change(screen.getByLabelText("Booster's pay (USD)"), {
    target: { value: "10.00" },
  });
  fireEvent.change(terms, { target: { value: "🎮".repeat(9) + "\u0085" } });
  fireEvent.change(reason, { target: { value: "message\0" } });
  fireEvent.click(confirm);
  fireEvent.click(save);
  expect(terms).toHaveAccessibleDescription(/Write at least 10 characters/);
  expect(reason).toHaveAttribute("aria-invalid", "true");

  const payTerms = "🎮".repeat(4000);
  const customerMessage = "🎮".repeat(2000);
  fireEvent.change(terms, { target: { value: payTerms + " " } });
  fireEvent.change(reason, { target: { value: customerMessage + " " } });
  fireEvent.click(confirm);
  fireEvent.click(save);
  expect(terms).toHaveAccessibleDescription(/Use 4,000 characters or fewer/);
  expect(reason).toHaveAccessibleDescription(/Use 2,000 characters or fewer/);
  expect(terms).toHaveValue(payTerms + " ");
  expect(reason).toHaveValue(customerMessage + " ");
  expect(terms).not.toHaveAttribute("maxlength");
  expect(reason).not.toHaveAttribute("maxlength");
  expect(post).not.toHaveBeenCalled();

  fireEvent.change(terms, { target: { value: payTerms } });
  fireEvent.change(reason, { target: { value: customerMessage } });
  fireEvent.click(confirm);
  fireEvent.click(save);
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/admin/fulfillment/order/assign",
      expect.objectContaining({
        pay_terms: payTerms,
        reason: customerMessage,
        pay_net_minor: "1000",
      }),
      expect.anything(),
    );
  });
});

it("explains the enrollment prerequisite and names every wrong field on save", async () => {
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: { staff: [] },
    loading: false,
    error: null,
    reload,
  });
  const view = render(
    <MemoryRouter>
      <Assignment
        id="synthetic"
        orderVersion={1}
        work={null}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "No booster can take orders yet.",
  );
  // A form that cannot be sent is not shown at all.
  expect(
    screen.queryByRole("button", { name: "Assign booster" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByLabelText("Booster's pay (USD)"),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Check again" }));
  expect(reload).toHaveBeenCalledOnce();
  vi.mocked(useResource).mockReturnValue({
    data: {
      staff: [
        { id: "synthetic-booster", alias: "Ready booster", role: "booster" },
      ],
    },
    loading: false,
    error: null,
    reload,
  });
  view.rerender(
    <MemoryRouter>
      <Assignment
        id="synthetic"
        orderVersion={1}
        work={null}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.getByRole("option", { name: /Ready booster/ })).toBeVisible();
  // Saving an incomplete form names every wrong field and sends nothing.
  fireEvent.click(screen.getByRole("button", { name: "Assign booster" }));
  for (const message of [
    "Choose a booster.",
    "Enter an amount above USD 0.00.",
    "Write at least 10 characters.",
    "Write a short message for the customer.",
    "Tick this to confirm the booster and pay.",
  ])
    expect(await screen.findByText(message)).toBeVisible();
  await waitFor(() => {
    expect(screen.getByLabelText("Booster")).toHaveFocus();
  });
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Booster's pay (USD)"), {
    target: { value: "10.00" },
  });
  fireEvent.change(screen.getByLabelText("Work and pay terms"), {
    target: { value: "USD 10 net for completing this assignment." },
  });
  fireEvent.click(
    screen.getByRole("checkbox", { name: /checked the booster/ }),
  );
  expect(screen.getByRole("button", { name: "Assign booster" })).toBeEnabled();
});
