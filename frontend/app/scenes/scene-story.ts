import {
  DirectionalLight,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  type Texture,
} from "three";
import { hex } from "./palette";
import type {
  RankFamily,
  SceneFactory,
  SceneInstance,
  StoryModel,
} from "./types";
import { acquireKit, addLights } from "./world/materials";
import { Pieces } from "./world/objects";
import { Damped } from "./world/motion";
import {
  layerOrder,
  loadDiorama,
  type Diorama,
  type LayerName,
} from "./world/diorama";
import {
  createPaintedRoute,
  type PaintedRoute,
  type PathPoint,
  type RouteMode,
} from "./world/painted-route";
import { layersFor } from "./assets";
import { boostPath, bridgePath, climbPath } from "../home/climb-path";
import { effectFor, type StopEffect } from "./world/effects";

/**
 * Home story scene (skill decisions of 13 November 2026, docs/redesign/
 * reviews/THREEJS_SKILL_DECISIONS_2026-11-13.md). One continuous camera
 * flight through seven layered dioramas placed one behind another in
 * space: the arrival (main picture), then Boosting, Shop, Accounts, News,
 * the Climb and the Handoff. At each chapter the camera rests at its
 * diorama's reference eye, where the layers reproduce the painting
 * exactly; between chapters it flies forward and each layer of the
 * painting being left fades just before the camera reaches it, revealing
 * the next diorama beyond. The ranks stand on paths the paintings already
 * paint, on the layer that carries the path. The camera is a direct
 * function of native scroll (Full); Light re-aims per chapter.
 */

type Chapter = StoryModel["chapters"][number];
type Name = Chapter | "arrival";
type Key = { position: Vector3; target: Vector3 };

const fov = 30;
/** The arrival's rest framing (share of the picture height in view). */
const arrivalOverscan = 0.7;
/**
 * Distance between dioramas along the flight (scene units). Close enough
 * that the next picture is already large while the one being left
 * dissolves, so a flight never crosses an empty stage (owner, 14 November
 * 2026: "the storyline has lags"). More than the deepest layer recess
 * (2.4), so two dioramas never interleave.
 */
const spacing = 4.5;

/** Where each picture's subject sits (u right, v down). */
const focus: Partial<Record<Name, [number, number]>> = {
  arrival: [0.49, 0.42],
  boost: [0.5, 0.58],
  shop: [0.46, 0.5],
  accounts: [0.5, 0.5],
  news: [0.5, 0.5],
  climb: [0.5, 0.52],
  handoff: [0.3, 0.6],
};

/** The painted paths the ranks follow, and the layer that carries them. */
const routes: Partial<
  Record<Chapter, { path: PathPoint[]; mode: RouteMode; layer: LayerName }>
> = {
  // The throne stairs: current rank at the foot, target at the top.
  boost: {
    path: boostPath,
    mode: "ends",
    // In front of the painted foreground, so both emblems read the same way
    // (coin and face together) wherever they stand.
    layer: "near",
  },
  // The stairway into the storm: a stop for every rank on its steps.
  climb: {
    path: climbPath,
    mode: "all",
    layer: "near",
  },
  // The bridge to the lit gate: the ordered rank waits at the gate.
  handoff: {
    path: bridgePath,
    mode: "ends",
    layer: "near",
  },
};

type Stop = {
  name: Name;
  url: string | null;
  index: number;
  diorama: Diorama | null;
  release: (() => void) | null;
  loading: boolean;
  failed: boolean;
  key: Key | null;
  route: PaintedRoute | null;
  effect: StopEffect | null;
  /** The rest eye in the diorama's own space, and the eye it is laid out for. */
  restEye: Vector3 | null;
  arranged: Vector3 | null;
  /** Where the diorama stands in the flight (before any apparent zoom). */
  offset: Vector3;
};

