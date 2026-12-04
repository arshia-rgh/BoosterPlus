import { render } from "@testing-library/react";
import { useRef } from "react";
import { expect, it } from "vitest";
import { useViewNav } from "./view-nav";

// Round 12 (L9): /admin/finance opened with its view row scrolled, cutting
// the first tab, though the current tab was already in view.
function Row({ current }: { current: string }) {
  const nav = useRef<HTMLElement>(null);
  useViewNav(nav, current);
  return (
    <nav ref={nav} aria-label="Views">
      {["withdrawals", "payouts", "cases", "refunds", "top-ups"].map((key) => (
        <a
          key={key}
          href={`#${key}`}
          aria-current={key === current ? "page" : undefined}
        >
          {key}
        </a>
      ))}
    </nav>
  );
}

// A 300 px row holding five 120 px tabs, laid out from its own scroll.
function layout(nav: HTMLElement) {
  nav.scrollTo = ((options: ScrollToOptions) => {
    nav.scrollLeft = options.left ?? 0;
  }) as typeof nav.scrollTo;
  Object.defineProperty(nav, "clientWidth", { configurable: true, value: 300 });
  Object.defineProperty(nav, "scrollWidth", { configurable: true, value: 600 });
  nav.getBoundingClientRect = () =>
    ({ left: 100, right: 400, width: 300 }) as DOMRect;
  [...nav.children].forEach((child, index) => {
    (child as HTMLElement).getBoundingClientRect = () => {
      const left = 100 + index * 120 - nav.scrollLeft;
      return { left, right: left + 120, width: 120 } as DOMRect;
    };
  });
}

it("leaves the row unscrolled when the current tab is already in view", () => {
  const view = render(<Row current="withdrawals" />);
  const nav = view.getByRole("navigation");
  layout(nav);
  view.rerender(<Row current="payouts" />);
  expect(nav.scrollLeft).toBe(0);
});

it("centres the current tab when it is off screen", () => {
  const view = render(<Row current="withdrawals" />);
  const nav = view.getByRole("navigation");
  layout(nav);
  view.rerender(<Row current="top-ups" />);
  // The fifth tab starts 480 px in: centred in 300 px is 480 - 90 = 390.
  expect(nav.scrollLeft).toBe(390);
});

it("marks the edges that have more items", () => {
  const view = render(<Row current="withdrawals" />);
  const nav = view.getByRole("navigation");
  layout(nav);
  view.rerender(<Row current="refunds" />);
  expect(nav.scrollLeft).toBe(270);
  expect(nav.hasAttribute("data-more-start")).toBe(true);
  expect(nav.hasAttribute("data-more-end")).toBe(true);
});
