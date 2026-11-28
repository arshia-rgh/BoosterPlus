import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get } from "../identity/api";
import { EarningsList } from "../earnings/page";
import { BoosterQueue } from "./booster-workspace";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
// jsdom has no modal dialog; ListFilters opens its Filters dialog with it.
const originalShow = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "showModal",
);
const originalClose = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "close",
);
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
});
afterEach(() => {
  for (const [name, descriptor] of [
    ["showModal", originalShow],
    ["close", originalClose],
  ] as const) {
    if (descriptor)
      Object.defineProperty(HTMLDialogElement.prototype, name, descriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
  }
});
function History() {
  const navigate = useNavigate();
  return <button onClick={() => void navigate(-1)}>Previous filters</button>;
}
it("restores visible filters along with applied results through browser history", async () => {
  vi.mocked(get).mockResolvedValue({ items: [], next: "" });
  render(
    <MemoryRouter
      initialEntries={["/booster/orders?search=Mobile&state=in_progress"]}
    >
      <History />
      <BoosterQueue />
    </MemoryRouter>,
  );
  const search = () => screen.getByLabelText("Search game or full order ID");
  expect(search()).toHaveValue("Mobile");
  expect(
    screen.getByRole("button", {
      name: "Remove assignment status filter: In progress",
    }),
  ).toBeVisible();
  fireEvent.change(search(), { target: { value: "World" } });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  await waitFor(() => {
    expect(vi.mocked(get).mock.lastCall?.[0]).toContain(
      "search=World&state=in_progress",
    );
  });
  fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
  fireEvent.change(screen.getByLabelText("Assignment status"), {
    target: { value: "queued" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
  await waitFor(() => {
    expect(vi.mocked(get).mock.lastCall?.[0]).toContain(
      "search=World&state=queued",
    );
  });
  // Each applied change is one history entry: back to the search, then
  // back to the original filters.
  fireEvent.click(screen.getByRole("button", { name: "Previous filters" }));
  await waitFor(() => {
    expect(vi.mocked(get).mock.lastCall?.[0]).toContain(
      "search=World&state=in_progress",
    );
  });
  fireEvent.click(screen.getByRole("button", { name: "Previous filters" }));
  await waitFor(() => {
    expect(search()).toHaveValue("Mobile");
  });
  expect(
    screen.getByRole("button", {
      name: "Remove assignment status filter: In progress",
    }),
  ).toBeVisible();
  expect(vi.mocked(get).mock.lastCall?.[0]).toContain(
    "search=Mobile&state=in_progress",
  );
});

it.each(["assignments", "earnings"])(
  "retains the %s query and recovers keyboard focus after a repeated failure",
  async (view) => {
    vi.mocked(get)
      .mockRejectedValueOnce(new Error("503"))
      .mockRejectedValueOnce(new Error("503"))
      .mockResolvedValue({ items: [], earnings: [], next: "" });
    render(
      <MemoryRouter initialEntries={["/?search=Mobile&state=in_progress"]}>
        {view === "assignments" ? <BoosterQueue /> : <EarningsList />}
      </MemoryRouter>,
    );
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(retry).not.toHaveFocus();
    retry.focus();
    fireEvent.click(retry);
    await waitFor(() => {
      expect(get).toHaveBeenCalledTimes(2);
      expect(retry).toBeEnabled();
      expect(retry).toHaveFocus();
    });
    fireEvent.click(retry);
    const empty = await screen.findByText(
      view === "assignments" ? /No assignments match/ : /No pay agreements/,
    );
    await waitFor(() => {
      expect(empty).toHaveFocus();
    });
    expect(vi.mocked(get).mock.calls.map(([path]) => path)).toEqual(
      Array(3).fill(
        view === "assignments"
          ? "/booster/fulfillment?after=&search=Mobile&state=in_progress"
          : "/booster/earnings?after=",
      ),
    );
  },
);
