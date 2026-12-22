import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { SignInLayout } from "./sign-in-layout";
import SignInArt from "./sign-in-art";
import { SignInSceneContext, type SignInScene } from "./sign-in-scene";

// The storefront root provides the customer art (root.tsx); staff roots don't.
const scene: SignInScene = {
  art: (props) => <SignInArt {...props} />,
  still: () => window.localStorage.getItem("playora.scenes") === "off",
};
function Frame({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter>
      <SignInSceneContext value={scene}>{children}</SignInSceneContext>
    </MemoryRouter>
  );
}

// The logo decides once per module instance (one page view), so the cases
// run in order: nothing decides until "waits during the loader". The motion
// settings are in sign-in-layout-motion.test.tsx, a fresh module instance.
afterEach(() => {
  window.localStorage.clear();
});

const stage = (container: HTMLElement) =>
  container.querySelector(".sign-in-brand");

it("opens the customer card first, with the picture and wordmark stage hidden from assistive technology", async () => {
  const { container } = render(
    <Frame>
      <SignInLayout enabled portal="customer">
        <h1>Sign in</h1>
      </SignInLayout>
    </Frame>,
  );
  const layout = container.querySelector(".sign-in-layout");
  expect(layout).toHaveAttribute("data-layout", "scene");
  // The pictures load in their own chunk behind a hidden placeholder.
  await vi.waitFor(() => {
    expect(container.querySelectorAll(".sign-in-art picture")).toHaveLength(6);
  });
  const [art, brand, form, controls] = Array.from(layout?.children ?? []);
  expect(layout?.children).toHaveLength(4);
  // The art and the plate come first in the DOM but are hidden, so the card
  // is the first thing assistive technology reaches.
  expect(art).toHaveClass("sign-in-art");
  expect(art).toHaveAttribute("aria-hidden", "true");
  expect(art?.querySelectorAll("picture")).toHaveLength(6);
  for (const img of art?.querySelectorAll("img") ?? []) {
    expect(img).toHaveAttribute("alt", "");
    expect(img).toHaveClass("sign-in-frame");
  }
  expect(art?.querySelector("a, button, input, [tabindex]")).toBeNull();
  expect(brand).toHaveClass("sign-in-brand");
  expect(brand).toHaveAttribute("aria-hidden", "true");
  expect(brand).not.toHaveAttribute("role");
  expect(brand?.querySelector("a, button, input, [tabindex]")).toBeNull();
  expect(brand?.textContent).toBe("");
  expect(brand?.querySelectorAll("svg")).toHaveLength(1);
  expect(brand?.querySelector("svg")).toHaveAttribute("focusable", "false");
  expect(form).toHaveClass("sign-in-form");
  const panel = form?.firstElementChild;
  expect(panel).toHaveClass("sign-in-panel");
  expect(panel).toHaveAttribute("data-register", "ledger");
  expect(panel).toContainElement(screen.getByRole("heading", { level: 1 }));
  expect(controls).toHaveClass("sign-in-controls");
  // The board's pill: an icon and "Pause", named in full; the language is
  // in the card's footer row (sign-in-forms.tsx), not on the stage.
  const pause = within(controls as HTMLElement).getByRole("button", {
    name: "Pause background motion",
  });
  expect(pause).toHaveTextContent("Pause background motion");
  expect(pause.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  expect(pause.querySelector(".visually-hidden")).toHaveTextContent(
    "background motion",
  );
  expect(screen.queryByRole("combobox", { name: "Language" })).toBeNull();
  expect(container.querySelector("aside, section, figure")).toBeNull();
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
});

it.each([
  ["admin", "Admin"],
  ["booster", "Pro"],
] as const)(
  "opens the %s card in a plain column under the logo and portal pill, with no art",
  (portal, pill) => {
    const { container } = render(
      <Frame>
        <SignInLayout enabled portal={portal}>
          <h1>Sign in</h1>
        </SignInLayout>
      </Frame>,
    );
    const layout = container.querySelector(".sign-in-layout");
    expect(layout).toHaveAttribute("data-layout", "column");
    const [mark, panel] = Array.from(layout?.children ?? []);
    expect(layout?.children).toHaveLength(2);
    expect(mark).toHaveClass("sign-in-mark");
    expect(mark?.querySelector("img")).toHaveAttribute("alt", "PLAYORA");
    expect(mark?.querySelector(".staff-pill")).toHaveTextContent(pill);
    expect(panel).toHaveClass("sign-in-panel");
    expect(panel).toHaveAttribute("data-register", "ledger");
    expect(panel).toContainElement(screen.getByRole("heading", { level: 1 }));
    // No game art, no steel plate and no motion control for staff.
    expect(
      container.querySelector(".sign-in-art, .sign-in-brand, picture, svg"),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: /background motion/ }),
    ).toBeNull();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  },
);

