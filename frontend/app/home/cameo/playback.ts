/** Asset-independent choreography. Production mounting waits for qualified media. */
export const beats = [
  { name: "enter", duration: 800 },
  { name: "anticipate", duration: 500 },
  { name: "ability", duration: 900 },
  { name: "speak", duration: 2300 },
  { name: "exit", duration: 3500 },
] as const;
export type Beat = (typeof beats)[number]["name"];
export type PlaybackState = "waiting" | "playing" | "paused" | "finished";
export interface Conditions {
  visible: boolean;
  documentVisible: boolean;
  motionAllowed: boolean;
  blocked: boolean;
  ready: boolean;
  downwardDistance: number;
}
export interface PlaybackPort {
  show: (beat: Beat) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  // Must be immediate and best-effort: never queue a missed line for a later click.
  speak: () => void;
  stopAudio: () => void;
  changed: (state: PlaybackState) => void;
}

/** Share one instance between mounts in a tab; storage denial still retains memory. */
export function createSessionGuard(
  storage?: Pick<Storage, "getItem" | "setItem">,
) {
  const key = "playora.cameo.consumed";
  let consumed = false;
  return {
    consumed() {
      if (consumed) return true;
      try {
        consumed = storage?.getItem(key) === "1";
      } catch {
        // Private browsing/storage restrictions do not reset this tab's memory.
      }
      return consumed;
    },
    consume() {
      consumed = true;
      try {
        storage?.setItem(key, "1");
      } catch {
        // Memory still prevents replay on route return in this tab.
      }
    },
  };
}

/** One owner at a time even if two stages become visible in the same event loop. */
export function createPlaybackSlot() {
  let owner: symbol | undefined;
  return {
    claim(candidate: symbol) {
      if (owner && owner !== candidate) return false;
      owner = candidate;
      return true;
    },
    release(candidate: symbol) {
      if (owner === candidate) owner = undefined;
    },
  };
}

export function createCameoPlayback(
  port: PlaybackPort,
  session: ReturnType<typeof createSessionGuard>,
  slot: ReturnType<typeof createPlaybackSlot>,
) {
  const owner = Symbol("cameo");
  let state: PlaybackState = "waiting";
  let conditions: Conditions | undefined;
  let index = 0;
  let remaining = 0;
  let deadline = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;
  const notify = (next: PlaybackState) => {
    state = next;
    port.changed(next);
  };
  const clear = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  const finish = () => {
    clear();
    port.stopAudio();
    port.stop();
    slot.release(owner);
    notify("finished");
  };
  const safe = () =>
    Boolean(
      conditions?.visible &&
      conditions.documentVisible &&
      conditions.motionAllowed &&
      conditions.ready &&
      !conditions.blocked,
    );
  const schedule = () => {
    deadline = performance.now() + remaining;
    timer = setTimeout(() => {
      timer = undefined;
      if (disposed || state !== "playing") return;
      index += 1;
      present();
    }, remaining);
  };
  const present = () => {
    const beat = beats.at(index);
    if (!beat) {
      finish();
      return;
    }
    port.show(beat.name);
    if (beat.name === "speak") port.speak();
    remaining = beat.duration;
    schedule();
  };
  const start = () => {
    if (disposed || !safe() || !slot.claim(owner)) return false;
    session.consume();
    index = 0;
    notify("playing");
    present();
    return true;
  };
  return {
    get state() {
      return state;
    },
    update(next: Conditions) {
      if (disposed) return;
      conditions = next;
      if ((state === "playing" || state === "paused") && !safe()) {
        finish();
        return;
      }
      if (
        state === "waiting" &&
        Number.isFinite(next.downwardDistance) &&
        next.downwardDistance >= 180 &&
        !session.consumed()
      )
        start();
    },
    pause() {
      if (disposed || state !== "playing") return;
      remaining = Math.max(0, deadline - performance.now());
      clear();
      port.pause();
      port.stopAudio();
      notify("paused");
    },
    resume() {
      if (disposed || state !== "paused" || !safe()) return;
      notify("playing");
      port.resume();
      // Resume visual time only. A canceled spoken line is never restarted.
      schedule();
    },
    dismiss() {
      if (disposed) return;
      session.consume();
      finish();
    },
    replay() {
      if (disposed || state === "playing" || state === "paused") return false;
      return start();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      clear();
      port.stopAudio();
      port.stop();
      slot.release(owner);
    },
  };
}
