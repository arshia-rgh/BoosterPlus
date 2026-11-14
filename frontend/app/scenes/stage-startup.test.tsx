import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A live tier, so the stage would start a host when nothing cancels it.
const gate = vi.hoisted(() => ({ tier: "light" }));
vi.mock("./gate", () => ({
  useSceneState: () => ({ tier: gate.tier, minimal: false, paused: false }),
  setPaused: () => undefined,
}));
// Evaluating the host module is what pulls Three.js in: count evaluations.
const host = vi.hoisted(() => ({ imported: 0, registered: 0 }));
vi.mock("./host", () => {
  host.imported += 1;
  return {
    registerStage: () => {
      host.registered += 1;
      return {
        update: () => undefined,
        skip: () => undefined,
        unregister: () => undefined,
      };
    },
  };
});

const { Stage } = await import("./stage");
const model = { type: "item" as const, crystals: 3 as const, turn: 0 };

async function flush(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

let before = 0;
beforeEach(() => {
  vi.useFakeTimers();
  gate.tier = "light";
  before = host.registered;
  // A surface entrance still running: the stage waits for it (≤ 1.5 s)
  // before requesting the host, which is the window cancellation must use.
  Element.prototype.getAnimations = () =>
    [{ finished: new Promise(() => undefined) }] as unknown as Animation[];
});
afterEach(() => {
  vi.useRealTimers();
});

describe("stage startup (§14.3): nothing imports Three.js after cancellation", () => {
  it("unmounted before the host is requested: no import", async () => {
    const view = render(<Stage kind="item" model={model} poster={<span />} />);
    // Idle fallback (200 ms) passed; the entrance wait (≤ 1.5 s) is running.
    await flush(250);
    view.unmount();
    await flush(2000);
    expect(host.registered - before).toBe(0);
    expect(host.imported).toBe(0);
  });
  it("model gone or tier now static before the request: no import", async () => {
    const view = render(<Stage kind="item" model={model} poster={<span />} />);
    await flush(250);
    view.rerender(<Stage kind="item" model={null} poster={<span />} />);
    await flush(2000);
    gate.tier = "light";
    const second = render(
      <Stage kind="item" model={model} poster={<span />} />,
    );
    await flush(250);
    gate.tier = "static";
    second.rerender(
      <Stage kind="item" model={{ ...model }} poster={<span />} />,
    );
    await flush(2000);
    expect(host.registered - before).toBe(0);
    expect(host.imported).toBe(0);
    view.unmount();
    second.unmount();
  });
  it("control: an eligible stage does import and register", async () => {
    const view = render(<Stage kind="item" model={model} poster={<span />} />);
    await flush(2000);
    expect(host.imported).toBe(1);
    expect(host.registered - before).toBe(1);
    view.unmount();
  });
});
