import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SignInLayout } from "./sign-in-layout";

// The logo decides once per module instance (one page view), so the cases
// run in order: nothing decides until "waits during the loader". The motion
// settings are in sign-in-layout-motion.test.tsx, a fresh module instance.
afterEach(() => {
  window.localStorage.clear();
});

const stage = (container: HTMLElement) =>
  container.querySelector(".sign-in-brand");

it.each(["customer", "admin", "booster"] as const)(
  "opens the %s card first, with the wordmark stage hidden from assistive technology",
  (portal) => {
    const { container } = render(
      <SignInLayout enabled portal={portal}>
        <h1>Sign in</h1>
      </SignInLayout>,
    );
    const layout = container.querySelector(".sign-in-layout");
    expect(layout).toHaveAttribute("data-layout", "split");
    const split = container.querySelector(".sign-in-split");
    const [panel, brand] = Array.from(split?.children ?? []);
    expect(split?.children).toHaveLength(2);
    expect(panel).toHaveClass("sign-in-panel");
    expect(panel).toHaveAttribute("data-register", "ledger");
    const mark = panel?.firstElementChild;
    expect(mark).toHaveClass("sign-in-mark");
    expect(mark).toHaveTextContent("PLAYORA");
    expect(mark?.querySelector("img")).toHaveAttribute("alt", "");
    expect(brand).toHaveClass("sign-in-brand");
    expect(brand).toHaveAttribute("aria-hidden", "true");
    expect(brand).not.toHaveAttribute("role");
    expect(brand?.querySelector("a, button, input, [tabindex]")).toBeNull();
    expect(brand?.textContent).toBe("");
    expect(brand?.querySelectorAll("svg")).toHaveLength(1);
    expect(brand?.querySelector("svg")).toHaveAttribute("focusable", "false");
    expect(container.querySelector("aside, section, figure")).toBeNull();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    // No game art: no aperture, picture or gate image; the card mark only.
    expect(
      container.querySelector(".aperture, picture, .sign-in-gate"),
    ).toBeNull();
    expect(container.querySelectorAll("img")).toHaveLength(1);
  },
);

it("waits during the loader, plays once, then settles still", () => {
  vi.useFakeTimers();
  const { container, rerender } = render(
    <SignInLayout enabled portal="customer">
      <p>Loading</p>
    </SignInLayout>,
  );
  expect(stage(container)).toHaveAttribute("data-brand", "wait");
  const card = (ready: boolean) => (
    <SignInLayout enabled ready={ready} portal="customer">
      <p>Card</p>
    </SignInLayout>
  );
  rerender(card(true));
  expect(stage(container)).toHaveAttribute("data-brand", "play");
  rerender(card(false));
  expect(stage(container)).toHaveAttribute("data-brand", "play");
  rerender(card(true));
  expect(stage(container)).toHaveAttribute("data-brand", "play");
  // Settled: showing the stage again (a resize, a rotation) never replays.
  act(() => {
    vi.advanceTimersByTime(1300);
  });
  expect(stage(container)).toHaveAttribute("data-brand", "still");
  rerender(card(true));
  expect(stage(container)).toHaveAttribute("data-brand", "still");
  vi.useRealTimers();
});

it("starts a later mount in the same page view still", () => {
  // The case above played the logo in this module instance.
  const { container } = render(
    <SignInLayout enabled portal="admin">
      <p>Step two</p>
    </SignInLayout>,
  );
  expect(stage(container)).toHaveAttribute("data-brand", "still");
});

it("renders only its children when the layout is off", () => {
  const { container } = render(
    <SignInLayout enabled={false} portal="admin">
      <p>Account</p>
    </SignInLayout>,
  );
  expect(container.querySelector(".sign-in-layout")).toBeNull();
  expect(container).toHaveTextContent("Account");
});
