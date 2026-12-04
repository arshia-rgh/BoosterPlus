import { act, render, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import type { Detail } from "./model";
import type { OrderMomentRuntime } from "./moment-slot";

// The boost clearance reads refunds and cases; tests answer them by hand.
type Read = { path: string; resolve: (value: unknown) => void };
const reads: Read[] = [];
vi.mock("../identity/api", () => ({
  get: (path: string) =>
    new Promise((resolve) => {
      reads.push({ path, resolve });
    }),
}));
vi.mock("../identity/portal", () => ({ activePortal: () => "customer" }));

const { OrderMomentContext, useOrderMoment, momentDurationMs, coinWaitMs } =
  await import("./moment-slot");
const {
  createOrderMomentRuntime,
  orderMomentKind,
  orderMomentFlagKey,
  sha256,
} = await import("./moment-runtime");

/* ── A controllable IntersectionObserver ───────────────────────────────── */

type Observer = {
  callback: IntersectionObserverCallback;
  options: IntersectionObserverInit | undefined;
  targets: Element[];
  disconnected: boolean;
};
const observers: Observer[] = [];
class FakeObserver {
  record: Observer;
  constructor(
    callback: IntersectionObserverCallback,
    options?: IntersectionObserverInit,
  ) {
    this.record = { callback, options, targets: [], disconnected: false };
    observers.push(this.record);
  }
  observe(target: Element) {
    this.record.targets.push(target);
  }
  disconnect() {
    this.record.disconnected = true;
  }
  unobserve() {}
  takeRecords() {
    return [];
  }
}
/** Reports `target` at `ratio` of itself in view to the latest observer. */
function report(target: Element, ratio: number) {
  const observer = observers.at(-1);
  if (!observer) throw new Error("no observer");
  act(() => {
    observer.callback(
      [
        {
          target,
          isIntersecting: ratio > 0,
          intersectionRatio: ratio,
          intersectionRect: { height: ratio * 10 } as DOMRectReadOnly,
          rootBounds: { height: 800 } as DOMRectReadOnly,
        } as IntersectionObserverEntry,
      ],
      observer as unknown as IntersectionObserver,
    );
  });
}

/**
 * Reports `target` laid out at `top` with `height` (CSS px) to the latest
 * observer, measured as a browser would: against the viewport shrunk by the
 * observer's bottom rootMargin (round 12, L5).
 */
function reportAt(target: Element, top: number, height: number) {
  const observer = observers.at(-1);
  if (!observer) throw new Error("no observer");
  const bottom = Number.parseFloat(
    observer.options?.rootMargin?.split(" ")[2] ?? "0",
  );
  const rootBottom = window.innerHeight + bottom;
  const visible = Math.max(
    0,
    Math.min(top + height, rootBottom) - Math.max(top, 0),
  );
  act(() => {
    observer.callback(
      [
        {
          target,
          isIntersecting: visible > 0,
          intersectionRatio: visible / height,
          intersectionRect: { height: visible } as DOMRectReadOnly,
          rootBounds: { height: rootBottom } as DOMRectReadOnly,
        } as IntersectionObserverEntry,
      ],
      observer as unknown as IntersectionObserver,
    );
  });
}

let visibility: DocumentVisibilityState = "visible";
beforeEach(() => {
  reads.length = 0;
  observers.length = 0;
  visibility = "visible";
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  vi.spyOn(document, "visibilityState", "get").mockImplementation(
    () => visibility,
  );
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/* ── Fixtures ──────────────────────────────────────────────────────────── */

function detail(kind: string, state: string, id = "order-1"): Detail {
  return {
    order: { id, version: 2, kind, state, created_at: "2026-11-20T10:00:00Z" },
    contract: { id: "contract-1", payment_state: "settled" },
  } as unknown as Detail;
}
const ready = { status: "ready" as const, paid: [], uncertain: false };

function stubRuntime(
  kind: "payment" | "completed" | null,
  played: boolean | "fail" = false,
) {
  return {
    decide: vi.fn<OrderMomentRuntime["decide"]>(() => kind),
    // A real runtime fails closed (counts as played) on a storage error.
    played: vi.fn<OrderMomentRuntime["played"]>(() =>
      played === "fail" ? true : played,
    ),
    markPlayed: vi.fn<OrderMomentRuntime["markPlayed"]>(() => undefined),
  };
}

/** A status card as B renders it: the hook's ref on the root. */
function Card({ order, steps = true }: { order: Detail; steps?: boolean }) {
  // Destructured, as B's status card does: react-hooks/refs treats the
  // whole result as a ref once `.ref` reaches a ref prop.
  const { kind, play, ref } = useOrderMoment(order, [], ready);
  return (
    <section
      data-testid="card"
      ref={ref}
      data-moment={kind ?? undefined}
      data-moment-play={play ? "" : undefined}
    >
      {steps ? (
        <ol>
          <li data-step="ordered" data-state="done" />
          <li data-step="paid" data-testid="paid" data-state="current" />
        </ol>
      ) : null}
    </section>
  );
}
function withRuntime(runtime: OrderMomentRuntime | null) {
  return ({ children }: { children: ReactNode }) => (
    <OrderMomentContext.Provider value={runtime}>
      {children}
    </OrderMomentContext.Provider>
  );
}
async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

/* ── The hook ──────────────────────────────────────────────────────────── */

describe("useOrderMoment (I-5)", () => {
  it("plays nothing without the storefront runtime (admin and booster builds)", () => {
    const { result } = renderHook(
      () => useOrderMoment(detail("package", "queued"), [], ready),
      { wrapper: withRuntime(null) },
    );
    expect(result.current.kind).toBeNull();
    expect(result.current.play).toBe(false);
    expect(observers).toHaveLength(0);
  });

  it("reads the played flag in the render that decides, so kind and play arrive together", () => {
    const runtime = stubRuntime("payment");
    const view = render(<Card order={detail("package", "queued")} />, {
      wrapper: withRuntime(runtime),
    });
    const card = view.getByTestId("card");
    expect(runtime.played).toHaveBeenCalledWith("order-1", "payment");
    expect(card.dataset.moment).toBe("payment");
    expect(card.hasAttribute("data-moment-play")).toBe(true);
  });

  it("R-078: holds the fill until seen, and marks played only after the full duration in view", async () => {
    const runtime = stubRuntime("payment");
    const view = render(<Card order={detail("package", "queued")} />, {
      wrapper: withRuntime(runtime),
    });
    await flush();
    const card = view.getByTestId("card");
    const paid = view.getByTestId("paid");
    // Payment watches the "Paid" step, not the whole card.
    expect(observers.at(-1)?.targets).toEqual([paid]);
    expect(card.hasAttribute("data-moment-seen")).toBe(false);

    report(paid, 0.4); // under half: not seen
    expect(card.hasAttribute("data-moment-seen")).toBe(false);

    report(paid, 0.6);
    expect(card.hasAttribute("data-moment-seen")).toBe(true);
    act(() => {
      vi.advanceTimersByTime(319);
    });
    expect(runtime.markPlayed).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(runtime.markPlayed).toHaveBeenCalledWith("order-1", "payment");
    expect(observers.at(-1)?.disconnected).toBe(true);
  });

  it("R-078: leaving the view before the end restarts the wait", async () => {
    const runtime = stubRuntime("payment");
    const view = render(<Card order={detail("package", "queued")} />, {
      wrapper: withRuntime(runtime),
    });
    await flush();
    const card = view.getByTestId("card");
    const paid = view.getByTestId("paid");
    report(paid, 1);
    expect(card.hasAttribute("data-moment-seen")).toBe(true);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    // Round 8 (threejs F-2): leaving mid-fill holds the fill again, so it
    // replays from the start on return instead of finishing off-screen.
    report(paid, 0);
    expect(card.hasAttribute("data-moment-seen")).toBe(false);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(runtime.markPlayed).not.toHaveBeenCalled();
    report(paid, 1);
    expect(card.hasAttribute("data-moment-seen")).toBe(true);
    act(() => {
      vi.advanceTimersByTime(320);
    });
    expect(runtime.markPlayed).toHaveBeenCalledTimes(1);
    // Once the flag is written, leaving keeps the finished state.
    report(paid, 0);
    expect(card.hasAttribute("data-moment-seen")).toBe(true);
  });

  it("R-078 (round 9, threejs N-1): partly on screen, a started fill runs on but loses the flag", async () => {
    const runtime = stubRuntime("payment");
    const view = render(<Card order={detail("package", "queued")} />, {
      wrapper: withRuntime(runtime),
    });
    await flush();
    const card = view.getByTestId("card");
    const paid = view.getByTestId("paid");
    report(paid, 1);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    // Below the half-in-view rule but still on screen: no snap back.
    report(paid, 0.4);
    expect(card.hasAttribute("data-moment-seen")).toBe(true);
    // Back in view: the same run finishes, and cannot write the flag.
    report(paid, 1);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(card.hasAttribute("data-moment-seen")).toBe(true);
    expect(runtime.markPlayed).not.toHaveBeenCalled();
    // Entirely out of view: held; on return it replays and, watched to the
    // end, writes the flag.
    report(paid, 0);
    expect(card.hasAttribute("data-moment-seen")).toBe(false);
    report(paid, 1);
    expect(card.hasAttribute("data-moment-seen")).toBe(true);
    act(() => {
      vi.advanceTimersByTime(320);
    });
    expect(runtime.markPlayed).toHaveBeenCalledTimes(1);
  });

  it("R-078 (round 8, threejs F-2): a hidden tab mid-fill holds and replays it", async () => {
    const runtime = stubRuntime("completed");
    function Ladder() {
      const { play, ref } = useOrderMoment(
        detail("package", "completed"),
        [],
        ready,
      );
      return (
        <section
          data-testid="card"
          ref={ref}
          data-moment-play={play ? "" : undefined}
        >
          <div className="rank-ladder-rail" data-testid="rail" />
        </section>
      );
    }
    const view = render(<Ladder />, { wrapper: withRuntime(runtime) });
    await act(async () => {
      reads[0]?.resolve({ transfers: [] });
      reads[1]?.resolve({ cases: [] });
      await Promise.resolve();
    });
    const card = view.getByTestId("card");
    report(view.getByTestId("rail"), 1);
    expect(card.hasAttribute("data-moment-seen")).toBe(true);
    act(() => {
      vi.advanceTimersByTime(300);
    });
    visibility = "hidden";
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(card.hasAttribute("data-moment-seen")).toBe(false);
    visibility = "visible";
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
      vi.advanceTimersByTime(599);
    });
    expect(card.hasAttribute("data-moment-seen")).toBe(true);
    expect(runtime.markPlayed).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(runtime.markPlayed).toHaveBeenCalledWith("order-1", "completed");
  });

  it("R-078: a hidden tab is not watching", async () => {
    const runtime = stubRuntime("payment");
    visibility = "hidden";
    const view = render(<Card order={detail("package", "queued")} />, {
      wrapper: withRuntime(runtime),
    });
    await flush();
    const card = view.getByTestId("card");
    report(view.getByTestId("paid"), 1);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(card.hasAttribute("data-moment-seen")).toBe(false);
    expect(runtime.markPlayed).not.toHaveBeenCalled();
    visibility = "visible";
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(card.hasAttribute("data-moment-seen")).toBe(true);
    act(() => {
      vi.advanceTimersByTime(320);
    });
    expect(runtime.markPlayed).toHaveBeenCalledTimes(1);
  });

  it("completed: waits for the whole ladder rail, for 600 ms", async () => {
    const runtime = stubRuntime("completed");
    function Ladder() {
      const { play, ref } = useOrderMoment(
        detail("package", "completed"),
        [],
        ready,
      );
      return (
        <section
          data-testid="card"
          ref={ref}
          data-moment-play={play ? "" : undefined}
        >
          <div className="rank-ladder-rail" data-testid="rail" />
        </section>
      );
    }
    const view = render(<Ladder />, { wrapper: withRuntime(runtime) });
    // The boost's refunds and cases are read first, and both are empty.
    await act(async () => {
      reads[0]?.resolve({ transfers: [] });
      reads[1]?.resolve({ cases: [] });
      await Promise.resolve();
    });
    const rail = view.getByTestId("rail");
    expect(observers.at(-1)?.targets).toEqual([rail]);
    report(rail, 0.9); // not wholly in view
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(runtime.markPlayed).not.toHaveBeenCalled();
    report(rail, 1);
    act(() => {
      vi.advanceTimersByTime(599);
    });
    expect(runtime.markPlayed).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(runtime.markPlayed).toHaveBeenCalledWith("order-1", "completed");
  });

  it("P-3: a rank-up coin still loading holds the moment until its first frame, at most 2.5 s", async () => {
    function RankUp({ id }: { id: string }) {
      const { play, ref } = useOrderMoment(
        detail("package", "completed", id),
        [],
        ready,
      );
      return (
        <section
          data-testid="card"
          ref={ref}
          data-moment-play={play ? "" : undefined}
        >
          <span data-testid="coin" data-medallion="loading" />
          <div className="rank-ladder-rail" data-testid="rail" />
        </section>
      );
    }
    async function seenWith(id: string) {
      const runtime = stubRuntime("completed");
      const view = render(<RankUp id={id} />, {
        wrapper: withRuntime(runtime),
      });
      await act(async () => {
        reads.at(-2)?.resolve({ transfers: [] });
        reads.at(-1)?.resolve({ cases: [] });
        await Promise.resolve();
      });
      report(view.getByTestId("rail"), 1);
      return { view, card: view.getByTestId("card"), runtime };
    }
    // The coin draws its first frame: the fill and the turn start together.
    const first = await seenWith("order-1");
    expect(first.card.hasAttribute("data-moment-seen")).toBe(false);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(first.card.hasAttribute("data-moment-seen")).toBe(false);
    first.view.getByTestId("coin").dataset.medallion = "ready";
    await flush();
    expect(first.card.hasAttribute("data-moment-seen")).toBe(true);
    first.view.unmount();
    // A coin that never draws holds it 2.5 s, then the fill plays alone.
    const second = await seenWith("order-2");
    act(() => {
      vi.advanceTimersByTime(coinWaitMs - 1);
    });
    expect(second.card.hasAttribute("data-moment-seen")).toBe(false);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(second.card.hasAttribute("data-moment-seen")).toBe(true);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(second.runtime.markPlayed).toHaveBeenCalledWith(
      "order-2",
      "completed",
    );
  });

  it("AE11: with a rank-up coin, the whole rank-up block is what must be seen, not the rail below it", async () => {
    function RankUp({ coin }: { coin: boolean }) {
      const { play, ref } = useOrderMoment(
        detail("package", "completed"),
        [],
        ready,
      );
      return (
        <section
          data-testid="card"
          ref={ref}
          data-moment-play={play ? "" : undefined}
        >
          <div className="rank-up" data-testid="rank-up">
            {/* MedallionSlot marks the box itself, as rank-up.tsx passes it. */}
            <span
              className="rank-up-coin"
              data-medallion={coin ? "ready" : undefined}
            />
          </div>
          <div className="rank-ladder-rail" data-testid="rail" />
        </section>
      );
    }
    async function mount(coin: boolean) {
      const runtime = stubRuntime("completed");
      const view = render(<RankUp coin={coin} />, {
        wrapper: withRuntime(runtime),
      });
      await act(async () => {
        reads.at(-2)?.resolve({ transfers: [] });
        reads.at(-1)?.resolve({ cases: [] });
        await Promise.resolve();
      });
      return { view, card: view.getByTestId("card"), runtime };
    }
    // 1024 × 768: the block is in view, the rail is not (and never reported).
    const { view, card, runtime } = await mount(true);
    expect(observers.at(-1)?.targets).toEqual([view.getByTestId("rank-up")]);
    report(view.getByTestId("rank-up"), 0.9);
    expect(card.hasAttribute("data-moment-seen")).toBe(false);
    report(view.getByTestId("rank-up"), 1);
    expect(card.hasAttribute("data-moment-seen")).toBe(true);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(runtime.markPlayed).toHaveBeenCalledTimes(1);
    // Scrolling down to the rail afterwards neither replays nor writes again.
    report(view.getByTestId("rank-up"), 0);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(card.hasAttribute("data-moment-seen")).toBe(true);
    expect(runtime.markPlayed).toHaveBeenCalledTimes(1);
    view.unmount();
    // Without a coin (below 1024), the rail stays the target.
    const plain = await mount(false);
    expect(observers.at(-1)?.targets).toEqual([plain.view.getByTestId("rail")]);
    // In the browser the coin's slot marks its box after the moment starts
    // watching (run 2 at 1024 × 768): the mark moves the target to the
    // block, and a refusal (mark removed) before the moment moves it back.
    plain.view.rerender(<RankUp coin />);
    await flush();
    expect(observers.at(-1)?.targets).toEqual([
      plain.view.getByTestId("rank-up"),
    ]);
    plain.view.rerender(<RankUp coin={false} />);
    await flush();
    expect(observers.at(-1)?.targets).toEqual([plain.view.getByTestId("rail")]);
    plain.view.rerender(<RankUp coin />);
    await flush();
    report(plain.view.getByTestId("rank-up"), 1);
    expect(plain.card.hasAttribute("data-moment-seen")).toBe(true);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(plain.runtime.markPlayed).toHaveBeenCalledTimes(1);
  });

  it("without a step or rail, half of the card counts", async () => {
    const runtime = stubRuntime("payment");
    const view = render(
      <Card order={detail("package", "queued")} steps={false} />,
      { wrapper: withRuntime(runtime) },
    );
    await flush();
    expect(observers.at(-1)?.targets).toEqual([view.getByTestId("card")]);
  });

  it("an already played moment keeps its kind but does not play", async () => {
    const runtime = stubRuntime("payment", true);
    const view = render(<Card order={detail("package", "queued")} />, {
      wrapper: withRuntime(runtime),
    });
    await flush();
    const card = view.getByTestId("card");
    expect(card.dataset.moment).toBe("payment");
    expect(card.hasAttribute("data-moment-play")).toBe(false);
    expect(observers).toHaveLength(0);
  });

  it("a failed flag read (counted as played) never plays", async () => {
    const runtime = stubRuntime("payment", "fail");
    const view = render(<Card order={detail("package", "queued")} />, {
      wrapper: withRuntime(runtime),
    });
    await flush();
    expect(view.getByTestId("card").hasAttribute("data-moment-play")).toBe(
      false,
    );
  });

  it("pending: a completed boost is held while its refunds and cases are read", async () => {
    const runtime = stubRuntime(null);
    // The real gate: completed only once the read says clear.
    runtime.decide.mockImplementation((...args) =>
      args[3] ? "completed" : null,
    );
    const { result } = renderHook(
      () => useOrderMoment(detail("package", "completed"), [], ready),
      { wrapper: withRuntime(runtime) },
    );
    expect(result.current).toMatchObject({
      kind: null,
      play: false,
      pending: true,
    });
    expect(reads.map((read) => read.path)).toEqual([
      "/orders/order-1/refunds",
      "/orders/order-1/cases",
    ]);
    await act(async () => {
      reads[0]?.resolve({ transfers: [] });
      reads[1]?.resolve({ cases: [] });
      await Promise.resolve();
    });
    expect(result.current).toMatchObject({
      kind: "completed",
      play: true,
      pending: false,
    });
  });

  it("pending ends without a moment when the boost has a refund", async () => {
    const runtime = stubRuntime(null);
    runtime.decide.mockImplementation((...args) =>
      args[3] ? "completed" : null,
    );
    const { result } = renderHook(
      () => useOrderMoment(detail("package", "completed"), [], ready),
      { wrapper: withRuntime(runtime) },
    );
    expect(result.current.pending).toBe(true);
    await act(async () => {
      reads[0]?.resolve({ transfers: [{ id: "refund-1" }] });
      reads[1]?.resolve({ cases: [] });
      await Promise.resolve();
    });
    expect(result.current).toMatchObject({
      kind: null,
      play: false,
      pending: false,
    });
  });

  describe("round 8 (uxpro N-1): undecided completed boost", () => {
    const completed = (minutesAgo: number) => ({
      ...detail("package", "completed"),
      order: {
        ...detail("package", "completed").order,
        updated_at: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
      },
    });
    const gated = () => {
      const runtime = stubRuntime(null);
      runtime.decide.mockImplementation((...args) =>
        args[1] && args[3] ? "completed" : null,
      );
      return runtime;
    };

    it("is pending while its activity is still loading", () => {
      const { result } = renderHook(
        () => useOrderMoment(completed(30), undefined, ready),
        { wrapper: withRuntime(gated()) },
      );
      expect(result.current).toMatchObject({ kind: null, pending: true });
    });

    it("is not held after a failed activity read", () => {
      const { result } = renderHook(
        () => useOrderMoment(completed(30), null, ready),
        { wrapper: withRuntime(gated()) },
      );
      expect(result.current.pending).toBe(false);
    });

    it("is never held when it was last updated outside the window", () => {
      const { result } = renderHook(
        () => useOrderMoment(completed(25 * 60), undefined, ready),
        { wrapper: withRuntime(gated()) },
      );
      expect(result.current.pending).toBe(false);
    });

    it("is never held when this browser already played it", () => {
      const runtime = gated();
      runtime.played.mockReturnValue(true);
      const { result } = renderHook(
        () => useOrderMoment(completed(30), undefined, ready),
        { wrapper: withRuntime(runtime) },
      );
      expect(result.current.pending).toBe(false);
    });

    it("stays pending through the refund read, then plays", async () => {
      const runtime = gated();
      const { result, rerender } = renderHook(
        ({ events }: { events: [] | undefined }) =>
          useOrderMoment(completed(30), events, ready),
        {
          wrapper: withRuntime(runtime),
          initialProps: { events: undefined as [] | undefined },
        },
      );
      expect(result.current.pending).toBe(true);
      rerender({ events: [] });
      expect(result.current.pending).toBe(true);
      await act(async () => {
        reads[0]?.resolve({ transfers: [] });
        reads[1]?.resolve({ cases: [] });
        await Promise.resolve();
      });
      expect(result.current).toMatchObject({
        kind: "completed",
        play: true,
        pending: false,
      });
    });
  });

  it("an already played completed boost is never pending", () => {
    const runtime = stubRuntime(null, true);
    runtime.decide.mockImplementation((...args) =>
      args[3] ? "completed" : null,
    );
    const { result } = renderHook(
      () => useOrderMoment(detail("package", "completed"), [], ready),
      { wrapper: withRuntime(runtime) },
    );
    expect(result.current.pending).toBe(false);
  });

  it("payment is never pending (it is decided only on loaded receipts)", () => {
    const runtime = stubRuntime("payment");
    const { result } = renderHook(
      () => useOrderMoment(detail("package", "queued"), [], ready),
      { wrapper: withRuntime(runtime) },
    );
    expect(result.current).toMatchObject({
      kind: "payment",
      play: true,
      pending: false,
    });
    expect(reads).toHaveLength(0);
  });

  it("keeps the moment for the page view when a re-read drops it", async () => {
    const runtime = stubRuntime("payment");
    const view = render(<Card order={detail("package", "queued")} />, {
      wrapper: withRuntime(runtime),
    });
    await flush();
    runtime.decide.mockReturnValue(null);
    view.rerender(<Card order={detail("package", "queued")} />);
    await flush();
    const card = view.getByTestId("card");
    expect(card.dataset.moment).toBe("payment");
    expect(card.hasAttribute("data-moment-play")).toBe(true);
  });

  it("without IntersectionObserver shows the end state and writes no flag", async () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const runtime = stubRuntime("payment");
    const view = render(<Card order={detail("package", "queued")} />, {
      wrapper: withRuntime(runtime),
    });
    await flush();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(view.getByTestId("card").hasAttribute("data-moment-seen")).toBe(
      true,
    );
    expect(runtime.markPlayed).not.toHaveBeenCalled();
  });

  it("reads the duration from the motion token, falling back to it", () => {
    const element = document.createElement("div");
    expect(momentDurationMs(element, "payment")).toBe(320);
    expect(momentDurationMs(element, "completed")).toBe(600);
    const tokens = new Map<string, string>();
    vi.spyOn(window, "getComputedStyle").mockImplementation(
      () =>
        ({
          getPropertyValue: (name: string) => tokens.get(name) ?? "",
        }) as CSSStyleDeclaration,
    );
    // Reduced motion: the tokens are 0.01 ms, so the flag is written at once.
    tokens.set("--dur-value", " 0.01ms");
    expect(momentDurationMs(element, "payment")).toBe(0.01);
    tokens.set("--dur-fill", "0.6s");
    expect(momentDurationMs(element, "completed")).toBe(600);
    tokens.set("--dur-fill", "fast");
    expect(momentDurationMs(element, "completed")).toBe(600);
  });
});

