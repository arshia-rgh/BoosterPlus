import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router";
import { expect, it, vi } from "vitest";
import { get } from "../identity/api";
import { EarningsList } from "../earnings/page";
import { BoosterQueue } from "./booster-workspace";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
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
  const status = () => screen.getByLabelText("Assignment status");
  expect(search()).toHaveValue("Mobile");
  expect(status()).toHaveValue("in_progress");
  fireEvent.change(search(), { target: { value: "World" } });
  fireEvent.submit(screen.getByRole("search"));
  await waitFor(() => {
    expect(vi.mocked(get).mock.lastCall?.[0]).toContain(
      "search=World&state=in_progress",
    );
  });
  // The status applies on change, keeping the search.
  fireEvent.change(status(), { target: { value: "queued" } });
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
  expect(status()).toHaveValue("in_progress");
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
    // Focus lands on the result: the empty state as a whole, or its title.
    await waitFor(() => {
      expect(empty.closest("[data-list-result]")).toHaveFocus();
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
