import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  createCameoPlayback,
  createPlaybackSlot,
  createSessionGuard,
  type Conditions,
} from "./playback";
const safe: Conditions = {
  visible: true,
  documentVisible: true,
  motionAllowed: true,
  blocked: false,
  ready: true,
  downwardDistance: 200,
};
const make = (session = createSessionGuard(), slot = createPlaybackSlot()) => {
  const port = {
    show: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    stop: vi.fn(),
    speak: vi.fn(),
    stopAudio: vi.fn(),
    changed: vi.fn(),
  };
  return {
    port,
    player: createCameoPlayback(port, session, slot),
    session,
    slot,
  };
};
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  sessionStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
it("arms only after a real downward scroll and visible, loaded, unobstructed stage", () => {
  const { player, port } = make();
  for (const patch of [
    { downwardDistance: 179 },
    { downwardDistance: NaN },
    { visible: false },
    { ready: false },
    { blocked: true },
    { documentVisible: false },
    { motionAllowed: false },
  ])
    player.update({ ...safe, ...patch });
  expect(port.show).not.toHaveBeenCalled();
  player.update(safe);
  expect(port.show).toHaveBeenCalledExactlyOnceWith("enter");
  vi.advanceTimersByTime(8000);
  expect(port.show.mock.calls.flat()).toEqual([
    "enter",
    "anticipate",
    "ability",
    "speak",
    "exit",
  ]);
  expect(port.speak).toHaveBeenCalledOnce();
  expect(player.state).toBe("finished");
  player.update({ ...safe, downwardDistance: 0 });
  player.update(safe);
  expect(port.show).toHaveBeenCalledTimes(5);
});
it("consumes on start across mounts/reload; only explicit replay can restart", () => {
  const first = make(createSessionGuard(sessionStorage));
  first.player.update(safe);
  first.player.dispose();
  const next = make(createSessionGuard(sessionStorage));
  next.player.update(safe);
  expect(next.port.show).not.toHaveBeenCalled();
  expect(next.player.replay()).toBe(true);
  expect(next.player.replay()).toBe(false);
  next.player.dismiss();
  vi.advanceTimersByTime(10000);
  expect(next.port.speak).not.toHaveBeenCalled();
});
it("retains consumption in memory when storage throws; deliberate dismissal consumes before start", () => {
  const session = createSessionGuard({
    getItem: () => {
      throw Error("denied");
    },
    setItem: () => {
      throw Error("denied");
    },
  });
  const first = make(session);
  first.player.dismiss();
  expect(session.consumed()).toBe(true);
  const next = make(session);
  next.player.update(safe);
  expect(next.port.show).not.toHaveBeenCalled();
});
it("pauses the remaining beat and never resumes or repeats a canceled voice", () => {
  const { player, port } = make();
  player.update(safe);
  vi.advanceTimersByTime(2400);
  expect(port.speak).toHaveBeenCalledOnce();
  player.pause();
  vi.advanceTimersByTime(20000);
  expect(player.state).toBe("paused");
  expect(port.show).toHaveBeenLastCalledWith("speak");
  player.resume();
  vi.advanceTimersByTime(2099);
  expect(port.show).toHaveBeenLastCalledWith("speak");
  vi.advanceTimersByTime(1);
  expect(port.show).toHaveBeenLastCalledWith("exit");
  expect(port.speak).toHaveBeenCalledOnce();
});
it.each(["visible", "documentVisible", "motionAllowed", "ready"] as const)(
  "ends and consumes immediately when %s becomes false, including while paused",
  (key) => {
    for (const pause of [false, true]) {
      const { player, port, session } = make();
      player.update(safe);
      if (pause) player.pause();
      player.update({ ...safe, [key]: false });
      expect(player.state).toBe("finished");
      expect(session.consumed()).toBe(true);
      player.update(safe);
      vi.advanceTimersByTime(10000);
      expect(port.speak).not.toHaveBeenCalled();
      expect(port.stopAudio).toHaveBeenCalled();
    }
  },
);
it("does not fly over a newly opened dialog or capture another player's slot", () => {
  const slot = createPlaybackSlot();
  const first = make(createSessionGuard(), slot),
    second = make(createSessionGuard(), slot);
  first.player.update(safe);
  second.player.update(safe);
  expect(second.port.show).not.toHaveBeenCalled();
  second.player.dispose();
  const third = make(createSessionGuard(), slot);
  third.player.update(safe);
  expect(third.port.show).not.toHaveBeenCalled();
  first.player.update({ ...safe, blocked: true });
  third.player.update(safe);
  expect(third.port.show).toHaveBeenCalledExactlyOnceWith("enter");
});
it("disposal cancels pending beats and later callbacks cannot restart playback", () => {
  const { player, port } = make();
  player.update(safe);
  player.dispose();
  player.dispose();
  player.resume();
  player.update(safe);
  player.dismiss();
  expect(player.replay()).toBe(false);
  vi.advanceTimersByTime(10000);
  expect(port.show).toHaveBeenCalledTimes(1);
  expect(port.stop).toHaveBeenCalledOnce();
  expect(port.speak).not.toHaveBeenCalled();
});