/* ── The runtime ───────────────────────────────────────────────────────── */

const hex = (bytes: Uint8Array) =>
  [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");

describe("round 12, L5 (threejs F2): the area above a fixed bottom bar", () => {
  const box = (top: number, height: number) =>
    ({
      top,
      bottom: top + height,
      height,
      left: 0,
      right: 390,
      width: 390,
      x: 0,
      y: top,
      toJSON: () => ({}),
    }) as DOMRect;
  /** The phone tab bar as the shell renders it below 768: fixed, at the
   * bottom of an 844 px viewport, 65 px tall (bar at y = 779). */
  function Page({ order, fixed }: { order: Detail; fixed: boolean }) {
    return (
      <>
        <Card order={order} />
        <nav
          className="workspace-nav"
          data-testid="bar"
          style={{ position: fixed ? "fixed" : "static" }}
        />
      </>
    );
  }
  beforeEach(() => {
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(844);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.testid === "bar" ? box(779, 65) : box(0, 0);
      },
    );
  });

  it("at 390, behind the tab bar: no play and no flag; mid-screen: plays once", async () => {
    const runtime = stubRuntime("payment");
    const view = render(
      <Page order={detail("package", "queued")} fixed={true} />,
      { wrapper: withRuntime(runtime) },
    );
    await flush();
    const card = view.getByTestId("card");
    const paid = view.getByTestId("paid");
    // The inset is read from the bar's layout, not hard-coded.
    expect(observers.at(-1)?.options?.rootMargin).toBe("0px 0px -65px 0px");

    // Threejs F2's repro: the "Paid" step's top at y = 790, under the bar.
    reportAt(paid, 790, 40);
    expect(card.hasAttribute("data-moment-seen")).toBe(false);
    act(() => {
      vi.advanceTimersByTime(2500);
    });
    expect(runtime.markPlayed).not.toHaveBeenCalled();

    // Half above the bar is still not half seen; mid-screen it plays.
    reportAt(paid, 769, 40);
    expect(card.hasAttribute("data-moment-seen")).toBe(false);
    reportAt(paid, 400, 40);
    expect(card.hasAttribute("data-moment-seen")).toBe(true);
    act(() => {
      vi.advanceTimersByTime(320);
    });
    expect(runtime.markPlayed).toHaveBeenCalledTimes(1);
    expect(runtime.markPlayed).toHaveBeenCalledWith("order-1", "payment");
    reportAt(paid, 790, 40);
    reportAt(paid, 400, 40);
    act(() => {
      vi.advanceTimersByTime(2500);
    });
    expect(runtime.markPlayed).toHaveBeenCalledTimes(1);
  });

  it("desktop and tablet (no fixed bar): no inset, the whole viewport counts as before", async () => {
    const runtime = stubRuntime("payment");
    const view = render(
      <Page order={detail("package", "queued")} fixed={false} />,
      { wrapper: withRuntime(runtime) },
    );
    await flush();
    expect(observers.at(-1)?.options?.rootMargin).toBe("0px 0px 0px 0px");
    reportAt(view.getByTestId("paid"), 790, 40);
    expect(view.getByTestId("card").hasAttribute("data-moment-seen")).toBe(
      true,
    );
    act(() => {
      vi.advanceTimersByTime(320);
    });
    expect(runtime.markPlayed).toHaveBeenCalledTimes(1);
  });

  it("re-reads the inset on resize: the bar going away reconnects without it", async () => {
    const runtime = stubRuntime("payment");
    const view = render(
      <Page order={detail("package", "queued")} fixed={true} />,
      { wrapper: withRuntime(runtime) },
    );
    await flush();
    const first = observers.at(-1);
    expect(first?.options?.rootMargin).toBe("0px 0px -65px 0px");
    // Rotated past 768: the shell's bar is no longer fixed.
    view.getByTestId("bar").style.position = "static";
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(first?.disconnected).toBe(true);
    expect(observers.at(-1)?.options?.rootMargin).toBe("0px 0px 0px 0px");
    expect(observers.at(-1)?.targets).toEqual([view.getByTestId("paid")]);
    // An unchanged inset keeps the same observer.
    const count = observers.length;
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(observers).toHaveLength(count);
  });
});

