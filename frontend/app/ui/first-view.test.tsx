import { act, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
  firstViewFallbackMs,
  halfSeen,
  wholeSeen,
  useFirstView,
  type FirstView,
} from "./first-view";
import { useFirstView as reexported } from "./motion";

type Callback = (entries: IntersectionObserverEntry[]) => void;
let observers: {
  callback: Callback;
  disconnect: ReturnType<typeof vi.fn>;
  observed: Element[];
}[];

function stubObserver() {
  observers = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      disconnect = vi.fn();
      observed: Element[] = [];
      constructor(callback: Callback) {
        observers.push({
          callback,
          disconnect: this.disconnect,
          observed: this.observed,
        });
      }
      observe(target: Element) {
        this.observed.push(target);
      }
    },
  );
}

function entry(ratio: number, height = 100, viewport = 800) {
  return {
    isIntersecting: ratio > 0,
    intersectionRatio: ratio,
    intersectionRect: { height: height * ratio } as DOMRectReadOnly,
    rootBounds: { height: viewport } as DOMRectReadOnly,
  } as IntersectionObserverEntry;
}

function Probe({
  enabled = true,
  fills = 0,
  onView,
}: {
  enabled?: boolean;
  fills?: number;
  onView: (view: FirstView) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const view = useFirstView(ref, enabled);
  onView(view);
  return (
    <div ref={ref} data-testid="probe" data-view={view}>
      {Array.from({ length: fills }, (_, index) => (
        <span key={index} className="rank-ladder-rail">
          <span className="rank-ladder-fill" />
        </span>
      ))}
    </div>
  );
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("is the same hook through app/ui/motion (I-2 name)", () => {
  expect(reexported).toBe(useFirstView);
});

it("waits for half visibility, plays once, ends on its own animation", () => {
  stubObserver();
  const seen: FirstView[] = [];
  const { getByTestId } = render(<Probe onView={(view) => seen.push(view)} />);
  const element = getByTestId("probe");
  expect(element.dataset.view).toBe("pending");
  act(() => {
    observers[0]?.callback([entry(0.3)]);
  });
  expect(element.dataset.view).toBe("pending");
  act(() => {
    observers[0]?.callback([entry(0.6)]);
  });
  expect(element.dataset.view).toBe("now");
  expect(observers[0]?.disconnect).toHaveBeenCalled();
  // Another element's animation does not end the first view.
  act(() => {
    element.dispatchEvent(
      Object.assign(new Event("animationend", { bubbles: true }), {
        animationName: "unrelated",
      }),
    );
  });
  expect(element.dataset.view).toBe("now");
  act(() => {
    element.dispatchEvent(
      Object.assign(new Event("animationend", { bubbles: true }), {
        animationName: "rank-ladder-first-fill",
      }),
    );
  });
  expect(element.dataset.view).toBe("done");
  // Never observed again: scrolling away and back replays nothing.
  expect(observers).toHaveLength(1);
  expect(seen.filter((view) => view === "now").length).toBeGreaterThan(0);
  expect(seen.at(-1)).toBe("done");
});

it("falls back to done when no animation ends", () => {
  vi.useFakeTimers();
  stubObserver();
  const { getByTestId } = render(<Probe onView={() => undefined} />);
  act(() => {
    observers[0]?.callback([entry(1)]);
  });
  expect(getByTestId("probe").dataset.view).toBe("now");
  act(() => {
    vi.advanceTimersByTime(firstViewFallbackMs - 1);
  });
  expect(getByTestId("probe").dataset.view).toBe("now");
  act(() => {
    vi.advanceTimersByTime(1);
  });
  expect(getByTestId("probe").dataset.view).toBe("done");
});

it("stays pending while disabled", () => {
  stubObserver();
  const { getByTestId } = render(
    <Probe enabled={false} onView={() => undefined} />,
  );
  expect(observers).toHaveLength(0);
  expect(getByTestId("probe").dataset.view).toBe("pending");
});

it("goes straight to done without IntersectionObserver", () => {
  vi.useFakeTimers();
  vi.stubGlobal("IntersectionObserver", undefined);
  const { getByTestId } = render(<Probe onView={() => undefined} />);
  act(() => {
    vi.runAllTimers();
  });
  expect(getByTestId("probe").dataset.view).toBe("done");
});

it("counts a tall element as seen once it fills half the viewport", () => {
  expect(halfSeen(entry(0.4, 2400, 800))).toBe(true);
  expect(halfSeen(entry(0.1, 2400, 800))).toBe(false);
  expect(halfSeen(entry(0))).toBe(false);
});

it("judges a ladder by its fill's rail, not the whole tall ladder", () => {
  stubObserver();
  const { getByTestId } = render(<Probe fills={2} onView={() => undefined} />);
  const element = getByTestId("probe");
  // Both tracks' rails are observed (desktop and phone), not the root and
  // not the clipped fill.
  expect(observers[0]?.observed).toHaveLength(2);
  expect(observers[0]?.observed).not.toContain(element);
  for (const target of observers[0]?.observed ?? [])
    expect(target).toHaveClass("rank-ladder-rail");
  // Half of a fill in view is not enough; one whole fill is.
  act(() => {
    observers[0]?.callback([entry(0.5)]);
  });
  expect(element.dataset.view).toBe("pending");
  act(() => {
    observers[0]?.callback([entry(0), entry(1)]);
  });
  expect(element.dataset.view).toBe("now");
});

it("counts a target as seen only when it is entirely in view", () => {
  expect(wholeSeen(entry(1))).toBe(true);
  expect(wholeSeen(entry(0.99))).toBe(true);
  expect(wholeSeen(entry(0.9))).toBe(false);
  expect(wholeSeen(entry(0))).toBe(false);
});
