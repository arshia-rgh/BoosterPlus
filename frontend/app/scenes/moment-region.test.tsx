import { StrictMode, useEffect } from "react";
import { act, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The live tier in these tests; the host is replaced so no WebGL is needed.
const registered: { model: unknown }[] = [];
// Runs once from the stage's first passive effect, which React flushes before
// the region's own passive effects: a tab hidden in that gap.
let atFirstEffect: (() => void) | null = null;
const scenes = vi.hoisted(() => ({ tier: "light" }));
vi.mock("./gate", () => ({
  useSceneState: () => ({ tier: scenes.tier, minimal: false, paused: false }),
  setPaused: () => undefined,
}));
// These tests run with scene posters, as every build does; the poster-free
// path of the unit test runner is covered in moment-region.release.test.
vi.mock("./poster", async (load) => ({
  ...(await load<typeof import("./poster")>()),
  previewPosters: true,
}));
vi.mock("./stage", () => ({
  Stage: ({
    model,
    poster,
  }: {
    model: { kind: string; final: boolean } | null;
    poster: React.ReactNode;
  }) => {
    registered.push({ model });
    useEffect(() => {
      const run = atFirstEffect;
      atFirstEffect = null;
      run?.();
    }, []);
    return (
      <div data-testid="moment-stage" data-kind={model?.kind}>
        {poster}
      </div>
    );
  },
}));

const { MomentRegion, momentPosterName } = await import("./moment-region");
const scene = {
  variant: "mlbb" as const,
  object: "token" as const,
  target: "legend" as const,
  plate: "/plate.avif",
  atlas: "/atlas.webp",
};
const payment = {
  kind: "payment" as const,
  recordTime: "2026-11-13T11:00:00Z",
};

function region(decision: typeof payment | null, orderId = "order-a") {
  return (
    <section>
      <p className="text">Paid.</p>
      <MomentRegion
        orderId={orderId}
        kind="payment"
        decision={decision}
        scene={scene}
        focusTarget={() => document.querySelector(".text")}
      />
    </section>
  );
}

// The played flag is claimed through crypto.subtle, which is asynchronous
// and slower under a loaded full run than one timer tick. settle() waits for
// every digest started so far, so a claim never lands after its test (in the
// next test's storage) and a negative assertion never runs before it.
const digests: Promise<unknown>[] = [];

async function settle() {
  await act(async () => {
    while (digests.length) await Promise.allSettled(digests.splice(0));
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(() => {
  scenes.tier = "light";
  window.localStorage.clear();
  registered.length = 0;
  digests.length = 0;
  atFirstEffect = null;
  const digest = crypto.subtle.digest.bind(crypto.subtle);
  vi.spyOn(crypto.subtle, "digest").mockImplementation((...args) => {
    const result = digest(...args);
    digests.push(result);
    return result;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("MomentRegion", () => {
  it("plays on the first observation, also under Strict Mode's double mount", async () => {
    const view = render(<StrictMode>{region(payment, "strict")}</StrictMode>);
    await settle();
    expect(view.getAllByTestId("moment-stage")).toHaveLength(1);
    expect(window.localStorage.length).toBe(1);
  });
  it("polling re-renders keep the one region; a remount or refresh renders nothing", async () => {
    const first = render(region(payment, "poll"));
    await settle();
    first.rerender(region({ ...payment }, "poll"));
    await settle();
    expect(first.getAllByTestId("moment-stage")).toHaveLength(1);
    first.unmount();
    // Refresh, Back or a section change: a new mount finds the flag.
    const again = render(region(payment, "poll"));
    await settle();
    expect(again.queryByTestId("moment-stage")).toBeNull();
  });
  it("is removed at once when the state moves on and does not come back", async () => {
    const view = render(region(payment, "moves"));
    await settle();
    expect(view.getByTestId("moment-stage")).toBeTruthy();
    view.rerender(region(null, "moves"));
    expect(view.queryByTestId("moment-stage")).toBeNull();
    view.rerender(region(payment, "moves"));
    await settle();
    expect(view.queryByTestId("moment-stage")).toBeNull();
  });
  it("renders nothing for another block's kind or no decision", async () => {
    const view = render(
      region(
        { kind: "request", recordTime: payment.recordTime } as never,
        "other",
      ),
    );
    await settle();
    expect(view.queryByTestId("moment-stage")).toBeNull();
    expect(window.localStorage.length).toBe(0);
  });
  it("fails closed when storage throws", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const view = render(region(payment, "blocked"));
    await settle();
    expect(view.queryByTestId("moment-stage")).toBeNull();
  });
  it("passes only presentation data to the scene, and Escape asks for the final frame", async () => {
    const view = render(region(payment, "escape"));
    await settle();
    const model = registered.at(-1)?.model as Record<string, unknown>;
    expect(Object.keys(model).sort()).toEqual(
      [
        "atlas",
        "final",
        "kind",
        "object",
        "plate",
        "target",
        "type",
        "variant",
      ].sort(),
    );
    expect(JSON.stringify(model)).not.toContain("escape");
    expect(model.final).toBe(false);
    const text = view.container.querySelector(".text");
    act(() => {
      text?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    expect((registered.at(-1)?.model as { final: boolean }).final).toBe(true);
  });
  it("Static tier: the matching final-frame poster, no scene model and so no Skip", async () => {
    scenes.tier = "static";
    const view = render(region(payment, "static"));
    await settle();
    expect(registered.at(-1)?.model).toBeNull();
    const sources = [...view.container.querySelectorAll("source")].map(
      (source) => source.getAttribute("srcset") ?? "",
    );
    expect(sources.join(" ")).toContain(
      "/artwork/scenes/posters/moment-payment-mlbb-token-legend-wide-1200.avif",
    );
    expect(sources.join(" ")).toContain(
      "moment-payment-mlbb-token-legend-narrow-480.avif",
    );
    expect(view.container.querySelector("img")?.getAttribute("alt")).toBe("");
    expect(view.queryByText("Skip animation")).toBeNull();
  });
  it("names posters by kind, variant, object and target", () => {
    expect(momentPosterName("request", scene)).toBe("moment-request");
    expect(momentPosterName("payment", scene)).toBe(
      "moment-payment-mlbb-token-legend",
    );
    expect(momentPosterName("completed", { ...scene, object: "empty" })).toBe(
      "moment-completed-mlbb-empty",
    );
    expect(
      momentPosterName("payment", {
        ...scene,
        variant: "neutral",
        object: "frame",
      }),
    ).toBe("moment-payment-neutral-frame");
    // Accounts have no completed moment, so no poster either.
    expect(
      momentPosterName("completed", { ...scene, object: "frame" }),
    ).toBeNull();
  });
  it("a hidden tab ends a playing moment on its final frame (§10.4)", async () => {
    render(region(payment, "hidden"));
    // The played flag is claimed through crypto.subtle (async): wait for the
    // registration itself, not a single tick.
    await waitFor(() => {
      expect(registered.length).toBeGreaterThan(0);
    });
    expect((registered.at(-1)?.model as { final: boolean }).final).toBe(false);
    const state = vi.spyOn(document, "visibilityState", "get");
    state.mockReturnValue("hidden");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect((registered.at(-1)?.model as { final: boolean }).final).toBe(true);
    // Coming back never restarts it.
    state.mockReturnValue("visible");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect((registered.at(-1)?.model as { final: boolean }).final).toBe(true);
  });
  it("a tab hidden as the moment appears still ends it (§10.4)", async () => {
    // The listener is attached at commit, so a hide before passive effects
    // flush (a loaded test run, or a fast tab switch) is not missed.
    const state = vi.spyOn(document, "visibilityState", "get");
    atFirstEffect = () => {
      state.mockReturnValue("hidden");
      document.dispatchEvent(new Event("visibilitychange"));
    };
    render(region(payment, "hidden-at-mount"));
    await waitFor(() => {
      expect((registered.at(-1)?.model as { final: boolean }).final).toBe(true);
    });
  });
});