describe("synchronous flag key", () => {
  it("is SHA-256 (FIPS 180-4 test vectors)", () => {
    const encode = (text: string) => new TextEncoder().encode(text);
    expect(hex(sha256(encode("")))).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
    expect(hex(sha256(encode("abc")))).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
    expect(
      hex(
        sha256(
          encode("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"),
        ),
      ),
    ).toBe("248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1");
  });

  it("matches crypto.subtle across lengths and block boundaries", async () => {
    for (const size of [1, 54, 55, 56, 63, 64, 65, 119, 120, 200]) {
      const bytes = new Uint8Array(size).map((_, index) => (index * 37) % 256);
      const expected = new Uint8Array(
        await crypto.subtle.digest("SHA-256", bytes),
      );
      expect(hex(sha256(bytes))).toBe(hex(expected));
    }
  });

  it("gives the old region's keys for real order ids", async () => {
    const { momentFlagKey } = await import("../scenes/moment-state");
    for (const id of [
      "a211eed5-0de7-4000-8000-000000000005",
      "f188c5f3-0de7-4000-8000-000000000007",
    ])
      for (const kind of ["payment", "completed"] as const)
        expect(orderMomentFlagKey(id, kind)).toBe(
          await momentFlagKey(id, kind),
        );
  });
});

