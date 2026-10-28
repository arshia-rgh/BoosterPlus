import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AutomationTemplate } from "./automation-template";
import { useResource } from "../orders/resource";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
const originalShow = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "showModal",
);
const originalClose = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "close",
);
const close = vi.fn(),
  select = vi.fn(),
  reload = vi.fn();
beforeEach(() => {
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
  vi.mocked(useResource).mockReturnValue({
    data: {
      items: [
        {
          id: "good",
          game_id: "mlbb",
          state: "published",
          title: "86 Diamonds · Global",
        },
        {
          id: "draft",
          game_id: "mlbb",
          state: "draft",
          title: "Unpublished draft",
        },
        {
          id: "other",
          game_id: "other",
          state: "published",
          title: "Another game",
        },
      ],
      next: "next-page",
    },
    loading: false,
    error: null,
    reload,
  });
});
afterEach(() => {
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
    <AutomationTemplate
      gameID="mlbb"
      label="Diamonds"
      select={select}
      close={close}
    />,
  );
}
it("limits selection to published products from the same game and starts at search", () => {
  mount();
  expect(
    screen.getByRole("dialog", { name: "Choose a template for diamonds" }),
  ).toBeVisible();
  expect(screen.getByLabelText("Find a published product")).toHaveFocus();
  expect(screen.queryByText("Unpublished draft")).not.toBeInTheDocument();
  expect(screen.queryByText("Another game")).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", {
      name: "Use 86 Diamonds · Global as template",
    }),
  );
  expect(select).toHaveBeenCalledWith("good", "86 Diamonds · Global");
});
it("encodes search and keeps game/publication filters when paging", () => {
  mount();
  fireEvent.change(screen.getByLabelText("Find a published product"), {
    target: { value: "Weekly pass" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Search templates" }));
  let path = vi.mocked(useResource).mock.lastCall?.[0] ?? "";
  let query = new URLSearchParams(path.split("?")[1]);
  expect(query.get("q")).toBe("Weekly pass");
  expect(query.get("game")).toBe("mlbb");
  expect(query.get("state")).toBe("published");
  fireEvent.click(screen.getByRole("button", { name: "More templates" }));
  path = vi.mocked(useResource).mock.lastCall?.[0] ?? "";
  query = new URLSearchParams(path.split("?")[1]);
  expect(query.get("after")).toBe("next-page");
  expect(query.get("q")).toBe("Weekly pass");
});
it("offers a useful retry when the template list cannot load", () => {
  vi.mocked(useResource).mockReturnValue({
    data: null,
    error: new Error("Could not load templates"),
    loading: false,
    reload,
  });
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Retry templates" }));
  expect(reload).toHaveBeenCalledOnce();
  expect(select).not.toHaveBeenCalled();
});
