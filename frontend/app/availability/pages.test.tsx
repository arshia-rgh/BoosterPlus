import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { post, APIError } from "../identity/api";
import { useResource } from "../orders/resource";
import { Subscribe, Subscriptions } from "./pages";
import Unsubscribe from "./unsubscribe";
import { parseLink } from "./model";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
  // The catalog read behind rank art: rows render once it answers (or fails).
  get: vi.fn(() => Promise.reject(new Error("offline"))),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/");
});
it("requires explicit consent and sends only the selected variant", async () => {
  vi.mocked(post).mockResolvedValue({});
  render(
    <MemoryRouter>
      <Subscribe slug="game" pack="pack" variant="basic" />
    </MemoryRouter>,
  );
  const button = screen.getByRole("button", {
    name: "Enable availability emails",
  });
  expect(button).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(button);
  await screen.findByText("Availability alerts enabled.");
  expect(post).toHaveBeenCalledWith(
    "/availability",
    {
      slug: "game",
      package: "pack",
      variant: "basic",
      accept: true,
      consent_version: "availability-v1",
    },
    expect.anything(),
  );
});
it("fences unsubscribe with the observed version and retains current state on conflict", async () => {
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: {
      subscriptions: [
        {
          id: "subscription",
          version: 4,
          state: "active",
          slug: "game",
          package: "pack",
          variant: "basic",
          label: "Synthetic package",
          available: false,
          updated_at: "2026-09-10T00:00:00Z",
        },
      ],
      next: "",
    },
    loading: false,
    error: null,
    reload,
  });
  vi.mocked(post).mockRejectedValue(new APIError("Consent changed. Refresh."));
  render(
    <MemoryRouter>
      <Subscriptions />
    </MemoryRouter>,
  );
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Stop emails for Synthetic package",
    }),
  );
  await screen.findByRole("alert");
  expect(post).toHaveBeenCalledWith(
    "/availability/subscription",
    {
      version: 4,
      active: false,
      accept: false,
      consent_version: "availability-v1",
    },
    expect.anything(),
  );
  expect(reload).not.toHaveBeenCalled();
  expect(screen.getByText("Emails on")).toBeVisible();
});
function alerts(overrides: Record<string, unknown>[]) {
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: {
      subscriptions: overrides.map((item, index) => ({
        id: `subscription-${String(index)}`,
        version: 2,
        state: "active",
        slug: "game",
        package: "pack",
        variant: "basic",
        label: "Game / Synthetic package / Basic",
        available: false,
        updated_at: "2026-09-10T00:00:00Z",
        ...item,
      })),
      next: "",
    },
    loading: false,
    error: null,
    reload,
  });
  render(
    <MemoryRouter>
      <Subscriptions />
    </MemoryRouter>,
  );
  return reload;
}
// #865: turning emails back on moves focus to Stop, where a held Enter would
// stop them again.
it("ignores a held Enter on Stop emails", async () => {
  alerts([{}]);
  const stop = await screen.findByRole("button", {
    name: "Stop emails for Synthetic package · Basic",
  });
  expect(fireEvent.keyDown(stop, { key: "Enter", repeat: true })).toBe(false);
  expect(fireEvent.keyDown(stop, { key: "Enter" })).toBe(true);
});
it("reactivates only after the consent box is ticked, naming the box when it isn't (§6.9)", async () => {
  vi.mocked(post).mockResolvedValue({});
  const reload = alerts([{ state: "unsubscribed" }]);
  expect(await screen.findByText("Emails stopped")).toBeVisible();
  expect(screen.getByText("Full")).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", {
      name: "Reactivate emails for Synthetic package · Basic",
    }),
  );
  const box = screen.getByRole("checkbox");
  await waitFor(() => expect(box).toHaveFocus());
  // The confirm stays pressable; the missing tick is named on the box.
  const confirm = screen.getByRole("button", { name: "Turn emails back on" });
  expect(confirm).toBeEnabled();
  fireEvent.click(confirm);
  expect(await screen.findByText("Tick this box to continue.")).toBeVisible();
  expect(box).toHaveAttribute("aria-invalid", "true");
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(box);
  fireEvent.click(confirm);
  await waitFor(() => {
    expect(reload).toHaveBeenCalledOnce();
  });
  expect(post).toHaveBeenCalledWith(
    "/availability/subscription-0",
    {
      version: 2,
      active: true,
      accept: true,
      consent_version: "availability-v1",
    },
    expect.anything(),
  );
  expect(screen.queryByRole("checkbox")).toBeNull();
});
it("points to an open package and marks it available now", async () => {
  alerts([{ available: true }, { state: "suppressed" }]);
  expect(
    screen.getByText(
      "Places are available now. Check the offer before you order.",
    ),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "View package" })).toHaveAttribute(
    "href",
    "/games/game/packages/pack?variant=basic",
  );
  expect(await screen.findByText("Available now")).toHaveAttribute(
    "data-tone",
    "done",
  );
  expect(screen.getByText("Emails paused")).toBeVisible();
});
it("offers games when there are no alerts", () => {
  alerts([]);
  expect(screen.getByRole("heading", { name: "No alerts yet." })).toBeVisible();
  expect(screen.getByRole("link", { name: "Explore games" })).toHaveAttribute(
    "href",
    "/games",
  );
  expect(screen.queryByText("View package")).toBeNull();
});
it("rejects malformed unsubscribe capabilities and never accepts query-string tokens", () => {
  expect(parseLink("?id=x&token=y")).toBeNull();
  expect(parseLink("#bad/1/" + "a".repeat(64))).toBeNull();
  expect(
    parseLink(
      "#550e8400-e29b-41d4-a716-446655440000/1/" + "a".repeat(64) + "/extra",
    ),
  ).toBeNull();
  expect(
    parseLink("#550e8400-e29b-41d4-a716-446655440000/0/" + "a".repeat(64)),
  ).toBeNull();
});
it("inspects without unsubscribing and requires a deliberate confirmation", async () => {
  const id = "550e8400-e29b-41d4-a716-446655440000",
    token = "a".repeat(64);
  window.history.replaceState(
    null,
    "",
    `/availability/unsubscribe#${id}/2/${token}`,
  );
  vi.mocked(post).mockResolvedValue({ current: true });
  render(
    <MemoryRouter>
      <Unsubscribe />
    </MemoryRouter>,
  );
  const button = await screen.findByRole("button", {
    name: "Stop these availability emails",
  });
  expect(post).toHaveBeenCalledTimes(1);
  expect(post).toHaveBeenCalledWith(
    "/availability-link/inspect",
    { id, version: 2, token },
    expect.anything(),
  );
  fireEvent.click(button);
  await waitFor(() => {
    expect(screen.getByRole("status")).toHaveTextContent(
      "unsubscribed from these availability emails",
    );
  });
  expect(post).toHaveBeenLastCalledWith(
    "/availability-link/confirm",
    { id, version: 2, token },
    expect.anything(),
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "unsubscribed from these availability emails",
  );
});
it("offers the notification settings when the page is opened without a link", async () => {
  window.history.replaceState(null, "", "/availability/unsubscribe");
  render(
    <MemoryRouter>
      <Unsubscribe />
    </MemoryRouter>,
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "This link has expired or has already been used.",
  );
  expect(
    screen.getByRole("link", { name: "Notification settings" }),
  ).toHaveAttribute("href", "/account/preferences");
  expect(screen.queryByRole("button")).toBeNull();
});
it("says an account alert's link is about accounts, without a package name", async () => {
  window.history.replaceState(
    null,
    "",
    `/availability/unsubscribe#550e8400-e29b-41d4-a716-446655440000/2/${"a".repeat(64)}`,
  );
  vi.mocked(post).mockResolvedValue({ current: true, accounts: true });
  render(
    <MemoryRouter>
      <Unsubscribe />
    </MemoryRouter>,
  );
  expect(
    await screen.findByText(/stop getting availability emails about accounts/),
  ).toBeVisible();
});
it("retries a failed unsubscribe inspection without exposing or replacing the fragment capability", async () => {
  const id = "00000000-0000-4000-8000-000000000001",
    token = "a".repeat(64);
  window.history.replaceState(
    null,
    "",
    `/availability/unsubscribe#${id}/2/${token}`,
  );
  vi.mocked(post)
    .mockRejectedValueOnce(new APIError("Connection interrupted"))
    .mockResolvedValueOnce({ current: true });
  render(
    <MemoryRouter>
      <Unsubscribe />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
  await screen.findByRole("button", { name: "Stop these availability emails" });
  expect(post).toHaveBeenLastCalledWith(
    "/availability-link/inspect",
    { id, version: 2, token },
    expect.anything(),
  );
  expect(window.location.search).toBe("");
});
it("returns focus to Reactivate when the consent step is cancelled", async () => {
  alerts([{ state: "unsubscribed" }]);
  const reactivate = await screen.findByRole("button", {
    name: "Reactivate emails for Synthetic package · Basic",
  });
  fireEvent.click(reactivate);
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() =>
    expect(
      screen.getByRole("button", {
        name: "Reactivate emails for Synthetic package · Basic",
      }),
    ).toHaveFocus(),
  );
  expect(screen.queryByRole("checkbox")).toBeNull();
});
it("points View package only at a package alert, never an account alert", async () => {
  alerts([
    {
      available: true,
      label: "Account / Mythic",
      account: {
        listing_id: "listing",
        region: "eu",
        rank: "mythic",
        currency: "USD",
        max_amount_minor: 5000,
      },
    },
  ]);
  expect(await screen.findByText("Available now")).toBeVisible();
  expect(screen.queryByRole("link", { name: "View package" })).toBeNull();
});
it("keeps keyboard focus on the alert's row after a change re-keys it (WCAG 2.4.3)", async () => {
  vi.mocked(post).mockResolvedValue({});
  const subscription = {
    id: "subscription-0",
    version: 2,
    state: "active",
    slug: "game",
    package: "pack",
    variant: "basic",
    label: "Game / Synthetic package / Basic",
    available: false,
    updated_at: "2026-09-10T00:00:00Z",
  };
  const answer = (item: typeof subscription) => ({
    data: { subscriptions: [item], next: "" },
    loading: false,
    error: null,
    reload,
  });
  const reload = vi.fn(() => {
    vi.mocked(useResource).mockReturnValue(
      answer({ ...subscription, version: 3, state: "unsubscribed" }),
    );
  });
  vi.mocked(useResource).mockReturnValue(answer(subscription));
  const view = render(
    <MemoryRouter>
      <Subscriptions />
    </MemoryRouter>,
  );
  const stop = await screen.findByRole("button", {
    name: "Stop emails for Synthetic package · Basic",
  });
  stop.focus();
  fireEvent.click(stop);
  await waitFor(() => {
    expect(reload).toHaveBeenCalledOnce();
  });
  view.rerender(
    <MemoryRouter>
      <Subscriptions />
    </MemoryRouter>,
  );
  await waitFor(() =>
    expect(
      screen.getByRole("button", {
        name: "Reactivate emails for Synthetic package · Basic",
      }),
    ).toHaveFocus(),
  );
});
it("names an alert once when the catalog can't answer and the variant repeats its pack", async () => {
  alerts([{ label: "Game / Epic II to Mythic / Epic II to Mythic" }]);
  expect(
    await screen.findByRole("link", { name: "Epic II to Mythic" }),
  ).toBeVisible();
});
