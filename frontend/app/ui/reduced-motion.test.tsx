import { readFileSync } from "node:fs";
import { act, render, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MotionRoot } from "./foundation";
import { useMotionPreference } from "./motion";
import {
  motionSettingKey,
  setMotionSetting,
  useMotionSetting,
} from "./reduced-motion";

// A controllable prefers-reduced-motion media query.
let deviceReduces = false;
const mediaListeners = new Set<() => void>();
function setDevice(reduce: boolean) {
  deviceReduces = reduce;
  act(() => {
    for (const listener of mediaListeners) listener();
  });
}

beforeEach(() => {
  deviceReduces = false;
  mediaListeners.clear();
  window.localStorage.clear();
  delete document.documentElement.dataset.motion;
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return query.includes("reduce") && deviceReduces;
    },
    media: query,
    addEventListener: (_: string, listener: () => void) => {
      mediaListeners.add(listener);
    },
    removeEventListener: (_: string, listener: () => void) => {
      mediaListeners.delete(listener);
    },
  }));
});
afterEach(() => {
  act(() => {
    setMotionSetting("device");
  });
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const motion = () => document.documentElement.dataset.motion;

describe("motion setting (I-4, P-7)", () => {
  it("defaults to following the device", () => {
    const { result } = renderHook(() => useMotionSetting());
    expect(result.current).toBe("device");
    render(<MotionRoot />);
    expect(motion()).toBeUndefined();
  });

  it('"Reduce motion" reduces at once and is saved', () => {
    render(<MotionRoot />);
    const { result } = renderHook(() => useMotionSetting());
    act(() => {
      setMotionSetting("reduce");
    });
    expect(result.current).toBe("reduce");
    expect(motion()).toBe("reduce");
    expect(window.localStorage.getItem(motionSettingKey)).toBe("reduce");
    act(() => {
      setMotionSetting("device");
    });
    expect(motion()).toBeUndefined();
    expect(window.localStorage.getItem(motionSettingKey)).toBeNull();
  });

  it('tells CSS about a saved "Animated scenes: Off", and never reduces motion for it (#963)', () => {
    const { unmount } = render(<MotionRoot scenesOff={() => false} />);
    expect(document.documentElement.dataset["scenes"]).toBeUndefined();
    unmount();
    render(<MotionRoot scenesOff={() => true} />);
    expect(document.documentElement.dataset["scenes"]).toBe("off");
    expect(motion()).toBeUndefined();
    delete document.documentElement.dataset["scenes"];
    // The loading sweep rests with it, as with reduced motion.
    expect(readFileSync("app/ui/primitives/badge.css", "utf8")).toMatch(
      /:where\(html\[data-motion="reduce"\]\) \.skeleton,\s*:where\(html\[data-scenes="off"\]\) \.skeleton \{\s*animation: none;/,
    );
  });

  it("never overrides a device reduce request", () => {
    deviceReduces = true;
    render(<MotionRoot />);
    expect(motion()).toBe("reduce");
    act(() => {
      setMotionSetting("device");
    });
    expect(motion()).toBe("reduce");
    // The device turning reduce off leaves only the setting to decide.
    act(() => {
      setMotionSetting("reduce");
    });
    setDevice(false);
    expect(motion()).toBe("reduce");
    act(() => {
      setMotionSetting("device");
    });
    expect(motion()).toBeUndefined();
  });

  it("follows the device live", () => {
    render(<MotionRoot />);
    setDevice(true);
    expect(motion()).toBe("reduce");
    setDevice(false);
    expect(motion()).toBeUndefined();
  });

  it("a saved setting applies from the first effect", () => {
    window.localStorage.setItem(motionSettingKey, "reduce");
    render(<MotionRoot />);
    expect(motion()).toBe("reduce");
  });

  it("another tab's change applies here", () => {
    render(<MotionRoot />);
    const { result } = renderHook(() => useMotionSetting());
    window.localStorage.setItem(motionSettingKey, "reduce");
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", { key: motionSettingKey }),
      );
    });
    expect(result.current).toBe("reduce");
    expect(motion()).toBe("reduce");
  });

  it("a refused write still applies for this page view", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    render(<MotionRoot />);
    act(() => {
      setMotionSetting("reduce");
    });
    expect(motion()).toBe("reduce");
  });

  it("an unreadable store counts as following the device", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const { result } = renderHook(() => useMotionSetting());
    expect(result.current).toBe("device");
  });

  it("useMotionPreference reports the device first, then the setting", () => {
    const { result } = renderHook(() => useMotionPreference());
    expect(result.current).toBe("system-full");
    act(() => {
      setMotionSetting("reduce");
    });
    expect(result.current).toBe("setting-reduced");
    setDevice(true);
    expect(result.current).toBe("system-reduced");
  });
});
