import { statSync } from "node:fs";
import { act, render, waitFor } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setMotionSetting } from "../ui/reduced-motion";
import { medallionLoader, NotFullTier } from "./medallion-loader";
import { rankFamilies } from "./rank-emblem";
import {
  MedallionContext,
  MedallionSlot,
  type MedallionModule,
} from "./medallion-slot";

// The scene needs WebGL: the component is tested against a recorded stand-in.
const scene = vi.hoisted(() => ({
  attached: [] as string[],
  endpoints: [] as (string | undefined)[],
  boxes: [] as HTMLElement[],
  families: [] as string[],
  initials: [] as (string | undefined)[],
  moments: [] as string[],
  detached: 0,
}));
vi.mock("./medallion-scene", () => ({
  attachMedallion: (
    box: HTMLElement,
    _canvas: HTMLCanvasElement,
    family: string,
    endpoint?: string,
    initial?: string,
  ) => {
    scene.attached.push(family);
    scene.endpoints.push(endpoint);
    scene.boxes.push(box);
    scene.initials.push(initial);
    return {
      setFamily: (next: string) => scene.families.push(next),
      rest: (face: string) => scene.moments.push(`rest ${face}`),
      turn: () => scene.moments.push("turn"),
      detach: () => {
        scene.detached += 1;
      },
    };
  },
  medallionShaderReport: () => [],
  medallionMemory: () => ({ disposed: true }),
  medallionTurns: () => [],
}));
const gate = vi.hoisted(() => ({ tier: "full" }));
vi.mock("../scenes/gate", () => ({
  readEnvironment: () => ({}),
  selectTier: () => ({ tier: gate.tier, minimal: false }),
}));

