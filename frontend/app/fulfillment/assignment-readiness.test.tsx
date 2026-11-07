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