function smoothStep(value: number, from: number, to: number) {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

const createStoryScene: SceneFactory = (context) => {
  const scene = new Scene();
  const camera = new PerspectiveCamera(fov, 1, 0.05, 120);
  const kit = acquireKit(context);
  addLights(scene).intensity = 0;
  // Emblem rims: a key from the upper left and a soft fill.
  const key = new DirectionalLight(hex("green-50"), 1.4);
  key.position.set(-2, 4, 6);
  scene.add(key, key.target);
  const pieces = new Pieces(kit);
  const full = context.tier === "full" && !context.minimal;
  const minimal = context.minimal;
  // Retina desktops get the 2560 w chapter cuts (owner decision of 14
  // November 2026); every other screen keeps the 1600 w cuts.
  const retina = full && (window.devicePixelRatio || 1) >= 1.5;
  let model: StoryModel | null = null;
  let stops: Stop[] = [];
  let aspect = 1;
  let disposed = false;
  // Read through a function: it changes while builds are awaiting.
  const isDisposed = () => disposed;
  let atlasUrl: string | null = null;
  let atlas: Texture | null = null;
  let routeFamilies = "";
  const cam = new Damped([0, 0, 8, 0, 0, 0]);
  let active = -1;
  let snap = true;
  let hovered: RankFamily | null = null;
  const raycaster = new Raycaster();
  const pointer = new Vector2();
  let downAt: [number, number] | null = null;
  let dragging = false;
  let lightTo: Name = "arrival";
  let restLeg = -1;
  let suspended = false;
  let arrivedAt: Name | null = null;
  let stageHeight = 1;
  /** Framebuffer pixels per scene unit at distance 1 (effect sprites). */
  const pixels = () =>
    (stageHeight * context.renderer.getPixelRatio()) /
    (2 * Math.tan((camera.fov * Math.PI) / 360));

  let resolveReady: () => void = () => undefined;
  let failReady: (cause: unknown) => void = () => undefined;
  const ready = new Promise<void>((resolve, reject) => {
    resolveReady = resolve;
    failReady = reject;
  });

  /** Further along the flight = lower paint order (drawn first). */
  const orderBase = (stop: Stop) => (stops.length - stop.index) * 100;

  const pictureUrl = (name: Name) =>
    name === "arrival"
      ? (model?.plates.art ?? null)
      : // eslint-disable-next-line security/detect-object-injection -- Closed chapter union.
        (model?.plates.backdrops?.[name] ?? null);

  /** Lay out a loaded stop for the stage's aspect: its rest eye and key. */
  const arrange = (stop: Stop) => {
    if (!stop.diorama) return;
    const rest = stop.diorama.rest(
      aspect,
      focus[stop.name] ?? [0.5, 0.5],
      // The arrival matches the hero's still, which the stage shows until
      // the story is drawn, so the hand-over does not change the framing.
      stop.name === "arrival" ? arrivalOverscan : 0.92,
    );
    stop.diorama.arrange(rest.eye);
    stop.restEye = rest.eye.clone();
    stop.arranged = rest.eye.clone();
    // Dioramas stand one behind another, a little off-axis alternately.
    const offset = new Vector3(
      stop.index % 2 ? 0.6 : -0.6,
      0,
      -stop.index * spacing,
    );
    stop.offset.copy(offset);
    stop.diorama.group.position.copy(offset);
    stop.diorama.group.scale.set(1, 1, 1);
    // The story stage is the aperture: the diorama's own rim would cross
    // the stage as stray jade lines while a picture comes in.
    stop.diorama.showRim(false);
    stop.diorama.setOrder(orderBase(stop));
    stop.diorama.setClip(stop.index + 1);
    stop.key = {
      position: rest.eye.clone().add(offset),
      target: rest.target.clone().add(offset),
    };
    layoutRoute(stop);
    if (stop.effect) {
      const diorama = stop.diorama;
      stop.effect.layout({
        at: (layer, u, v) => diorama.point(layer, u, v).add(stop.offset),
        span: (layer) => diorama.height * diorama.scaleOf(layer),
        eye: stop.key.position.clone(),
      });
    }
  };

  /** Ranks on the stop's painted path, on the layer that carries it. */
  const layoutRoute = (stop: Stop) => {
    const config = stop.name === "arrival" ? undefined : routes[stop.name];
    if (!stop.route || !stop.diorama || !config || !stop.key) return;
    const diorama = stop.diorama;
    const eye = stop.key.position;
    const at = (u: number, v: number) => {
      const local = diorama.point(config.layer, u, v);
      const world = local.add(stop.offset);
      // A hair toward the eye, so the emblem stands on the painted spot.
      return world.add(eye.clone().sub(world).normalize().multiplyScalar(0.04));
    };
    const unit = at(0.6, 0.5).distanceTo(at(0.5, 0.5)) * 10;
    stop.route.layout(at, unit);
  };

  /** Load a stop's diorama once (streamed: current chapter ±1). */
  const ensure = (stop: Stop | undefined) => {
    if (!stop || stop.diorama || stop.loading || stop.failed) return;
    const layers = layersFor(stop.url);
    if (!layers) {
      stop.failed = true;
      return;
    }
    stop.loading = true;
    void loadDiorama(context.cache, layersFor(stop.url, { retina }) ?? layers, {
      fov,
      depth: 2.4,
    }).then((result) => {
      stop.loading = false;
      if (!result) {
        stop.failed = true;
        return;
      }
      if (disposed) {
        result.diorama.dispose();
        result.release();
        return;
      }
      stop.diorama = result.diorama;
      stop.release = result.release;
      scene.add(result.diorama.group);
      upload(stop, result.textures);
      buildRoute(stop);
      // Effects are Full-tier only; no other tier builds them.
      if (full) {
        stop.effect = effectFor(stop.name, orderBase(stop), pixels);
        if (stop.effect) scene.add(stop.effect.group);
      }
      arrange(stop);
      // A load that lands while the story is not drawn is let go at once.
      if (suspended) unload(stop);
      context.invalidate();
    });
  };

  /**
   * Upload a stop's layers to the GPU ahead of its first frame, one per
   * idle slot, so no flight frame pays for a texture upload. A stop let go
   * before its turn is skipped (its textures are already released).
   */
  const upload = (stop: Stop, textures: Texture[]) => {
    const diorama = stop.diorama;
    const queue = [...textures];
    const schedule = (step: () => void) => {
      if (typeof window.requestIdleCallback === "function")
        window.requestIdleCallback(step, { timeout: 250 });
      else window.setTimeout(step, 16);
    };
    const next = () => {
      const texture = queue.shift();
      if (!texture || disposed || stop.diorama !== diorama) return;
      context.renderer.initTexture(texture);
      if (queue.length) schedule(next);
    };
    schedule(next);
  };

  /** Release a stop's diorama, route and effect (it reloads when needed). */
  const unload = (stop: Stop) => {
    if (stop.diorama) scene.remove(stop.diorama.group);
    stop.diorama?.dispose();
    stop.release?.();
    if (stop.route) scene.remove(stop.route.group);
    stop.route?.dispose();
    if (stop.effect) scene.remove(stop.effect.group);
    stop.effect?.dispose();
    stop.diorama = null;
    stop.release = null;
    stop.route = null;
    stop.effect = null;
  };

  const buildRoute = (stop: Stop) => {
    const config = stop.name === "arrival" ? undefined : routes[stop.name];
    if (!config || !model || model.climb.families.length < 2) return;
    stop.route?.dispose();
    if (stop.route) scene.remove(stop.route.group);
    stop.route = createPaintedRoute(
      pieces,
      atlas,
      model.climb.families,
      config.path,
      config.mode,
      orderBase(stop) + layerOrder[config.layer] + 2,
    );
    stop.route.setSelection(
      model.climb.current,
      model.climb.target,
      performance.now(),
      true,
    );
    scene.add(stop.route.group);
    layoutRoute(stop);
  };

  const rebuildStops = (next: StoryModel) => {
    const names: Name[] = ["arrival", ...next.chapters];
    if (stops.map((stop) => stop.name).join() === names.join()) return;
    for (const stop of stops) {
      stop.diorama?.dispose();
      stop.release?.();
      stop.route?.dispose();
      stop.effect?.dispose();
    }
    stops = names.map((name, index) => ({
      name,
      url: null,
      index,
      diorama: null,
      release: null,
      loading: false,
      failed: false,
      key: null,
      route: null,
      effect: null,
      restEye: null,
      arranged: null,
      offset: new Vector3(),
    }));
    for (const stop of stops) stop.url = pictureUrl(stop.name);
  };

  const build = async (first: StoryModel) => {
    atlasUrl = first.atlas;
    routeFamilies = first.climb.families.join(",");
    atlas = await context.cache.texture(first.atlas).catch(() => null);
    if (disposed) {
      failReady(new Error("disposed"));
      return;
    }
    rebuildStops(model ?? first);
    const arrival = stops.at(0);
    const layers = layersFor(arrival?.url ?? null);
    if (!arrival || !layers) {
      failReady(new Error("art unavailable"));
      return;
    }
    const result = await loadDiorama(context.cache, layers, {
      fov,
      depth: 2.4,
    });
    if (isDisposed() || !result) {
      result?.diorama.dispose();
      result?.release();
      failReady(new Error(isDisposed() ? "disposed" : "art unavailable"));
      return;
    }
    arrival.diorama = result.diorama;
    arrival.release = result.release;
    scene.add(result.diorama.group);
    arrange(arrival);
    ensure(stops.at(1));
    resolveReady();
  };

  const instance: SceneInstance = {
    scene,
    camera,
    ready,
    scrolls: true,
    update(next, first) {
      if (next.type !== "story") return;
      const previous = model;
      model = next;
      if (first) {
        void build(next).catch((cause: unknown) => {
          failReady(cause);
        });
        return;
      }
      if (!stops.length) return;
      // A new target chosen while the Climb is read: one masked lightning
      // glow (rate limited inside the effect).
      if (
        previous &&
        previous.climb.target !== next.climb.target &&
        next.chapters.at(active) === "climb"
      )
        stops
          .find((stop) => stop.name === "climb")
          ?.effect?.select(performance.now());
      const families = next.climb.families.join(",");
      if (families !== routeFamilies) {
        routeFamilies = families;
        for (const stop of stops) if (stop.diorama) buildRoute(stop);
      } else if (
        previous?.climb.current !== next.climb.current ||
        previous.climb.target !== next.climb.target
      ) {
        for (const stop of stops)
          stop.route?.setSelection(
            next.climb.current,
            next.climb.target,
            performance.now(),
            // The Handoff can share the screen with the payment text: its
            // emblems change in place, never animate (no motion near money).
            minimal || stop.name === "handoff",
          );
      }
      context.invalidate();
    },
    frame(dt, now) {
      suspended = false;
      if (!model || !stops.length) return false;
      let more = false;
      const probeState = context.probe?.() ?? { chapter: 0, progress: 0 };
      if (probeState.chapter !== active) {
        active = probeState.chapter;
        if (model.chapters.at(active) !== "climb") {
          // Leaving the Climb clears its hover and pick cursor.
          hovered = null;
          stops.forEach((stop) => stop.route?.setHover(null));
          delete context.element.dataset.pointer;
        }
      }
      // The flight into chapter `leg` follows the scroll while its heading
      // rises through 40% of the screen; the picture then holds while the
      // chapter is read.
      const ease = (value: number) => {
        const v = Math.min(1, Math.max(0, value));
        return v * v * (3 - 2 * v);
      };
      const leg = probeState.leg ?? active;
      // Linear in the scroll (the damped camera smooths both ends), so the
      // dissolve spreads over the flight instead of its middle third.
      let t = Math.min(
        1,
        Math.max(0, probeState.travel ?? probeState.progress / 0.35),
      );
      let fromIndex = leg; // stops[0] is the arrival
      let toIndex = leg + 1;
      const here = model.chapters.at(leg);
      // The settle into the Handoff finishes before the payment text is
      // on screen, then holds (no motion near money).
      const settle = probeState.settle;
      if (here === "handoff") {
        t = ease(settle ?? 1);
      } else if (
        model.chapters.at(leg + 1) === "handoff" &&
        settle !== undefined &&
        settle > 0
      ) {
        fromIndex = leg + 1;
        toIndex = leg + 2;
        t = ease(settle);
      }
      const from = stops.at(Math.max(0, fromIndex));
      const to = stops.at(Math.max(0, toIndex)) ?? from;
      // Stream: two stops stay resident — the leg being flown, or at rest
      // the chapter reached and the next one (preloaded) — and every other
      // stop is released, so decoded textures stay inside the §15.1 GPU
      // budget next to the hero's main picture.
      // Hysteresis: the window moves on at t ≥ 0.98 and back only below 0.85,
      // so scrolling around the threshold does not reload a picture.
      if (t >= 0.98) restLeg = toIndex;
      else if (t < 0.85 || restLeg !== toIndex) restLeg = -1;
      const resting = restLeg === toIndex;
      const low = Math.max(0, resting ? toIndex : fromIndex);
      const high = resting ? toIndex + 1 : toIndex;
      for (const stop of stops)
        if (stop.index >= low && stop.index <= high) ensure(stop);
        else if (stop.diorama) unload(stop);
      // A leg flies only between two loaded pictures. While one of them is
      // still loading (after a jump, or scrolling back to a picture that
      // was released) the camera holds on the loaded one, which stays fully
      // drawn, so the stage is never empty.
      const fromKey = from?.diorama ? from.key : null;
      const toKey = to?.diorama ? to.key : null;
      const both = !!fromKey && !!toKey && from !== to;
      const only = toKey ? to : fromKey ? from : null;
      const a = both ? fromKey : (only?.key ?? null);
      const b = both ? toKey : a;
      if (!a || !b) return true;
      if (full) {
        const p = a.position.clone().lerp(b.position, t);
        const g = a.target.clone().lerp(b.target, t);
        cam.target = [...p.toArray(), ...g.toArray()];
        // Cut instead of flying when the target jumps more than one leg (a
        // link or a long jump scroll), and stop dead once the settle into
        // the Handoff is complete: nothing moves near the payment text.
        const far = Math.abs((cam.value[2] ?? p.z) - p.z) > spacing * 1.2;
        const settled = to?.name === "handoff" && t >= 0.999;
        if (snap || far || settled) {
          cam.jump(cam.target);
          snap = false;
        }
        if (cam.step(dt, 120)) more = true;
      } else {
        // Light: re-aim once per chapter, 420 ms.
        // Only a loaded stop is aimed at (no fall-back to the arrival), so
        // the camera re-aims as soon as the chapter's picture arrives.
        const aim =
          t > 0.5 ? (to?.name ?? "arrival") : (from?.name ?? "arrival");
        const k = stops.find((stop) => stop.name === aim)?.key ?? null;
        if (aim !== lightTo && k) {
          lightTo = aim;
          cam.target = [...k.position.toArray(), ...k.target.toArray()];
          // Reduced motion: cut, never glide.
          if (minimal) cam.jump(cam.target);
        }
        if (snap && k) {
          cam.jump([...k.position.toArray(), ...k.target.toArray()]);
          snap = false;
        }
        if (!minimal && cam.step(dt, 350, 2)) more = true;
      }
      const [px = 0, py = 0, pz = 8, tx = 0, ty = 0, tz = 0] = cam.value;
      camera.position.set(px, py, pz);
      camera.lookAt(tx, ty, tz);
      // Where the camera is along the leg (it trails the scroll slightly):
      // the picture being left dissolves while the next one, already large
      // behind it, comes in, so a flight never shows an empty stage.
      const along = both
        ? Math.min(
            1,
            Math.max(0, (a.position.z - pz) / (a.position.z - b.position.z)),
          )
        : 1;
      const presenceOf = (stop: Stop) =>
        !both
          ? stop === only
            ? 1
            : 0
          : stop === to
            ? smoothStep(along, 0.05, 0.6)
            : stop === from
              ? 1 - smoothStep(along, 0.25, 0.85)
              : 0;
      /**
       * A picture on screen is shown from the camera's own position: its
       * layers are lined up from there (so no cut-out edge of the depth
       * layers ever shows) and its rest centre is kept on the camera's
       * axis, zoomed so the arriving picture is never drawn below 93% of
       * its rest size (it always covers the stage) and the leaving one at
       * most 1.4×. At rest this is exactly the rest view. Pictures not on
       * screen go back to their rest layout.
       */
      const shown = (stop: Stop) =>
        both ? stop === from || stop === to : stop === only;
      for (const stop of stops) {
        if (!stop.diorama || !stop.restEye) continue;
        const group = stop.diorama.group;
        const presence = presenceOf(stop);
        group.visible = presence > 0.001;
        const rest = stop.restEye;
        let m = 1;
        let eye = rest;
        if (shown(stop)) {
          const distance = Math.max(0.3, pz - stop.offset.z);
          const k = rest.z / distance;
          m =
            stop === to || !both ? Math.max(1, 0.93 / k) : Math.min(1, 1.4 / k);
          eye = new Vector3(rest.x, rest.y, distance);
        }
        // Rest centre on the camera's axis, x and y zoomed about it.
        const cx = shown(stop) ? px : stop.offset.x + rest.x;
        const cy = shown(stop) ? py : stop.offset.y + rest.y;
        group.position.set(cx - rest.x * m, cy - rest.y * m, stop.offset.z);
        group.scale.set(m, m, 1);
        // Routes and effects stand in world space at the rest layout.
        const kx = stop.offset.x + rest.x;
        const ky = stop.offset.y + rest.y;
        for (const extra of [stop.route?.group, stop.effect?.group]) {
          if (!extra) continue;
          extra.position.set(cx - kx * m, cy - ky * m, 0);
          extra.scale.set(m, m, 1);
        }
        if (!stop.arranged || stop.arranged.distanceToSquared(eye) > 1e-8) {
          stop.arranged = eye.clone();
          stop.diorama.arrange(eye);
          layoutRoute(stop);
        }
        for (const layer of ["far", "mid", "near"] as const)
          stop.diorama.setOpacity(layer, presence);
        if (stop.route) {
          const distance = Math.abs(pz - (stop.key?.position.z ?? pz));
          stop.route.setVisible(
            // In only once the picture has all but settled.
            group.visible
              ? (1 - ease((distance - 0.15) / (spacing * 0.15))) * presence
              : 0,
          );
          if (stop.route.step(now)) more = true;
        }
      }
      // Effects: an arrival burst once the camera has settled on a
      // chapter; the Handoff follows its approach. Full tier and running
      // and not paused (the story has no ambient loop of its own, so the
      // shared Pause preference is read directly).
      const allowed = full && !context.paused?.();
      // The burst plays as the picture settles, before the text is read.
      if (to && t >= 0.9 && arrivedAt !== to.name) {
        arrivedAt = to.name;
        if (allowed) to.effect?.trigger(now);
      } else if (to && t < 0.5 && arrivedAt === to.name) arrivedAt = null;
      for (const stop of stops) {
        if (!stop.effect || !stop.diorama) continue;
        stop.effect.group.visible = stop.diorama.group.visible;
        if (stop.name === "handoff")
          stop.effect.approach(
            to === stop ? t : from === stop && from !== to ? 1 : 0,
          );
        if (stop.effect.step(now, allowed)) more = true;
      }
      return more;
    },
    resize(width, height) {
      aspect = width / height;
      stageHeight = height;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      for (const stop of stops) arrange(stop);
      snap = true;
    },
    pointer(event, phase) {
      const climb = stops.find((stop) => stop.name === "climb");
      const route = climb?.route;
      if (!route || !model || model.chapters.at(active) !== "climb") {
        hovered = null;
        route?.setHover(null);
        delete context.element.dataset.pointer;
        downAt = null;
        dragging = false;
        return;
      }
      const rect = context.element.getBoundingClientRect();
      pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);
      const families = model.climb.families;
      const current = model.climb.current;
      const above = (family: RankFamily | null) =>
        !!family &&
        !!current &&
        families.indexOf(family) > families.indexOf(current);
      // Dragging the target along the stairway (fine pointers only): the
      // pointer's ray meets the stairway's layer plane; the nearest rank
      // stop above the current rank becomes the target.
      if (
        dragging &&
        phase === "move" &&
        event.pointerType === "mouse" &&
        climb.diorama
      ) {
        const z =
          climb.diorama.group.position.z + climb.diorama.depthOf("near");
        const hit = new Vector3();
        if (
          raycaster.ray.intersectPlane(new Plane(new Vector3(0, 0, 1), -z), hit)
        ) {
          const family = route.nearest(hit);
          if (above(family) && family !== model.climb.target && family)
            context.select?.(family);
        }
        return;
      }
      const family = phase === "leave" ? null : route.pick(raycaster);
      if (event.pointerType === "mouse" && family !== hovered) {
        hovered = family;
        route.setHover(above(family) ? family : null);
      }
      if (family)
        context.element.dataset.pointer = above(family)
          ? "pick"
          : family === model.climb.target
            ? "pick"
            : "blocked";
      else delete context.element.dataset.pointer;
      if (phase === "down") {
        downAt = [event.clientX, event.clientY];
        dragging =
          event.pointerType === "mouse" && family === model.climb.target;
      }
      if (phase === "up" && downAt && family && above(family)) {
        const moved = Math.hypot(
          event.clientX - downAt[0],
          event.clientY - downAt[1],
        );
        if (moved < 8) context.select?.(family);
      }
      if (phase === "up" || phase === "leave") {
        downAt = null;
        dragging = false;
      }
    },
    suspend() {
      // Not drawn: release every chapter picture; the window reloads them
      // when the story is live again, and the camera snaps to its place.
      for (const stop of stops) if (stop.diorama) unload(stop);
      snap = true;
      suspended = true;
    },
    dispose() {
      disposed = true;
      for (const stop of stops) {
        stop.route?.dispose();
        stop.effect?.dispose();
        stop.diorama?.dispose();
        stop.release?.();
      }
      pieces.dispose();
      if (atlasUrl) context.cache.release(`tex:${atlasUrl}`);
      kit.release();
    },
  };
  return instance;
};

export default createStoryScene;