let deviceReduces = false;
let coarse = false;
let forced = false;
// The window is at least 1024 px wide (round 10, N-2); `setWide` fires the
// query's change listeners.
let wide = true;
const wideListeners = new Set<() => void>();
function setWide(value: boolean) {
  wide = value;
  act(() => {
    for (const listener of wideListeners) listener();
  });
}
// jsdom lays nothing out: each endpoint box reports this size.
let boxSize = 80;
beforeEach(() => {
  deviceReduces = false;
  coarse = false;
  forced = false;
  wide = true;
  wideListeners.clear();
  boxSize = 80;
  gate.tier = "full";
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(0, 0, boxSize, boxSize),
  );
  scene.attached.length = 0;
  scene.endpoints.length = 0;
  scene.boxes.length = 0;
  scene.families.length = 0;
  scene.initials.length = 0;
  scene.moments.length = 0;
  scene.detached = 0;
  window.localStorage.clear();
  vi.stubGlobal("matchMedia", (query: string) => {
    const isWide = query.includes("min-width: 1024px");
    return {
      matches: isWide
        ? wide
        : (query.includes("reduce") && deviceReduces) ||
          (query.includes("coarse") && coarse) ||
          (query.includes("forced-colors") && forced),
      media: query,
      addEventListener: (_type: string, listener: () => void) => {
        if (isWide) wideListeners.add(listener);
      },
      removeEventListener: (_type: string, listener: () => void) => {
        wideListeners.delete(listener);
      },
    };
  });
});
afterEach(() => {
  act(() => {
    setMotionSetting("device");
  });
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function Endpoint({
  load,
  family = "epic",
}: {
  load: (() => Promise<MedallionModule>) | null;
  family?: string;
}) {
  // A stable ref, as RankLadder's useRef boxes are.
  const box = useRef<HTMLSpanElement>(null);
  return (
    <MedallionContext.Provider value={load}>
      <span ref={box} data-testid="box">
        <MedallionSlot endpoint="goal" family={family} box={box} />
      </span>
    </MedallionContext.Provider>
  );
}
const loader = () => import("./medallion");

/** P-3: the rank-up coin in a status card (the moment's region). */
function RankUp({
  load,
  seen = false,
}: {
  load: (() => Promise<MedallionModule>) | null;
  seen?: boolean;
}) {
  const box = useRef<HTMLSpanElement>(null);
  return (
    <MedallionContext.Provider value={load}>
      <section
        data-testid="card"
        data-moment="completed"
        data-moment-seen={seen ? "" : undefined}
      >
        <span ref={box} data-testid="box">
          <MedallionSlot
            endpoint="goal"
            family="mythic"
            box={box}
            turnFrom="epic"
          />
        </span>
      </section>
    </MedallionContext.Provider>
  );
}

describe("rank-up coin (P-3, build 27)", () => {
  it("rests on the starting rank, turns when the card is seen, rests again if it is unseen", async () => {
    const view = render(<RankUp load={loader} />);
    await waitFor(() => {
      expect(scene.attached).toEqual(["mythic"]);
    });
    expect(scene.initials).toEqual(["epic"]);
    const card = view.getByTestId("card");
    await act(async () => {
      card.setAttribute("data-moment-seen", "");
      await Promise.resolve();
    });
    expect(scene.moments).toEqual(["turn"]);
    await act(async () => {
      card.removeAttribute("data-moment-seen");
      await Promise.resolve();
    });
    expect(scene.moments).toEqual(["turn", "rest epic"]);
  });

  it("a card already seen shows the goal still", async () => {
    render(<RankUp load={loader} seen />);
    await waitFor(() => {
      expect(scene.attached).toEqual(["mythic"]);
    });
    expect(scene.initials).toEqual([undefined]);
  });

  it("marks its box loading until the coin draws, and clears it when refused", async () => {
    let refuse = () => {};
    const refused = () =>
      new Promise<MedallionModule>((_resolve, reject) => {
        refuse = () => {
          reject(new NotFullTier());
        };
      });
    const view = render(<RankUp load={refused} />);
    const box = view.getByTestId("box");
    await waitFor(() => {
      expect(box.dataset.medallion).toBe("loading");
    });
    await act(async () => {
      refuse();
      await Promise.resolve();
    });
    expect(box.dataset.medallion).toBeUndefined();
  });

  it("marks nothing below 1024 or for a plain endpoint", async () => {
    wide = false;
    const narrow = render(<RankUp load={() => new Promise(() => {})} />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(narrow.getByTestId("box").dataset.medallion).toBeUndefined();
    narrow.unmount();
    wide = true;
    const plain = render(<Endpoint load={() => new Promise(() => {})} />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(plain.getByTestId("box").dataset.medallion).toBeUndefined();
  });
});

describe("MedallionSlot (I-1, BT-10b)", () => {
  it("renders nothing without a loader (the admin and booster builds)", () => {
    const view = render(<Endpoint load={null} />);
    expect(view.container.querySelector("canvas")).toBeNull();
  });

  it("renders nothing under reduced motion, device or setting", async () => {
    const load = vi.fn(loader);
    deviceReduces = true;
    const first = render(<Endpoint load={load} />);
    first.unmount();
    deviceReduces = false;
    act(() => {
      setMotionSetting("reduce");
    });
    const second = render(<Endpoint load={load} />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(second.container.querySelector("canvas")).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it("loads the medallion and attaches the endpoint on the Full tier", async () => {
    const view = render(<Endpoint load={loader} />);
    // The canvas commits before its attach effect runs: under load the DOM
    // check alone can pass first (20 November, reproduced with four
    // concurrent runs), so wait for the attachment itself.
    await waitFor(() => {
      expect(
        view.container.querySelector("canvas.rank-medallion"),
      ).not.toBeNull();
      expect(scene.attached).toEqual(["epic"]);
    });
    // The scene needs the endpoint to remember its last family (arrivals).
    expect(scene.endpoints).toEqual(["goal"]);
    const canvas = view.container.querySelector("canvas");
    expect(canvas?.getAttribute("aria-hidden")).toBe("true");
    // A rank change turns the same medallion; nothing re-attaches.
    view.rerender(<Endpoint load={loader} family="legend" />);
    expect(scene.families).toContain("legend");
    expect(scene.attached).toEqual(["epic"]);
    view.unmount();
    expect(scene.detached).toBe(1);
  });

  it("detaches below 1024 and re-attaches when wide again (round 10, N-2)", async () => {
    const view = render(<Endpoint load={loader} />);
    await waitFor(() => {
      expect(scene.attached).toEqual(["epic"]);
    });
    setWide(false);
    expect(view.container.querySelector("canvas")).toBeNull();
    expect(scene.detached).toBe(1);
    setWide(true);
    expect(
      view.container.querySelector("canvas.rank-medallion"),
    ).not.toBeNull();
    expect(scene.attached).toEqual(["epic", "epic"]);
  });

  it("attaches at a new stop although the box ref moves in the same commit", async () => {
    // RankLadder's goal box ref moves to another stop's span on a rank
    // change; that span's ref is attached after the slot's layout effects.
    function Ladder({ at }: { at: number }) {
      const goal = useRef<HTMLSpanElement>(null);
      return (
        <MedallionContext.Provider value={loader}>
          {[0, 1].map((index) => (
            <span
              key={index}
              data-testid={`stop-${String(index)}`}
              ref={index === at ? goal : undefined}
            >
              {index === at && (
                <MedallionSlot
                  endpoint="goal"
                  family={index ? "mythic" : "legend"}
                  box={goal}
                />
              )}
            </span>
          ))}
        </MedallionContext.Provider>
      );
    }
    const view = render(<Ladder at={0} />);
    await waitFor(() => {
      expect(scene.attached).toEqual(["legend"]);
    });
    view.rerender(<Ladder at={1} />);
    expect(scene.attached).toEqual(["legend", "mythic"]);
    expect(scene.boxes.at(-1)).toBe(view.getByTestId("stop-1"));
    expect(scene.detached).toBe(1);
  });

  it("holds no canvas while its box is not displayed", async () => {
    boxSize = 0;
    const view = render(<Endpoint load={loader} />);
    await act(async () => {
      await loader();
    });
    expect(view.container.querySelector("canvas")).toBeNull();
    expect(scene.attached).toEqual([]);
  });

  it("keeps the 2D emblem when the loader refuses", async () => {
    const load = vi.fn(() => Promise.reject(new NotFullTier()));
    const view = render(<Endpoint load={load} />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(load).toHaveBeenCalledTimes(1);
    expect(view.container.querySelector("canvas")).toBeNull();
    expect(scene.attached).toEqual([]);
  });
});

describe("medallionLoader (BT-10b step 2)", () => {
  function imports() {
    const module = { Medallion: () => null } as MedallionModule;
    return {
      gate: vi.fn(() => import("../scenes/gate")),
      medallion: vi.fn(() => Promise.resolve(module)),
      module,
    };
  }
  function setWidth(width: number) {
    vi.spyOn(window, "innerWidth", "get").mockReturnValue(width);
  }

  it("waits for the page's load event and an idle moment", async () => {
    setWidth(1440);
    vi.spyOn(document, "readyState", "get").mockReturnValue("loading");
    const idle = vi.fn((callback: () => void) => {
      callback();
      return 1;
    });
    vi.stubGlobal("requestIdleCallback", idle);
    const deps = imports();
    const load = medallionLoader(deps);
    const result = load();
    await Promise.resolve();
    expect(idle).not.toHaveBeenCalled();
    expect(deps.gate).not.toHaveBeenCalled();
    window.dispatchEvent(new Event("load"));
    await expect(result).resolves.toBe(deps.module);
    expect(idle).toHaveBeenCalledTimes(1);
    expect(deps.medallion).toHaveBeenCalledTimes(1);
  });

  it("downloads nothing below 1024 or on a coarse pointer", async () => {
    for (const [width, touch] of [
      [1023, false],
      [390, false],
      [1440, true],
    ] as const) {
      setWidth(width);
      coarse = touch;
      const deps = imports();
      await expect(medallionLoader(deps)()).rejects.toBeInstanceOf(NotFullTier);
      expect(deps.gate).not.toHaveBeenCalled();
      expect(deps.medallion).not.toHaveBeenCalled();
    }
  });

  it("downloads nothing with Save-Data, forced colours or under 4 GB (round 10, N-3)", async () => {
    setWidth(1440);
    const cases: [string, () => void, () => void][] = [
      [
        "save-data",
        () => {
          Object.defineProperty(navigator, "connection", {
            value: { saveData: true },
            configurable: true,
          });
        },
        () => {
          Reflect.deleteProperty(navigator, "connection");
        },
      ],
      [
        "forced-colors",
        () => {
          forced = true;
        },
        () => {
          forced = false;
        },
      ],
      [
        "memory",
        () => {
          Object.defineProperty(navigator, "deviceMemory", {
            value: 2,
            configurable: true,
          });
        },
        () => {
          Reflect.deleteProperty(navigator, "deviceMemory");
        },
      ],
    ];
    for (const [, set, reset] of cases) {
      set();
      const deps = imports();
      await expect(medallionLoader(deps)()).rejects.toBeInstanceOf(NotFullTier);
      expect(deps.gate).not.toHaveBeenCalled();
      expect(deps.medallion).not.toHaveBeenCalled();
      reset();
    }
  });

  it("loads the medallion chunk on the Full tier only", async () => {
    setWidth(1440);
    for (const tier of ["light", "static"]) {
      gate.tier = tier;
      const deps = imports();
      await expect(medallionLoader(deps)()).rejects.toBeInstanceOf(NotFullTier);
      expect(deps.gate).toHaveBeenCalledTimes(1);
      expect(deps.medallion).not.toHaveBeenCalled();
    }
    gate.tier = "full";
    const deps = imports();
    const load = medallionLoader(deps);
    await expect(load()).resolves.toBe(deps.module);
    // One decision and one download per document.
    await load();
    expect(deps.gate).toHaveBeenCalledTimes(1);
    expect(deps.medallion).toHaveBeenCalledTimes(1);
  });
});

describe("medallion scene helpers", () => {
  it("maps each family to its sprite cell, left to right", async () => {
    const { faceCell, faceFile } =
      await vi.importActual<typeof import("./medallion-scene")>(
        "./medallion-scene",
      );
    expect(faceCell("warrior")).toEqual({ offset: 0 });
    expect(faceCell("epic")).toEqual({ offset: 0.4 });
    expect(faceCell("immortal")).toEqual({ offset: 0.9 });
    expect(faceCell("unknown")).toBeNull();
    // D10 (build 27): each family's 320 px face ships, under 60 KB.
    for (const family of rankFamilies) {
      const file = faceFile(family) ?? "";
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- a fixed repository path from faceFile, in a test
      expect(statSync(`public${file}`).size).toBeLessThan(60_000);
    }
    expect(faceFile("mythic")).toBe(
      "/artwork/mlbb-ranks/face-320-v2-mythic.webp",
    );
    expect(faceFile("unknown")).toBeNull();
  });

  it("an endpoint arriving at a new stop turns from its last family, once", async () => {
    const { arrivalFrom, endpointScope, rememberEndpoint } =
      await vi.importActual<typeof import("./medallion-scene")>(
        "./medallion-scene",
      );
    const ladder = document.createElement("div");
    ladder.className = "rank-ladder";
    const legendBox = document.createElement("span");
    const mythicBox = document.createElement("span");
    ladder.append(legendBox, mythicBox);
    const scope = endpointScope(legendBox);
    expect(scope).toBe(ladder);
    expect(endpointScope(mythicBox)).toBe(ladder);
    // First load: this ladder has no memory, so nothing turns.
    expect(arrivalFrom(scope, "goal", "legend")).toBeNull();
    rememberEndpoint(scope, "goal", "legend");
    // The goal moves Legend → Mythic: it turns from Legend.
    expect(arrivalFrom(scope, "goal", "mythic")).toBe("legend");
    rememberEndpoint(scope, "goal", "mythic");
    // Once arrived it is remembered: re-attaching the same family (a
    // resize, a remount) does not turn again.
    expect(arrivalFrom(scope, "goal", "mythic")).toBeNull();
    // Each endpoint and each ladder keeps its own memory.
    expect(arrivalFrom(scope, "current", "epic")).toBeNull();
    const other = document.createElement("div");
    other.className = "rank-ladder";
    expect(arrivalFrom(other, "goal", "epic")).toBeNull();
    // A box outside any ladder is its own scope.
    const loose = document.createElement("span");
    expect(endpointScope(loose)).toBe(loose);
  });

  it("ends the turn on the last frame within 360 ms (round 11, N-7)", async () => {
    const { turnAngle, turnEnds, turnMs } =
      await vi.importActual<typeof import("./medallion-scene")>(
        "./medallion-scene",
      );
    // 60 Hz: frames at 0, 16.7, ... The frame at 350 ms ends it (the next
    // would land at 366.7 ms), not the one after 360 ms.
    const frame = 1000 / 60;
    const frames = Array.from({ length: 30 }, (_, i) => i * frame);
    const last = frames.find((at) => turnEnds(at, frame));
    expect(last).toBeDefined();
    expect(last).toBeLessThanOrEqual(turnMs);
    expect(last).toBeGreaterThan(turnMs - frame);
    // No visible jump: within 0.01% of the half turn when it ends.
    expect(Math.PI - turnAngle(last ?? 0)).toBeLessThan(Math.PI * 1e-4);
    // 120 Hz and 30 Hz end within 360 ms too.
    for (const hz of [120, 30]) {
      const gap = 1000 / hz;
      const end = Array.from({ length: 200 }, (_, i) => i * gap).find((at) =>
        turnEnds(at, gap),
      );
      expect(end).toBeLessThanOrEqual(turnMs);
    }
    expect(turnEnds(turnMs, frame)).toBe(true);
    expect(turnEnds(0, frame)).toBe(false);
  });

  it("ends within 360 ms when frames jitter (round 11, threejs N-1)", async () => {
    const { turnEnds, turnMs } =
      await vi.importActual<typeof import("./medallion-scene")>(
        "./medallion-scene",
      );
    // The review GPU's trace: gaps alternate between 15.5 and 19 ms. A turn
    // starts mid-frame (its first draw is at attach, the next at the first
    // animation frame), so every start offset is tried. Each pattern's gaps
    // stay within half of the previous gap ([18, 18, 26]: threejs saw one
    // 28 ms gap at 1024); all end ≤ 360 ms on the turn's own clock.
    const patterns = [
      [15.5, 19],
      [18, 18, 26],
      [16.7, 16.7, 22],
      [8.3, 8.3, 11],
      [33.3, 33.3, 44],
    ];
    for (const pattern of patterns)
      for (let offset = 0.5; offset <= 20; offset += 0.5) {
        let at = 0;
        let previous = -(1000 / 60);
        let ended: number | null = null;
        for (let i = 0; i < 200 && ended === null; i += 1) {
          if (turnEnds(at, at - previous)) ended = at;
          previous = at;
          at += i === 0 ? offset : (pattern[i % pattern.length] ?? 0);
        }
        expect(ended).not.toBeNull();
        expect(ended).toBeLessThanOrEqual(turnMs);
      }
  });

  it("draws only dirty or turning endpoints (build 13 redraw)", async () => {
    const { needsFrame } =
      await vi.importActual<typeof import("./medallion-scene")>(
        "./medallion-scene",
      );
    // The unchanged endpoint during the other's turn: drawn once, at rest.
    expect(needsFrame({ dirty: false, turnFrom: null })).toBe(false);
    expect(needsFrame({ dirty: true, turnFrom: null })).toBe(true);
    expect(needsFrame({ dirty: false, turnFrom: 120 })).toBe(true);
  });

  it("turns half a revolution within 360 ms, eased out", async () => {
    const { turnAngle, turnMs } =
      await vi.importActual<typeof import("./medallion-scene")>(
        "./medallion-scene",
      );
    expect(turnMs).toBeLessThanOrEqual(360);
    expect(turnAngle(0)).toBe(0);
    expect(turnAngle(turnMs)).toBe(Math.PI);
    expect(turnAngle(turnMs * 2)).toBe(Math.PI);
    // Eased out: past half-way in angle before half the time.
    expect(turnAngle(turnMs / 2)).toBeGreaterThan(Math.PI / 2);
  });
});
