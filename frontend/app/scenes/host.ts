import {
  ImageBitmapLoader,
  LinearFilter,
  NeutralToneMapping,
  NoColorSpace,
  SRGBColorSpace,
  Texture,
  WebGLRenderer,
} from "three";
import { currentSceneState, downgradeTo, onSceneState } from "./gate";
import {
  stagePriority,
  type ResourceCache,
  type SceneContext,
  type SceneFactory,
  type SceneInstance,
  type SceneModel,
  type ScrollProbe,
  type StageKind,
  type StageStatus,
} from "./types";

/**
 * Scene host (threejs-experience-spec §4.2–§4.3, §14.2–§14.4): the one
 * WebGLRenderer and canvas of the document. Stages register; the host elects
 * the live stage, re-parents the canvas into it after a valid frame, renders
 * only on demand, stops off-screen and in hidden tabs, measures the first
 * continuous animation for the runtime downgrade, and survives context loss.
 */

export type StageSpec = {
  element: HTMLElement;
  kind: StageKind;
  tier: "light" | "full";
  minimal: boolean;
  load: () => Promise<{ default: SceneFactory }>;
  model: SceneModel;
  select?: ((value: string) => void) | undefined;
  hover?: ((value: string | null) => void) | undefined;
  probe?: ScrollProbe | undefined;
  status: (status: StageStatus) => void;
};

export type StageHandle = {
  update: (model: SceneModel) => void;
  skip: () => void;
  unregister: () => void;
};

type Registration = StageSpec & {
  id: number;
  ratio: number;
  visible: number;
  instance: SceneInstance | null;
  creating: boolean;
  ready: boolean;
  failed: boolean;
  moment: StageStatus["moment"];
  last: string;
};

type Measure = { cpu: number[]; gpu: number[]; raf: number[]; done: boolean };

/** Measurement surface for the preview's scripted runs (§15.3). */
type Stats = {
  tier: string;
  live: string | null;
  frames: { cpu: number; gpu: number | null; raf: number }[];
  startup: Record<string, number>;
  downgrades: string[];
  /** GPU resources this host holds (renderer.info), for lifecycle checks. */
  memory: () => {
    geometries: number;
    textures: number;
    programs: number;
    disposed: boolean;
    held: string[];
  };
};
// The scene instance itself is exposed for debugging on the dev server only.
// The read-only frame and GPU counters (__playoraScenes) are exposed in every
// build: the lifecycle and measurement checks run against the production build.
const exposeInstance = import.meta.env.DEV;

const keepAfterLastStage = 10_000;
const ambientIdle = 20_000;
const ambientInterval = 1000 / 30;

function yieldToMain() {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}

function percentile(values: number[], p: number) {
  const sorted = [...values].sort((a, b) => a - b);
  return (
    sorted.at(Math.min(sorted.length - 1, Math.floor(sorted.length * p))) ?? 0
  );
}

class Cache implements ResourceCache {
  private entries = new Map<
    string,
    { value: unknown; refs: number; dispose: (value: unknown) => void }
  >();
  private loader = new ImageBitmapLoader().setOptions({
    imageOrientation: "flipY",
    premultiplyAlpha: "none",
  });
  acquire<T>(key: string, create: () => T, dispose: (value: T) => void): T {
    const found = this.entries.get(key);
    if (found) {
      found.refs += 1;
      return found.value as T;
    }
    const value = create();
    this.entries.set(key, {
      value,
      refs: 1,
      dispose: dispose as (value: unknown) => void,
    });
    return value;
  }
  release(key: string) {
    const found = this.entries.get(key);
    if (!found) return;
    found.refs -= 1;
    if (found.refs > 0) return;
    this.entries.delete(key);
    found.dispose(found.value);
  }
  texture(url: string, options: { color?: boolean; mipmaps?: boolean } = {}) {
    const key = `tex:${url}`;
    return this.acquire(
      key,
      () =>
        this.loader.loadAsync(url).then((bitmap) => {
          const texture = new Texture(bitmap);
          // Diorama layers are never cloned or re-uploaded (context loss
          // rebuilds the cache): free the decoded copy once it is on the GPU.
          if (url.includes("/layers/"))
            texture.onUpdate = () => {
              texture.onUpdate = null;
              bitmap.close();
            };
          texture.colorSpace =
            options.color === false ? NoColorSpace : SRGBColorSpace;
          // Retina story layers are only ever drawn at about 1:1 or
          // magnified, never far below it: without a mip chain they hold
          // 25% less GPU memory (§15.1).
          if (options.mipmaps === false) {
            texture.generateMipmaps = false;
            texture.minFilter = LinearFilter;
          }
          texture.flipY = false;
          texture.needsUpdate = true;
          return texture;
        }),
      (promise) => {
        void promise.then(
          (texture) => {
            const image: unknown = texture.image;
            texture.dispose();
            if (image instanceof ImageBitmap) image.close();
          },
          () => undefined,
        );
      },
    );
  }
  /** Held resources and their reference counts (lifecycle checks). */
  held() {
    return [...this.entries].map(
      ([key, entry]) => `${key}×${String(entry.refs)}`,
    );
  }
  clear() {
    for (const key of [...this.entries.keys()]) {
      const found = this.entries.get(key);
      if (found) found.refs = 1;
      this.release(key);
    }
  }
}

