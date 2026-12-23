import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import ErrorPage from "./error-page";
import { retryTime } from "./retry-time";
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});
function show(
  status: number,
  data: unknown = "private database detail",
  path = "/missing",
  admin = false,
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ErrorPage
        admin={admin}
        error={{ status, statusText: "private trace", internal: false, data }}
      />
    </MemoryRouter>,
  );
}
it.each([401, 403, 404, 429, 503, 500])(
  "keeps HTTP %s recovery bounded and hides raw private error detail",
  (status) => {
    show(status);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(
      screen.queryByText(/private database|private trace/),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" }) !== null).toBe(
      ![401, 403, 404].includes(status),
    );
    // One next action: exactly one primary control (02 §6.2).
    expect(
      document.querySelectorAll('.btn[data-variant="primary"]'),
    ).toHaveLength(1);
  },
);
it("fetches the picture of a missing page first, the same file it shows", () => {
  const { container } = show(404);
  const source = container.querySelector("picture source");
  const link = document.head.querySelector('link[rel="preload"][as="image"]');
  expect(link).toHaveAttribute("fetchpriority", "high");
  expect(link).toHaveAttribute("imagesrcset", source?.getAttribute("srcset"));
  expect(link).toHaveAttribute("imagesizes", source?.getAttribute("sizes"));
});
it.each([401, 403])(
  "sends HTTP %s back to the customer account to check access",
  (status) => {
    show(status);
    expect(screen.getByRole("link", { name: /My account/ })).toHaveAttribute(
      "href",
      "/account",
    );
  },
);
it("offers home and all games for a missing storefront page (04 §11)", () => {
  show(404);
  expect(
    screen.getByRole("heading", { level: 1, name: "We can’t find that page" }),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "Go to homepage" })).toHaveAttribute(
    "href",
    "/",
  );
  expect(screen.getByRole("link", { name: "All games" })).toHaveAttribute(
    "href",
    "/games",
  );
  // Decorative art behind the words (canvas NotFound).
  expect(document.querySelector(".not-found img")).toHaveAttribute("alt", "");
});
it.each([
  [401, false],
  [403, false],
  [429, true],
  [500, true],
  [503, true],
])("shows HTTP %s in the same section, with art: %s", (status, art) => {
  show(status);
  expect(document.querySelector("main.not-found")).not.toBeNull();
  expect(document.querySelector(".not-found img") !== null).toBe(art);
  expect(screen.getByText(`Error ${String(status)}`)).toBeVisible();
});
it("names the unavailable part of PLAYORA for HTTP 503 with Try again", () => {
  show(503);
  expect(document.title).toBe("Temporarily unavailable — PLAYORA");
  expect(
    screen.getByRole("heading", {
      level: 1,
      name: "This part of PLAYORA is unavailable for a moment",
    }),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
  expect(screen.getByRole("link", { name: "Contact PLAYORA" })).toHaveAttribute(
    "href",
    "/contact",
  );
});
it.each([
  ["/admin/missing", true, "/admin"],
  ["/booster/missing", false, "/booster"],
] as const)(
  "preserves the %s workspace in fallback actions",
  (path, admin, destination) => {
    const view = show(403, null, path, admin);
    expect(screen.getByRole("link")).toHaveAttribute("href", destination);
    view.unmount();
    show(404, null, path, admin);
    expect(screen.getByRole("link")).toHaveAttribute("href", destination);
    expect(
      screen.queryByRole("link", { name: "All games" }),
    ).not.toBeInTheDocument();
  },
);
it("updates offline recovery without inventing success or automatically repeating the action", () => {
  const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  show(503);
  expect(screen.getByRole("heading", { name: "You’re offline" })).toBeVisible();
  online.mockReturnValue(true);
  fireEvent(window, new Event("online"));
  expect(
    screen.getByRole("heading", {
      name: "This part of PLAYORA is unavailable for a moment",
    }),
  ).toBeVisible();
});
it("honors an actual retry deadline and re-enables only after it passes", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-09-25T12:00:00Z"));
  show(429, { retry_at: Date.now() + 2000 });
  expect(screen.getByRole("button", { name: "Try again" })).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent(
    "2026-09-25 12:00:02 UTC",
  );
  act(() => {
    vi.advanceTimersByTime(2000);
  });
  expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
});
it("parses bounded real Retry-After values without accepting malformed cooldowns", () => {
  const now = Date.parse("2026-09-25T12:00:00Z");
  expect(retryTime("60", now)).toBe(now + 60000);
  expect(retryTime("Fri, 25 Sep 2026 12:01:00 GMT", now)).toBe(now + 60000);
  expect(retryTime("Fri, 25 Sep 2026 11:59:00 GMT", now)).toBe(now);
  for (const invalid of [null, "-1", "1.5", "junk", "99999999999999999999"])
    expect(retryTime(invalid, now)).toBeUndefined();
});