describe("order moment runtime", () => {
  it("D9: only boosts get the completed moment; the request moment is retired", () => {
    expect(orderMomentKind("completed", "custom")).toBe("completed");
    expect(orderMomentKind("completed", "package")).toBe("completed");
    expect(orderMomentKind("completed", "shop")).toBeNull();
    expect(orderMomentKind("completed", "account")).toBeNull();
    expect(orderMomentKind("request", "custom")).toBeNull();
    expect(orderMomentKind(undefined, "custom")).toBeNull();
    for (const kind of ["custom", "package", "shop", "account"])
      expect(orderMomentKind("payment", kind)).toBe("payment");
  });

  it("keeps the old flag keys, so a moment already played stays played", async () => {
    const { momentFlagKey } = await import("../scenes/moment-state");
    const stored = new Map<string, string>();
    const store = {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => {
        stored.set(key, value);
      },
    };
    const runtime = createOrderMomentRuntime(() => store);
    expect(runtime.played("order-1", "payment")).toBe(false);
    runtime.markPlayed("order-1", "payment");
    // The key crypto.subtle derives for the old moment region.
    expect(stored.get(await momentFlagKey("order-1", "payment"))).toBe("1");
    expect(runtime.played("order-1", "payment")).toBe(true);
    expect(runtime.played("order-1", "completed")).toBe(false);
    // No order id is stored in clear.
    for (const key of stored.keys()) expect(key).not.toContain("order-1");
  });

  it("fails closed: no store or a throwing store counts as played", () => {
    expect(
      createOrderMomentRuntime(() => null).played("order-1", "payment"),
    ).toBe(true);
    const throwing = createOrderMomentRuntime(() => ({
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    }));
    expect(throwing.played("order-1", "payment")).toBe(true);
    expect(() => {
      throwing.markPlayed("order-1", "payment");
    }).not.toThrow();
  });

  it("decides on the server record: no completed fill for a shop order", () => {
    const runtime = createOrderMomentRuntime(() => null);
    const now = Date.parse("2026-11-20T12:00:00Z");
    const events = [
      { action: "approve_completion", created_at: "2026-11-20T11:00:00Z" },
    ];
    const shop = {
      order: {
        id: "order-2",
        version: 1,
        kind: "shop",
        state: "completed",
        created_at: "2026-11-20T09:00:00Z",
        shop_resolution: "completed",
        shop_refund: { status: "none" },
      },
      contract: { id: "c", payment_state: "settled" },
    } as unknown as Detail;
    const pack = {
      ...shop,
      order: { ...shop.order, kind: "package", shop_resolution: undefined },
    } as unknown as Detail;
    expect(runtime.decide(shop, events as never, ready, false, now)).toBeNull();
    // A boost needs its refunds and cases read and empty (D-3D-4).
    expect(runtime.decide(pack, events as never, ready, false, now)).toBeNull();
    expect(runtime.decide(pack, events as never, ready, true, now)).toBe(
      "completed",
    );
  });
});