class Host {
  readonly tier: "light" | "full";
  readonly minimal: boolean;
  private renderer: WebGLRenderer | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private cache = new Cache();
  private regs = new Map<number, Registration>();
  private nextId = 1;
  private live: Registration | null = null;
  private frame = 0;
  private last = 0;
  private lastAmbient = 0;
  private dirty = false;
  private lost = false;
  private lossTimer = 0;
  private disposeTimer = 0;
  private challenge = 0;
  private interaction = 0;
  private observer: IntersectionObserver | null = null;
  private resize: ResizeObserver | null = null;
  private measure: Measure = { cpu: [], gpu: [], raf: [], done: false };
  private query: {
    ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number };
    pending: WebGLQuery | null;
  } | null = null;
  private unsubscribe: () => void;
  private stats: Stats;
  dead = false;
  private startupWatched = false;
  private ambientTimer = 0;

  constructor(tier: "light" | "full", minimal: boolean) {
    this.tier = tier;
    this.minimal = minimal;
    this.stats = {
      tier,
      live: null,
      frames: [],
      startup: {},
      downgrades: [],
      memory: () => ({
        geometries: this.renderer?.info.memory.geometries ?? 0,
        textures: this.renderer?.info.memory.textures ?? 0,
        programs: this.renderer?.info.programs?.length ?? 0,
        disposed: this.dead,
        held: this.cache.held(),
      }),
    };
    (window as unknown as { __playoraScenes?: Stats }).__playoraScenes =
      this.stats;
    this.unsubscribe = onSceneState(() => {
      this.invalidate();
    });
    document.addEventListener("visibilitychange", this.visibility);
  }

  private ensureRenderer() {
    if (this.renderer || this.dead) return this.renderer;
    const canvas = document.createElement("canvas");
    canvas.className = "stage-canvas";
    canvas.setAttribute("aria-hidden", "true");
    try {
      this.renderer = new WebGLRenderer({
        canvas,
        // At two device pixels per CSS pixel edges are already fine, and
        // a multisampled buffer that large would cost about 40 MB.
        antialias: (window.devicePixelRatio || 1) < 2,
        alpha: true,
        stencil: true,
        powerPreference: "default",
        failIfMajorPerformanceCaveat: true,
      });
    } catch {
      this.dead = true;
      downgradeTo("static");
      return null;
    }
    this.canvas = canvas;
    const renderer = this.renderer;
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.outputColorSpace = SRGBColorSpace;
    canvas.addEventListener("webglcontextlost", this.contextLost);
    canvas.addEventListener("webglcontextrestored", this.contextRestored);
    const gl = renderer.getContext();
    const ext = gl.getExtension("EXT_disjoint_timer_query_webgl2") as {
      TIME_ELAPSED_EXT: number;
      GPU_DISJOINT_EXT: number;
    } | null;
    if (ext && gl instanceof WebGL2RenderingContext)
      this.query = { ext, pending: null };
    this.observer = new IntersectionObserver(this.intersect, {
      threshold: Array.from({ length: 21 }, (_, step) => step / 20),
    });
    this.resize = new ResizeObserver(() => {
      this.sizeToLive();
      this.invalidate();
    });
    return renderer;
  }

  register(spec: StageSpec): StageHandle {
    window.clearTimeout(this.disposeTimer);
    const reg: Registration = {
      ...spec,
      id: this.nextId++,
      ratio: 0,
      visible: 0,
      instance: null,
      creating: false,
      ready: false,
      failed: false,
      moment: null,
      last: "",
    };
    if (!this.ensureRenderer()) return this.noop();
    this.regs.set(reg.id, reg);
    this.observer?.observe(reg.element);
    return {
      update: (model) => {
        reg.model = model;
        this.interaction = performance.now();
        reg.instance?.update(model, false);
        if (reg === this.live) this.invalidate();
      },
      skip: () => {
        reg.instance?.skip?.();
        this.invalidate();
      },
      unregister: () => {
        this.unregister(reg);
      },
    };
  }

  private noop(): StageHandle {
    return {
      update: () => undefined,
      skip: () => undefined,
      unregister: () => undefined,
    };
  }

  private report(reg: Registration) {
    const status: StageStatus = {
      live: reg === this.live && !this.lost,
      ready: reg === this.live && reg.ready && !this.lost,
      ambient:
        reg === this.live &&
        reg.ready &&
        this.tier === "full" &&
        !this.minimal &&
        !!reg.instance?.ambient,
      moment: reg.moment,
    };
    const key = JSON.stringify(status);
    if (key === reg.last) return;
    reg.last = key;
    reg.status(status);
  }

  private unregister(reg: Registration) {
    if (!this.regs.delete(reg.id)) return;
    this.observer?.unobserve(reg.element);
    if (reg === this.live) this.setLive(null);
    reg.instance?.dispose();
    reg.instance = null;
    reg.element.removeAttribute("data-pointer");
    if (this.regs.size === 0)
      this.disposeTimer = window.setTimeout(() => {
        this.dispose();
      }, keepAfterLastStage);
    else this.elect();
  }

  private intersect = (entries: IntersectionObserverEntry[]) => {
    for (const entry of entries)
      for (const reg of this.regs.values())
        if (reg.element === entry.target) {
          reg.ratio = entry.isIntersecting ? entry.intersectionRatio : 0;
          reg.visible = entry.isIntersecting
            ? entry.intersectionRect.height
            : 0;
        }
    this.elect();
  };

  /** §4.3 election with the 15%-of-viewport, 150 ms hysteresis. */
  private elect() {
    const order = (a: Registration, b: Registration) => {
      const position = a.element.compareDocumentPosition(b.element);
      return position & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    };
    const candidates = [...this.regs.values()]
      .filter((reg) => reg.ratio >= 0.25 && !reg.failed)
      .sort(
        (a, b) =>
          stagePriority[b.kind] - stagePriority[a.kind] ||
          b.visible - a.visible ||
          order(a, b),
      );
    const best = candidates[0] ?? null;
    const live = this.live;
    window.clearTimeout(this.challenge);
    if (best === live) return;
    if (
      !live ||
      !best ||
      live.ratio < 0.25 ||
      stagePriority[best.kind] > stagePriority[live.kind]
    ) {
      this.setLive(best);
      return;
    }
    if (stagePriority[best.kind] < stagePriority[live.kind]) return;
    if (best.visible > live.visible + window.innerHeight * 0.15)
      this.challenge = window.setTimeout(() => {
        // Re-check: the challenger must still lead by the margin.
        const live = this.live;
        if (
          this.regs.has(best.id) &&
          best.ratio >= 0.25 &&
          (!live || best.visible > live.visible + window.innerHeight * 0.15)
        )
          this.setLive(best);
      }, 150);
  }

  private setLive(reg: Registration | null) {
    const previous = this.live;
    if (previous === reg) return;
    if (previous) {
      this.detachInput(previous);
      this.resize?.unobserve(previous.element);
      previous.instance?.suspend?.();
      // Its poster shows again until the stage is re-attached (a suspended
      // stage may have released its pictures; see `resume`).
      if (previous.instance) previous.ready = false;
    }
    this.live = reg;
    this.stats.live = reg?.kind ?? null;
    if (previous) this.report(previous);
    if (!reg) {
      this.canvas?.remove();
      this.stop();
      return;
    }
    this.report(reg);
    void this.activate(reg);
  }

  private context(reg: Registration): SceneContext {
    if (!this.renderer) throw new Error("No renderer");
    return {
      renderer: this.renderer,
      tier: this.tier,
      minimal: this.minimal,
      cache: this.cache,
      invalidate: () => {
        if (reg === this.live) this.invalidate();
      },
      element: reg.element,
      select: reg.select,
      hover: reg.hover,
      probe: reg.probe,
      finished: () => {
        reg.moment = "done";
        this.report(reg);
      },
      paused: () => currentSceneState().paused,
    };
  }

  /** Disposed or unregistered while an activation awaited. */
  private gone(reg: Registration) {
    return this.dead || !this.regs.has(reg.id);
  }

  /** The instance to attach, if this stage is still live and intact. */
  private attachable(reg: Registration) {
    if (this.gone(reg) || reg !== this.live || this.lost) return null;
    return reg.instance;
  }

  private async activate(reg: Registration) {
    const renderer = this.renderer;
    if (!renderer) return;
    const start = performance.now();
    // An activation already in flight attaches when it finishes.
    if (reg.creating) return;
    if (!reg.instance) {
      reg.creating = true;
      try {
        const module = await reg.load();
        // §15.1: split startup into separate tasks (module, build, compile,
        // first frame) so no single task carries all of it.
        await yieldToMain();
        this.stats.startup.module = performance.now() - start;
        if (!this.regs.has(reg.id)) return;
        reg.instance = module.default(this.context(reg));
        reg.instance.update(reg.model, true);
        await reg.instance.ready;
        this.stats.startup.assets = performance.now() - start;
        if (this.gone(reg)) return;
        await yieldToMain();
        await renderer.compileAsync(reg.instance.scene, reg.instance.camera);
        if (this.gone(reg)) return;
        this.stats.startup.compile = performance.now() - start;
        if (reg.model.type === "moment" && !reg.model.final)
          reg.moment = "playing";
      } catch {
        reg.failed = true;
        reg.instance?.dispose();
        reg.instance = null;
        this.report(reg);
        if (reg === this.live) this.setLive(null);
        return;
      } finally {
        reg.creating = false;
      }
    } else if (reg.instance.resume) {
      // Coming back after `suspend`: reload released pictures first.
      try {
        await reg.instance.resume();
      } catch {
        reg.failed = true;
        this.report(reg);
        if (reg === this.live) this.setLive(null);
        return;
      }
    }
    await yieldToMain();
    const instance = this.attachable(reg);
    if (!instance) return;
    this.sizeToLive();
    // Warm frame on the detached canvas, then attach (§4.3, §14.3).
    const t0 = performance.now();
    instance.frame(0, performance.now(), false);
    renderer.render(instance.scene, instance.camera);
    this.stats.startup.firstFrame = performance.now() - t0;
    if (exposeInstance)
      (
        window as unknown as { __playoraInstance?: SceneInstance }
      ).__playoraInstance = instance;
    if (this.canvas) {
      const control = reg.element.querySelector(
        ".stage-control:not([data-place='skip'])",
      );
      reg.element.insertBefore(this.canvas, control);
    }
    reg.ready = true;
    this.interaction = performance.now();
    this.attachInput(reg);
    this.resize?.observe(reg.element);
    // §4.2: long tasks count only during the scene startup, once.
    if (!this.startupWatched) {
      this.startupWatched = true;
      this.watchLongTasks();
    }
    this.report(reg);
    this.invalidate();
  }

  private watchLongTasks() {
    if (typeof PerformanceObserver !== "function") return;
    try {
      const observer = new PerformanceObserver((list) => {
        if (list.getEntries().some((entry) => entry.duration > 250)) {
          this.stats.downgrades.push("long task");
          downgradeTo("static");
        }
      });
      observer.observe({ type: "longtask", buffered: false });
      window.setTimeout(() => {
        observer.disconnect();
      }, 3000);
    } catch {
      /* Long task timing unsupported. */
    }
  }

  private sizeToLive() {
    const reg = this.live;
    const renderer = this.renderer;
    if (!reg?.instance || !renderer) return;
    const { width, height } = reg.element.getBoundingClientRect();
    if (width < 1 || height < 1) return;
    renderer.setPixelRatio(
      // Full draws at the screen's own density up to 2, so the pictures
      // are not upscaled by the browser on Retina screens.
      Math.min(window.devicePixelRatio || 1, this.tier === "full" ? 2 : 1.25),
    );
    renderer.setSize(width, height, false);
    reg.instance.resize(width, height);
  }

  private onPointer = (event: PointerEvent) => {
    const reg = this.live;
    if (!reg?.instance?.pointer) return;
    const phase =
      event.type === "pointermove"
        ? "move"
        : event.type === "pointerleave"
          ? "leave"
          : event.type === "pointerdown"
            ? "down"
            : "up";
    this.interaction = performance.now();
    reg.instance.pointer(event, phase);
    this.invalidate();
  };

  private onScroll = () => {
    this.invalidate();
  };

  /** §12.2: listeners on the stage element only (scroll is passive). */
  private attachInput(reg: Registration) {
    for (const type of [
      "pointermove",
      "pointerleave",
      "pointerdown",
      "pointerup",
    ])
      reg.element.addEventListener(type, this.onPointer as EventListener, {
        passive: true,
      });
    if (reg.instance?.scrolls) {
      window.addEventListener("scroll", this.onScroll, { passive: true });
      window.addEventListener("resize", this.onScroll, { passive: true });
    }
  }

  private detachInput(reg: Registration) {
    for (const type of [
      "pointermove",
      "pointerleave",
      "pointerdown",
      "pointerup",
    ])
      reg.element.removeEventListener(type, this.onPointer as EventListener);
    window.removeEventListener("scroll", this.onScroll);
    window.removeEventListener("resize", this.onScroll);
    reg.element.removeAttribute("data-pointer");
  }

  invalidate() {
    this.dirty = true;
    this.request();
  }

  private request() {
    if (this.frame || document.hidden || this.lost || !this.live?.ready) return;
    this.frame = requestAnimationFrame(this.loop);
  }

  private stop() {
    window.clearTimeout(this.ambientTimer);
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.last = 0;
  }

  private ambientOn(now: number) {
    const reg = this.live;
    return (
      !!reg?.instance?.ambient &&
      this.tier === "full" &&
      !this.minimal &&
      !currentSceneState().paused &&
      reg.ratio >= 0.25 &&
      !document.hidden &&
      now - this.interaction < ambientIdle
    );
  }

  private loop = (now: number) => {
    this.frame = 0;
    const reg = this.live;
    const renderer = this.renderer;
    if (!reg?.instance || !renderer || this.lost) return;
    const delta = this.last ? now - this.last : 1000 / 60;
    this.last = now;
    const ambient = this.ambientOn(now);
    const t0 = performance.now();
    const more = reg.instance.frame(Math.min(0.1, delta / 1000), now, ambient);
    // A few ms of slack absorbs vsync jitter, so 30 fps is not rounded down.
    const ambientDue = ambient && now - this.lastAmbient >= ambientInterval - 4;
    if (more || this.dirty || ambientDue) {
      this.dirty = false;
      if (ambientDue) this.lastAmbient = now;
      const gpu = this.beginGpu();
      renderer.render(reg.instance.scene, reg.instance.camera);
      this.endGpu(gpu);
      if (more) this.sample(performance.now() - t0, delta);
    }
    if (more) this.request();
    else if (ambient) {
      // Ambient only: sleep until the next 30 fps slot instead of waking on
      // every vsync (§12.3).
      const wait = Math.max(
        0,
        ambientInterval - (performance.now() - this.lastAmbient) - 4,
      );
      window.clearTimeout(this.ambientTimer);
      this.ambientTimer = window.setTimeout(() => {
        this.request();
      }, wait);
    } else this.last = 0;
  };

  private beginGpu() {
    const query = this.query;
    const gl = this.renderer?.getContext();
    if (!query || query.pending || !(gl instanceof WebGL2RenderingContext))
      return null;
    const handle = gl.createQuery();
    gl.beginQuery(query.ext.TIME_ELAPSED_EXT, handle);
    return handle;
  }

  private endGpu(handle: WebGLQuery | null) {
    const query = this.query;
    const gl = this.renderer?.getContext();
    if (!query || !(gl instanceof WebGL2RenderingContext)) return;
    if (handle) {
      gl.endQuery(query.ext.TIME_ELAPSED_EXT);
      query.pending = handle;
      return;
    }
    const pending = query.pending;
    if (!pending || !gl.getQueryParameter(pending, gl.QUERY_RESULT_AVAILABLE))
      return;
    const disjoint = gl.getParameter(query.ext.GPU_DISJOINT_EXT) as boolean;
    const ns = gl.getQueryParameter(pending, gl.QUERY_RESULT) as number;
    gl.deleteQuery(pending);
    query.pending = null;
    if (!disjoint) {
      this.measure.gpu.push(ns / 1e6);
      const frame = this.stats.frames.at(-1);
      if (frame && frame.gpu === null) frame.gpu = ns / 1e6;
    }
  }

  /** §4.2 runtime downgrade over the first continuous animation. */
  private sample(cpu: number, raf: number) {
    if (this.stats.frames.length < 2000)
      this.stats.frames.push({ cpu, gpu: null, raf });
    const measure = this.measure;
    if (measure.done) return;
    measure.cpu.push(cpu);
    measure.raf.push(raf);
    if (measure.cpu.length < 30) return;
    measure.done = true;
    const cost = Math.max(
      percentile(measure.cpu, 0.9),
      measure.gpu.length ? percentile(measure.gpu, 0.9) : 0,
    );
    const rafP90 = percentile(measure.raf.slice(1), 0.9);
    // §4.2: Full → Light above 12 ms (Light is then measured again);
    // Light → Static above 24 ms or with rAF deltas p90 above 40 ms.
    if (this.tier === "full" && cost > 12) {
      this.stats.downgrades.push(
        `light ${cost.toFixed(1)} ${rafP90.toFixed(1)}`,
      );
      downgradeTo("light");
    } else if (this.tier === "light" && (cost > 24 || rafP90 > 40)) {
      this.stats.downgrades.push(
        `static ${cost.toFixed(1)} ${rafP90.toFixed(1)}`,
      );
      downgradeTo("static");
    }
  }

  private visibility = () => {
    if (document.hidden) this.stop();
    else this.invalidate();
  };

  private contextLost = (event: Event) => {
    event.preventDefault();
    this.lost = true;
    this.stop();
    for (const reg of this.regs.values()) this.report(reg);
    this.lossTimer = window.setTimeout(() => {
      this.stats.downgrades.push("context lost");
      downgradeTo("static");
    }, 3000);
  };

  private contextRestored = () => {
    window.clearTimeout(this.lossTimer);
    this.lost = false;
    // Render targets (the PMREM environment) lose their contents, so every
    // scene and shared resource is rebuilt, then the live stage re-attaches.
    for (const reg of this.regs.values()) {
      reg.instance?.dispose();
      reg.instance = null;
      reg.ready = false;
      // §10.4: context loss ends a moment without replay; entrances too.
      if (reg.model.type === "moment") {
        reg.model = { ...reg.model, final: true };
        if (reg.moment === "playing") reg.moment = "done";
      }
      if (reg.model.type === "portal")
        reg.model = { ...reg.model, entrance: false };
      this.report(reg);
    }
    this.cache.clear();
    if (this.live) void this.activate(this.live);
  };

  dispose() {
    this.stop();
    window.clearTimeout(this.disposeTimer);
    window.clearTimeout(this.lossTimer);
    window.clearTimeout(this.challenge);
    for (const reg of this.regs.values()) {
      this.detachInput(reg);
      reg.instance?.dispose();
      reg.instance = null;
    }
    this.regs.clear();
    this.observer?.disconnect();
    this.resize?.disconnect();
    this.unsubscribe();
    document.removeEventListener("visibilitychange", this.visibility);
    this.cache.clear();
    if (this.renderer) {
      this.canvas?.removeEventListener("webglcontextlost", this.contextLost);
      this.canvas?.removeEventListener(
        "webglcontextrestored",
        this.contextRestored,
      );
      this.renderer.dispose();
      this.renderer.forceContextLoss();
    }
    this.canvas?.remove();
    this.renderer = null;
    this.canvas = null;
    this.live = null;
    this.dead = true;
    if (host === this) host = null;
  }
}

let host: Host | null = null;

/** One host per document and tier; a tier change replaces it (§4.2). */
export function registerStage(spec: StageSpec): StageHandle {
  if (
    host &&
    (host.dead || host.tier !== spec.tier || host.minimal !== spec.minimal)
  ) {
    host.dispose();
    host = null;
  }
  host ??= new Host(spec.tier, spec.minimal);
  return host.register(spec);
}

/** Tests: the number of live canvases (should be at most one). */
export function hostCanvasCount() {
  return document.querySelectorAll("canvas.stage-canvas").length;
}
