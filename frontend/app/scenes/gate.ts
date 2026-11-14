import { useSyncExternalStore } from "react";

/**
 * Scene gate (threejs-experience-spec §4.2, §4.4, §14.2). SSR-safe and
 * dependency-free: it lives in route chunks and decides, without loading any
 * Three.js code, which tier the document uses. Static is the server answer and
 * the answer whenever anything is unknown, so the server-rendered posters are
 * always the complete experience.
 */

export type Tier = "static" | "light" | "full";
export type ScenePreference = "auto" | "on" | "off";

export type SceneEnvironment = {
  /** The implementation preview is open (§17.2: `?3d=preview` in a preview build). */
  enabled: boolean;
  preference: ScenePreference;
  reducedMotion: boolean;
  saveData: boolean;
  forcedColors: boolean;
  webgl2: boolean;
  deviceMemory: number | undefined;
  cores: number | undefined;
  width: number;
  coarse: boolean;
  /** Highest tier left after a runtime downgrade this session. */
  cap: Tier | undefined;
};

export type TierChoice = { tier: Tier; minimal: boolean };

const rank: Record<Tier, number> = { static: 0, light: 1, full: 2 };

/** §4.2, as a pure function so every row is testable. */
export function selectTier(env: SceneEnvironment): TierChoice {
  const minimal = env.reducedMotion && env.preference === "on";
  const off =
    !env.enabled ||
    env.preference === "off" ||
    (env.reducedMotion && env.preference !== "on") ||
    env.saveData ||
    env.forcedColors ||
    !env.webgl2 ||
    (env.deviceMemory !== undefined && env.deviceMemory < 4);
  if (off) return { tier: "static", minimal };
  // Unknown memory is not evidence of a capable device.
  const smallDesktop =
    (env.deviceMemory === undefined || env.deviceMemory <= 4) &&
    !((env.cores ?? 0) >= 8);
  let tier: Tier =
    env.width < 1024 || env.coarse || smallDesktop ? "light" : "full";
  // eslint-disable-next-line security/detect-object-injection -- Typed key or numeric index from scene code, never user input.
  if (env.cap && rank[env.cap] < rank[tier]) tier = env.cap;
  return { tier, minimal };
}

/* ── Browser state ─────────────────────────────────────────────────────── */

const preferenceKey = "playora.scenes";
const pausedKey = "playora.scenes.paused";
const capKey = "playora.scenes.cap";
const previewKey = "playora.preview-3d";
const previewBuild =
  import.meta.env.DEV || import.meta.env.VITE_3D_PREVIEW === "1";

function storage(kind: "local" | "session") {
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return undefined;
  }
}
/**
 * In-memory state is the source of truth for this document; storage only
 * mirrors it, best effort. So Pause, Off and a runtime downgrade still apply
 * when storage is blocked or throws (WCAG 2.2.2 must not depend on it).
 */
const memory = new Map<string, string | null>();
function read(kind: "local" | "session", key: string) {
  const id = `${kind}:${key}`;
  if (memory.has(id)) return memory.get(id) ?? null;
  try {
    return storage(kind)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
function write(kind: "local" | "session", key: string, value: string | null) {
  memory.set(`${kind}:${key}`, value);
  try {
    const store = storage(kind);
    if (value === null) store?.removeItem(key);
    else store?.setItem(key, value);
  } catch {
    /* A per-viewer convenience; the page works without it. */
  }
}

/** The preview switch (§17.2), compatible with the preview3d experiment. */
export function previewEnabled() {
  if (!previewBuild || typeof window === "undefined") return false;
  const value = new URLSearchParams(window.location.search).get("3d");
  if (value === "preview") write("session", previewKey, "1");
  if (value === "off") write("session", previewKey, null);
  return read("session", previewKey) === "1" || value === "preview";
}

export function readPreference(): ScenePreference {
  const value = read("local", preferenceKey);
  return value === "on" || value === "off" ? value : "auto";
}

let webgl2Probe: boolean | undefined;
function webgl2() {
  if (webgl2Probe !== undefined) return webgl2Probe;
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2", {
      failIfMajorPerformanceCaveat: true,
    });
    // A software rasterizer is a major performance caveat even when the
    // browser does not report it as one.
    const info = context?.getExtension("WEBGL_debug_renderer_info");
    const renderer = info
      ? String(context?.getParameter(info.UNMASKED_RENDERER_WEBGL) ?? "")
      : "";
    webgl2Probe =
      typeof WebGL2RenderingContext !== "undefined" &&
      !!context &&
      !/swiftshader|llvmpipe|software|softpipe/i.test(renderer);
    context?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webgl2Probe = false;
  }
  return webgl2Probe;
}

type NavigatorHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

function media(query: string) {
  return typeof matchMedia === "function" ? matchMedia(query).matches : true;
}

/** Width is read once per document: a tier never follows window resizes. */
let firstWidth: number | undefined;

export function readEnvironment(): SceneEnvironment {
  const hints = navigator as NavigatorHints;
  firstWidth ??= window.innerWidth;
  const enabled = previewEnabled();
  const cap = read("session", capKey);
  return {
    enabled,
    preference: readPreference(),
    reducedMotion:
      document.documentElement.dataset.motion === "reduce" ||
      media("(prefers-reduced-motion: reduce)"),
    saveData: hints.connection?.saveData === true,
    forcedColors: media("(forced-colors: active)"),
    // Probed only when everything else could allow a live tier.
    webgl2: enabled ? webgl2() : false,
    deviceMemory: hints.deviceMemory,
    cores: navigator.hardwareConcurrency || undefined,
    width: firstWidth,
    coarse: media("(pointer: coarse)"),
    cap: cap === "static" || cap === "light" ? cap : undefined,
  };
}

/* ── Store: tier, minimal mode and pause, shared by every stage ─────────── */

const listeners = new Set<() => void>();
let cached: string | undefined;
function notify() {
  cached = undefined;
  listeners.forEach((listener) => {
    listener();
  });
}

function snapshot() {
  cached ??= (() => {
    const { tier, minimal } = selectTier(readEnvironment());
    return `${tier}:${minimal ? "1" : "0"}:${read("session", pausedKey) === "1" ? "1" : "0"}`;
  })();
  return cached;
}

let mediaBound = false;
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!mediaBound && typeof matchMedia === "function") {
    mediaBound = true;
    for (const query of [
      "(prefers-reduced-motion: reduce)",
      "(forced-colors: active)",
    ]) {
      const media = matchMedia(query);
      // Older engines (and some test doubles) lack addEventListener.
      if (typeof media.addEventListener === "function")
        media.addEventListener("change", notify);
    }
    window.addEventListener("storage", (event) => {
      if (event.key !== preferenceKey) return;
      memory.delete(`local:${preferenceKey}`);
      notify();
    });
  }
  return () => {
    listeners.delete(listener);
  };
}

export type SceneState = TierChoice & { paused: boolean };

function parse(value: string): SceneState {
  const [tier, minimal, paused] = value.split(":");
  return {
    tier: tier === "full" || tier === "light" ? tier : "static",
    minimal: minimal === "1",
    paused: paused === "1",
  };
}

/** Static on the server and during hydration, so markup always matches. */
export function useSceneState(): SceneState {
  return parse(useSyncExternalStore(subscribe, snapshot, () => "static:0:0"));
}

export function currentSceneState(): SceneState {
  return parse(snapshot());
}

export function setPreference(value: ScenePreference) {
  write("local", preferenceKey, value === "auto" ? null : value);
  notify();
}

export function setPaused(paused: boolean) {
  write("session", pausedKey, paused ? "1" : null);
  notify();
}

/** §4.2 runtime downgrade: holds for the rest of the session. */
export function downgradeTo(tier: "light" | "static") {
  const current = read("session", capKey);
  if (current === "static") return;
  write("session", capKey, tier);
  notify();
}

/** Subscribe outside React (the host). */
export function onSceneState(listener: () => void) {
  return subscribe(listener);
}