it("pauses and plays the background pictures from the Pause control", () => {
  const { container } = render(
    <Frame>
      <SignInLayout enabled portal="customer">
        <h1>Sign in</h1>
      </SignInLayout>
    </Frame>,
  );
  const layout = container.querySelector(".sign-in-art");
  expect(layout).not.toHaveAttribute("data-paused");
  fireEvent.click(
    screen.getByRole("button", { name: "Pause background motion" }),
  );
  expect(layout).toHaveAttribute("data-paused", "true");
  fireEvent.click(
    screen.getByRole("button", { name: "Play background motion" }),
  );
  expect(layout).not.toHaveAttribute("data-paused");
  expect(
    screen.getByRole("button", { name: "Pause background motion" }),
  ).toBeInTheDocument();
});

it("holds the pictures still and hides the Pause control with Animated scenes: Off", () => {
  window.localStorage.setItem("playora.scenes", "off");
  const { container } = render(
    <Frame>
      <SignInLayout enabled portal="customer">
        <h1>Sign in</h1>
      </SignInLayout>
    </Frame>,
  );
  expect(container.querySelector(".sign-in-art")).toHaveAttribute(
    "data-still",
    "true",
  );
  // Hidden by CSS (sign-in-gate.css) but kept in place, so nothing moves
  // when the setting is read after the first paint.
  expect(
    screen.getByRole("button", { name: "Pause background motion" }),
  ).toHaveAttribute("data-still", "true");
});

it("waits during the loader, plays once, then settles still", () => {
  vi.useFakeTimers();
  const { container, rerender } = render(
    <Frame>
      <SignInLayout enabled portal="customer">
        <p>Loading</p>
      </SignInLayout>
    </Frame>,
  );
  expect(stage(container)).toHaveAttribute("data-brand", "wait");
  const card = (ready: boolean) => (
    <Frame>
      <SignInLayout enabled ready={ready} portal="customer">
        <p>Card</p>
      </SignInLayout>
    </Frame>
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
  // The case above played the logo in this module instance. Only the
  // customer layout has the steel plate.
  const { container } = render(
    <Frame>
      <SignInLayout enabled portal="customer">
        <p>Step two</p>
      </SignInLayout>
    </Frame>,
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

it("draws no art and no Pause where the root provides no scene (the staff builds)", () => {
  const { container } = render(
    <MemoryRouter>
      <SignInLayout enabled portal="customer">
        <h1>Sign in</h1>
      </SignInLayout>
    </MemoryRouter>,
  );
  expect(container.querySelector(".sign-in-art")).toBeNull();
  expect(
    screen.queryByRole("button", { name: /background motion/ }),
  ).toBeNull();
  expect(screen.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

it("keeps the measured height of Pause free under the card, so larger text never covers it", () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly changed: () => void) {}
      observe() {
        this.changed();
      }
      disconnect() {}
    },
  );
  const measure = vi
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: HTMLElement) {
      // Two wrapped rows at 200% text on a phone.
      return {
        height: this.classList.contains("sign-in-controls") ? 211.4 : 0,
      } as DOMRect;
    });
  const { container } = render(
    <Frame>
      <SignInLayout enabled portal="customer">
        <h1>Sign in</h1>
      </SignInLayout>
    </Frame>,
  );
  const layout = container.querySelector(".sign-in-layout") as HTMLElement;
  expect(layout.style.getPropertyValue("--sign-in-controls-h")).toBe("212px");
  measure.mockRestore();
  vi.unstubAllGlobals();
});
