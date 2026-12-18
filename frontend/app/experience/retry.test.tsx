import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import Favorites from "../orders/favorites";
import Notifications from "../support/notifications";
import { Subscriptions } from "../availability/pages";
import { APIError, get } from "../identity/api";
vi.mock("../identity/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
afterEach(() => vi.clearAllMocks());
afterEach(() => vi.mocked(get).mockReset());
// R-013: activity has no standing Refresh; its failed read offers "Try again".
for (const [Component, label, response, retry] of [
  [Notifications, "activity", { notifications: [], next: "" }, "Try again"],
] as const) {
  it(`offers a real retry for failed ${label} instead of endless loading`, async () => {
    vi.mocked(get)
      .mockRejectedValueOnce(new APIError("Temporarily unavailable"))
      .mockResolvedValueOnce(response);
    render(
      <MemoryRouter>
        <Component />
      </MemoryRouter>,
    );
    // Card #568: one region error (design system 2.1) carries the sentence.
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn’t load your activity.",
    );
    expect(screen.queryByRole("button", { name: /refresh/i })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: retry }));
    await screen.findByText(/No .*yet/);
    expect(get).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
}
it("offers one real retry for failed alerts and no standing refresh (R-013, R-017)", async () => {
  vi.mocked(get)
    .mockRejectedValueOnce(new APIError("Temporarily unavailable"))
    .mockResolvedValueOnce({ subscriptions: [], next: "" });
  render(
    <MemoryRouter>
      <Subscriptions />
    </MemoryRouter>,
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "We couldn’t load your alerts.",
  );
  expect(screen.queryByRole("button", { name: /refresh/i })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByText(/No .*yet/);
  expect(get).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
it("offers one real retry for failed saved items instead of endless loading (§6.6)", async () => {
  vi.mocked(get)
    .mockRejectedValueOnce(
      Object.assign(new APIError("This item is unavailable."), { status: 404 }),
    )
    .mockResolvedValueOnce({ favorites: [], next: "" });
  render(
    <MemoryRouter>
      <Favorites />
    </MemoryRouter>,
  );
  // One region error in plain words, never the generic not-found mapping,
  // and one "Try again" instead of a second refresh.
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "We couldn’t load your saved items.",
  );
  expect(screen.queryByText("This item is unavailable.")).toBeNull();
  // A failed first load is announced in place; focus is not moved.
  expect(document.activeElement).toBe(document.body);
  expect(screen.getAllByRole("button")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByText(/No .*yet/);
  expect(get).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
