import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { post } from "../identity/api";
import { SupplierRecipient } from "./supplier-recipient";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
const originalShow = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "showModal",
);
const originalClose = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "close",
);
const recipient = {
  order_id: "order-one",
  fields: [
    { id: "uid", label: "Player ID", secret: false, value: "synthetic-player" },
    {
      id: "password",
      label: "Game password",
      secret: true,
      value: "synthetic-secret",
    },
  ],
};
beforeEach(() => {
  vi.mocked(post).mockResolvedValue(recipient);
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  for (const [name, descriptor] of [
    ["showModal", originalShow],
    ["close", originalClose],
  ] as const) {
    if (descriptor)
      Object.defineProperty(HTMLDialogElement.prototype, name, descriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
  }
});
function mount() {
  return render(
    <MemoryRouter>
      <SupplierRecipient orderID="order-one" disabled={false} />
    </MemoryRouter>,
  );
}
it("masks secrets, reveals deliberately and removes all private data on window change", async () => {
  const { container } = mount();
  fireEvent.click(
    screen.getByRole("button", { name: "View delivery details" }),
  );
  await screen.findByRole("dialog", { name: "Private delivery details" });
  expect(screen.getByText("synthetic-player")).toBeVisible();
  expect(container.textContent).not.toContain("synthetic-secret");
  fireEvent.click(screen.getByRole("button", { name: "Show Game password" }));
  expect(screen.getByText("synthetic-secret")).toBeVisible();
  await act(async () => {
    window.dispatchEvent(new Event("blur"));
    await Promise.resolve();
  });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(container.textContent).not.toMatch(
    /synthetic-player|synthetic-secret/,
  );
});
it("rejects a cross-order reply without rendering its values", async () => {
  vi.mocked(post).mockResolvedValue({
    ...recipient,
    order_id: "different-order",
  });
  mount();
  fireEvent.click(
    screen.getByRole("button", { name: "View delivery details" }),
  );
  await screen.findByText(
    "Delivery details could not be verified for this order.",
  );
  expect(screen.queryByText("synthetic-player")).not.toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
it("discards a late authorized response after losing page focus", async () => {
  let finish: (value: typeof recipient) => void = () => {};
  vi.mocked(post).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  mount();
  fireEvent.click(
    screen.getByRole("button", { name: "View delivery details" }),
  );
  await act(async () => {
    window.dispatchEvent(new Event("blur"));
    await Promise.resolve();
  });
  await act(async () => {
    finish(recipient);
    await Promise.resolve();
  });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByText("synthetic-player")).not.toBeInTheDocument();
});
it("clears details on close and returns focus to their trigger", async () => {
  mount();
  fireEvent.click(
    screen.getByRole("button", { name: "View delivery details" }),
  );
  await screen.findByRole("dialog");
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "View delivery details" }),
  ).toHaveFocus();
});
it("clears private details after one minute", async () => {
  mount();
  vi.useFakeTimers();
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "View delivery details" }),
    );
    await Promise.resolve();
  });
  expect(screen.getByRole("dialog")).toBeVisible();
  await act(async () => {
    vi.advanceTimersByTime(60000);
    await Promise.resolve();
  });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByText("synthetic-player")).not.toBeInTheDocument();
});
it("clears recipient values when moving to another order", async () => {
  const view = mount();
  fireEvent.click(
    screen.getByRole("button", { name: "View delivery details" }),
  );
  await screen.findByRole("dialog");
  view.rerender(
    <MemoryRouter>
      <SupplierRecipient orderID="order-two" disabled={false} />
    </MemoryRouter>,
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByText("synthetic-player")).not.toBeInTheDocument();
});
