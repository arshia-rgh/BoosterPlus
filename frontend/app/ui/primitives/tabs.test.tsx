import { readFileSync } from "node:fs";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { tabRow } from "./tabs";

afterEach(() => {
  document.documentElement.removeAttribute("dir");
});

function Row({ current, count = 5 }: { current: string; count?: number }) {
  return (
    <nav ref={tabRow} aria-label="Views">
      {["withdrawals", "payouts", "cases", "refunds", "top-ups"]
        .slice(0, count)
        .map((key) => (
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

// A 300 px row holding 120 px tabs, laid out from its own scroll and clamped
// to its ends as a browser does. Right to left, it runs negative.
function layout(nav: HTMLElement) {
  let at = 0;
  const sign = () => (document.documentElement.dir === "rtl" ? -1 : 1);
  Object.defineProperty(nav, "scrollLeft", {
    configurable: true,
    get: () => sign() * at,
    set: (value: number) => {
      const most = Math.max(0, nav.children.length * 120 - 300);
      at = Math.min(most, Math.max(0, sign() * value));
      fireEvent.scroll(nav);
    },
  });
  nav.getBoundingClientRect = () =>
    ({ left: 100, right: 400, width: 300 }) as DOMRect;
  for (const [index, child] of [...nav.children].entries())
    child.getBoundingClientRect = () => {
      const start = index * 120 - at;
      const left = sign() === 1 ? 100 + start : 400 - start - 120;
      return { left, right: left + 120, width: 120 } as DOMRect;
    };
}
const hidden = (nav: HTMLElement) => [
  nav.style.getPropertyValue("--hidden-start"),
  nav.style.getPropertyValue("--hidden-end"),
];

// Round 12 (L9): /admin/finance opened with its view row scrolled, cutting
// the first tab, though the current tab was already in view.
it("leaves the row unscrolled when the current tab is already clear", async () => {
  const view = render(<Row current="withdrawals" />);
  const nav = view.getByRole("navigation");
  layout(nav);
  view.rerender(<Row current="payouts" />);
  await waitFor(() => {
    expect(hidden(nav)).toEqual(["0px", "300px"]);
  });
  expect(nav.scrollLeft).toBe(0);
});

it.each(["ltr", "rtl"])(
  "stops the current tab clear of both fades (%s)",
  async (dir) => {
    document.documentElement.dir = dir;
    const sign = dir === "rtl" ? -1 : 1;
    const view = render(<Row current="withdrawals" />);
    const nav = view.getByRole("navigation");
    layout(nav);
    // The fourth tab ends 480 px in: 480 - (300 - 40) = 220.
    view.rerender(<Row current="refunds" />);
    await waitFor(() => {
      expect(nav.scrollLeft).toBe(sign * 220);
    });
    expect(hidden(nav)).toEqual(["220px", "80px"]);
    // The second starts 120 px in, 40 px clear of the start fade: 80.
    view.rerender(<Row current="payouts" />);
    await waitFor(() => {
      expect(nav.scrollLeft).toBe(sign * 80);
    });
    // The last stops at the row's own end, which hides nothing.
    view.rerender(<Row current="top-ups" />);
    await waitFor(() => {
      expect(hidden(nav)).toEqual(["300px", "0px"]);
    });
  },
);

it("marks nothing in a row that fits, and follows tabs that are added", async () => {
  const view = render(<Row current="withdrawals" count={2} />);
  const nav = view.getByRole("navigation");
  layout(nav);
  nav.scrollLeft = 0;
  expect(hidden(nav)).toEqual(["0px", "0px"]);
  view.rerender(<Row current="withdrawals" count={4} />);
  layout(nav);
  await waitFor(() => {
    expect(hidden(nav)).toEqual(["0px", "180px"]);
  });
});

it("needs no fade where only an edge tab's own padding is hidden", () => {
  const view = render(<Row current="withdrawals" />);
  const nav = view.getByRole("navigation");
  layout(nav);
  for (const tab of nav.children)
    tab.setAttribute(
      "style",
      "padding-inline-start: 16px; padding-inline-end: 16px",
    );
  nav.scrollLeft = 16;
  expect(hidden(nav)).toEqual(["0px", "268px"]);
  nav.scrollLeft = 290;
  expect(hidden(nav)).toEqual(["274px", "0px"]);
});

it("brings a tab reached by keyboard clear of the fades, never one under a press", () => {
  const view = render(<Row current="withdrawals" />);
  const nav = view.getByRole("navigation");
  layout(nav);
  const tab = view.getByRole("link", { name: "cases" });
  const matches = vi.spyOn(tab, "matches").mockReturnValue(false);
  fireEvent.focusIn(tab);
  expect(nav.scrollLeft).toBe(0);
  matches.mockReturnValue(true);
  fireEvent.focusIn(tab);
  expect(matches).toHaveBeenLastCalledWith(":focus-visible");
  // The third tab ends 360 px in: 360 - 260 = 100.
  expect(nav.scrollLeft).toBe(100);
});

it("leaves the row where someone moved it when a size or the list changes", async () => {
  let resize: () => void = () => undefined;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
  try {
    const view = render(<Row current="withdrawals" count={4} />);
    const nav = view.getByRole("navigation");
    layout(nav);
    // Scrolled away from the current tab by hand.
    nav.scrollLeft = 180;
    resize();
    expect(nav.scrollLeft).toBe(180);
    view.rerender(<Row current="withdrawals" />);
    layout(nav);
    nav.scrollLeft = 180;
    await waitFor(() => {
      expect(hidden(nav)).toEqual(["180px", "120px"]);
    });
    expect(nav.scrollLeft).toBe(180);
    // A tab focused from the keyboard stays clear, not the current one.
    const query = vi
      .spyOn(nav, "querySelector")
      .mockImplementation((selector: string) =>
        selector === ":focus-visible"
          ? nav.lastElementChild
          : nav.firstElementChild,
      );
    resize();
    expect(nav.scrollLeft).toBe(300);
    query.mockRestore();
    // A new current tab is always shown.
    view.rerender(<Row current="payouts" />);
    await waitFor(() => {
      expect(nav.scrollLeft).toBe(80);
    });
    view.rerender(<Row current="refunds" />);
    await waitFor(() => {
      expect(nav.scrollLeft).toBe(220);
    });
    // Scrolled away and back: the row follows the current tab again.
    nav.scrollLeft = 0;
    nav.scrollLeft = 220;
    const cut = nav.children[3];
    if (cut)
      cut.getBoundingClientRect = () =>
        ({ left: 400, right: 520, width: 120 }) as DOMRect;
    resize();
    expect(nav.scrollLeft).toBe(300);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("fades each edge that hides something, 40 px at most and 36 on phones", () => {
  const plain = readFileSync("app/ui/primitives/tabs.css", "utf8").replace(
    /\s+/g,
    " ",
  );
  expect(plain).toContain(
    "var(--inline-start-fade), transparent, var(--mask-solid) min(var(--row-fade), 4 * var(--hidden-start, 0px)) calc(100% - min(var(--row-fade), 4 * var(--hidden-end, 0px))), transparent",
  );
  expect(plain).toMatch(
    /--row-fade: 40px;.*not \(min-width: 768px\).*--row-fade: 36px;/,
  );
});
