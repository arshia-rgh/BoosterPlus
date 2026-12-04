import { describe, expect, it, vi } from "vitest";
import { selectTier, type SceneEnvironment } from "./gate";

const desktop: SceneEnvironment = {
  enabled: true,
  preference: "auto",
  reducedMotion: false,
  saveData: false,
  forcedColors: false,
  webgl2: true,
  deviceMemory: 16,
  cores: 12,
  width: 1440,
  coarse: false,
  cap: undefined,
};

describe("selectTier (threejs-experience-spec §4.2)", () => {
  it("chooses Full on a capable desktop", () => {
    expect(selectTier(desktop)).toEqual({ tier: "full", minimal: false });
  });
  it.each<[string, Partial<SceneEnvironment>]>([
    ["preview closed", { enabled: false }],
    ["Animated scenes: Off", { preference: "off" }],
    ["OS reduced motion", { reducedMotion: true }],
    ["Save-Data", { saveData: true }],
    ["forced colours", { forcedColors: true }],
    ["no WebGL 2", { webgl2: false }],
    ["deviceMemory < 4", { deviceMemory: 2 }],
    ["downgraded to static", { cap: "static" }],
  ])("is Static when %s", (_, change) => {
    expect(selectTier({ ...desktop, ...change }).tier).toBe("static");
  });
  it.each<[string, Partial<SceneEnvironment>]>([
    ["viewport < 1024", { width: 1023 }],
    ["coarse pointer", { coarse: true }],
    ["unknown memory, < 8 cores", { deviceMemory: undefined, cores: 4 }],
    ["4 GB, < 8 cores", { deviceMemory: 4, cores: 6 }],
    ["downgraded to light", { cap: "light" }],
  ])("is Light when %s", (_, change) => {
    expect(selectTier({ ...desktop, ...change }).tier).toBe("light");
  });
  it("keeps Full with unknown memory on 8+ cores", () => {
    expect(
      selectTier({ ...desktop, deviceMemory: undefined, cores: 8 }).tier,
    ).toBe("full");
  });
  it("On overrides reduced motion for scenes only, in minimal mode", () => {
    expect(
      selectTier({ ...desktop, reducedMotion: true, preference: "on" }),
    ).toEqual({
      tier: "full",
      minimal: true,
    });
  });
  it("Off wins over On-style overrides and a downgrade never raises the tier", () => {
    expect(
      selectTier({ ...desktop, preference: "off", reducedMotion: true }).tier,
    ).toBe("static");
    expect(selectTier({ ...desktop, width: 800, cap: "light" }).tier).toBe(
      "light",
    );
  });
});

describe("scene state without Web Storage (WCAG 2.2.2)", () => {
  it("keeps Pause, Off and a downgrade in memory when storage throws", async () => {
    const gate = await import("./gate");
    const get = vi
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new Error("blocked");
      });
    const set = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("blocked");
      });
    try {
      gate.setPaused(true);
      expect(gate.currentSceneState().paused).toBe(true);
      gate.setPreference("off");
      expect(gate.readPreference()).toBe("off");
    } finally {
      get.mockRestore();
      set.mockRestore();
      gate.setPaused(false);
      gate.setPreference("auto");
    }
  });
});
