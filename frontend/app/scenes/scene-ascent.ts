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
  AscentModel,
  RankFamily,
  SceneFactory,
  SceneInstance,
  SceneModel,
} from "./types";
import type { ClimbSelection } from "./world/climb";
import { acquireKit, addLights } from "./world/materials";
import { durations, easeEnter } from "./world/motion";
import { Pieces } from "./world/objects";
import { layerOrder, loadDiorama, type Diorama } from "./world/diorama";
import { createPaintedRoute, type PaintedRoute } from "./world/painted-route";
import { allowed, layersFor } from "./assets";
import { climbPath, along } from "../home/climb-path";

/**
 * Rank Ascent scene (threejs-experience-spec §8, §9.2, skill decisions of
 * 13 November 2026): the stairway diorama of the Climb picture with the same
 * emblem rules as the home story. The visitor's current and target ranks are
 * full emblems on the painted steps, the ranks between them small ticks, and
 * the stretch between them per-step jade dashes. In the configurator a
 * higher rank can be clicked, or the target dragged up the stairs (fine
 * pointers), and the rank cards follow; the package stage shows its
 * published endpoints and holds still. Motion only on a change (the camera
 * reframes the selected stretch), no ambient loop, no lightning; the price
 * stays outside the stage.
 */

const fov = 30;
/** Picture margin around the framed stretch (fraction of picture height). */
const margin = 0.07;

/** Kept for the ascent-model tests: what the form's answers select. */
export function selectionFor(model: AscentModel): ClimbSelection {
  const configure = model.mode === "configure";
  const target = model.valid ? model.target : undefined;
  const invalid = !!model.target && !model.valid;
  return {
    current: model.current,
    target,
    ghost: configure,
    loadout: configure ? model.loadout : undefined,
    dimmed: invalid
      ? new Set(
          model.families
            .filter((family) => !family.clickable)
            .map((family) => family.family),
        )
      : undefined,
  };
}

const createAscentScene: SceneFactory = (context) => {
  const scene = new Scene();
  const camera = new PerspectiveCamera(fov, 1, 0.05, 60);
  const kit = acquireKit(context);
  addLights(scene).intensity = 0;
  // Emblem rims: a key from the upper left, as in the story.
  const key = new DirectionalLight(hex("green-50"), 1.4);
  key.position.set(-2, 4, 6);
  scene.add(key, key.target);
  const pieces = new Pieces(kit);
  let model: AscentModel | null = null;
  let diorama: Diorama | null = null;
  let releaseDiorama: (() => void) | null = null;
  let route: PaintedRoute | null = null;
  let atlas: Texture | null = null;
  let atlasUrl: string | null = null;
  let families: RankFamily[] = [];
  let aspect = 1;
  let disposed = false;
  const immediate = context.minimal;
  // Camera shot: position and target, moved over 420 ms on a change.
  let shot = [0, 0, 8, 0, 0, 0];
  let move: {
    from: number[];
    to: number[];
    start: number;
    duration: number;
  } | null = null;
  let hold = false;
  /** The layers are lined up with the current shot. */
  let arranged = false;
  const raycaster = new Raycaster();
  const pointer = new Vector2();
  let down: { x: number; y: number } | null = null;
  let dragging = false;
  let hovered: RankFamily | null = null;

  let resolveReady: () => void = () => undefined;
  // A build failure rejects, so the host keeps the poster (§14.3).
  let failReady: (cause: unknown) => void = () => undefined;
  const ready = new Promise<void>((resolve, reject) => {
    resolveReady = resolve;
    failReady = reject;
  });

  const ends = (next: AscentModel) => {
    const selection = selectionFor(next);
    return {
      current: selection.current?.family ?? null,
      target: selection.target?.family ?? null,
    };
  };

  /** Where a family stands on the stairs (0 foot … 1 summit). */
  const slot = (family: RankFamily | null) => {
    const index = family ? families.indexOf(family) : -1;
    return index < 0 || families.length < 2
      ? -1
      : index / (families.length - 1);
  };

  /** A picture point on the stairway's layer, in the world. */
  const at = (u: number, v: number) => {
    if (!diorama) return new Vector3();
    const local = diorama.point("near", u, v);
    const eye = new Vector3(shot[0], shot[1], shot[2]);
    // A hair toward the eye, so the emblem stands on the painted step.
    return local.add(eye.sub(local).normalize().multiplyScalar(0.04));
  };

  /**
   * The shot that contains the selected stretch of stairs (plus a margin
   * for the emblems) in the stage's aspect, looking straight at it.
   */
  const shotFor = (next: AscentModel | null) => {
    if (!diorama) return shot;
    const { current, target } = next
      ? ends(next)
      : { current: null, target: null };
    const a = slot(current);
    const b = slot(target);
    const from = a < 0 ? 0 : a;
    const to = b < 0 ? (a < 0 ? 1 : a) : b;
    const points = [0, 0.25, 0.5, 0.75, 1].map((k) =>
      along(climbPath, from + (to - from) * k),
    );
    const u0 = Math.min(...points.map((p) => p[0] - p[2]));
    const u1 = Math.max(...points.map((p) => p[0] + p[2]));
    let v0 = Math.min(...points.map((p) => p[1])) - margin;
    let v1 = Math.max(...points.map((p) => p[1])) + margin;
    // At least a third of the picture, so a one-step climb is not a close-up.
    const minimum = 0.34;
    if (v1 - v0 < minimum) {
      const mid = (v0 + v1) / 2;
      v0 = mid - minimum / 2;
      v1 = mid + minimum / 2;
    }
    const height = diorama.height;
    const width = diorama.width;
    // Contain the stretch in the stage's aspect…
    let h = Math.max((v1 - v0) * height, ((u1 - u0) * width) / aspect);
    // …but never show past the picture in either direction (the hard-edged
    // aperture is always full). A stretch too tall for that keeps its
    // target end, the top, in view.
    h = Math.min(h, height, width / aspect);
    const w = h * aspect;
    const hf = h / height;
    const wf = w / width;
    const cu = Math.min(1 - wf / 2, Math.max(wf / 2, (u0 + u1) / 2));
    const cv = Math.min(
      1 - hf / 2,
      Math.max(hf / 2, Math.min((v0 + v1) / 2, v0 + hf / 2)),
    );
    const cx = (cu - 0.5) * width;
    const cy = (0.5 - cv) * height;
    const z = h / 2 / Math.tan((fov * Math.PI) / 360);
    return [cx, cy, z, cx, cy, 0];
  };

  const aim = (snap: boolean) => {
    const next = shotFor(model);
    if (snap || immediate) {
      move = null;
      shot = next;
      arranged = false;
      return;
    }
    const travel = Math.hypot(
      (next[0] ?? 0) - (shot[0] ?? 0),
      (next[1] ?? 0) - (shot[1] ?? 0),
      (next[2] ?? 0) - (shot[2] ?? 0),
    );
    if (travel < 1e-4) return;
    move = {
      from: [...shot],
      to: next,
      start: performance.now(),
      duration: Math.max(durations.reframe, (travel / 2.5) * 1000),
    };
  };

  const layoutRoute = () => {
    if (!route || !diorama) return;
    const unit = at(0.6, 0.5).distanceTo(at(0.5, 0.5)) * 10;
    route.layout(at, unit);
  };

  const build = async (first: AscentModel) => {
    atlasUrl = first.atlas;
    atlas = await context.cache.texture(first.atlas).catch(() => null);
    const layers = layersFor(allowed("backdrop-climb"));
    const result = layers
      ? await loadDiorama(context.cache, layers, { fov, depth: 2.4 })
      : null;
    if (disposed || !result) {
      result?.diorama.dispose();
      result?.release();
      failReady(new Error(disposed ? "disposed" : "art unavailable"));
      return;
    }
    diorama = result.diorama;
    releaseDiorama = result.release;
    // The stage's own aperture is the frame; the picture's rim would show
    // as a second box inside it.
    diorama.showRim(false);
    scene.add(diorama.group);
    // A rank change made while the layers loaded is in `model`.
    const latest = model ?? first;
    model = latest;
    families = latest.families.map((item) => item.family);
    route = createPaintedRoute(
      pieces,
      atlas,
      families,
      climbPath,
      "all",
      layerOrder.near + 2,
    );
    const { current, target } = ends(latest);
    route.setSelection(current, target, performance.now(), true);
    scene.add(route.group);
    // §9.2: the package stage frames once and then holds still.
    hold = latest.mode === "fixed";
    aim(true);
    layoutRoute();
    resolveReady();
  };

  const clickable = (family: RankFamily | null) =>
    !!family &&
    model?.mode === "configure" &&
    !!model.families.find((item) => item.family === family)?.clickable;

  const project = (event: PointerEvent) => {
    const rect = context.element.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
  };

  const instance: SceneInstance = {
    scene,
    camera,
    ready,
    update(next: SceneModel, first) {
      if (next.type !== "ascent") return;
      // The newest model, also while the first build is loading.
      model = next;
      if (first) {
        void build(next).catch((cause: unknown) => {
          failReady(cause);
        });
        return;
      }
      if (!route) return;
      const { current, target } = ends(next);
      route.setSelection(current, target, performance.now(), immediate);
      if (!hold) aim(immediate);
      context.invalidate();
    },
    frame(_dt, now) {
      if (!diorama || !route) return false;
      let moving = false;
      if (move) {
        const t = Math.min(1, (now - move.start) / move.duration);
        const eased = easeEnter(t);
        shot = move.from.map(
          (value, i) => value + ((move?.to.at(i) ?? value) - value) * eased,
        );
        if (t >= 1) move = null;
        moving = true;
      }
      const [x = 0, y = 0, z = 8, tx = 0, ty = 0, tz = 0] = shot;
      // The layers stay lined up with the camera: the reframe is the only
      // motion here, and a parted layer would hang past the picture's
      // frame in this wide stage. The emblems keep their 3D lighting.
      if (moving || !arranged) {
        diorama.arrange(new Vector3(x, y, z));
        arranged = true;
        layoutRoute();
      }
      camera.position.set(x, y, z);
      camera.lookAt(tx, ty, tz);
      if (route.step(now)) moving = true;
      return moving;
    },
    resize(width, height) {
      aspect = width / Math.max(1, height);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      aim(true);
      layoutRoute();
    },
    pointer(event, phase) {
      if (model?.mode !== "configure" || !route || !diorama) return;
      const element = context.element;
      if (phase === "leave") {
        element.removeAttribute("data-pointer");
        if (hovered) {
          hovered = null;
          route.setHover(null);
          context.hover?.(null);
        }
        down = null;
        dragging = false;
        return;
      }
      project(event);
      // Dragging the target up or down the stairs (fine pointers only):
      // the pointer's ray meets the stairway's layer; the nearest clickable
      // rank stop becomes the target (the rank cards' own handler).
      if (dragging && phase === "move" && event.pointerType === "mouse") {
        const hit = new Vector3();
        const plane = new Plane(
          new Vector3(0, 0, 1),
          -(diorama.group.position.z + diorama.depthOf("near")),
        );
        if (raycaster.ray.intersectPlane(plane, hit)) {
          const family = route.nearest(hit);
          const { target } = ends(model);
          if (family && clickable(family) && family !== target)
            context.select?.(family);
        }
        return;
      }
      const family = route.pick(raycaster);
      if (phase === "down") {
        down = { x: event.clientX, y: event.clientY };
        dragging =
          event.pointerType === "mouse" &&
          !!family &&
          family === ends(model).target;
        return;
      }
      if (phase === "up") {
        const moved = down
          ? Math.hypot(event.clientX - down.x, event.clientY - down.y)
          : 0;
        down = null;
        dragging = false;
        if (moved < 8 && family && clickable(family)) context.select?.(family);
        return;
      }
      // Hover (fine pointer): the emblem lifts and the rank card mirrors it.
      const pick =
        event.pointerType === "mouse" && clickable(family) ? family : null;
      if (family)
        element.dataset.pointer =
          clickable(family) || family === ends(model).target
            ? "pick"
            : "blocked";
      else element.removeAttribute("data-pointer");
      if (pick !== hovered) {
        hovered = pick;
        route.setHover(pick);
        context.hover?.(pick);
      }
    },
    dispose() {
      disposed = true;
      route?.dispose();
      diorama?.dispose();
      releaseDiorama?.();
      pieces.dispose();
      if (atlasUrl) context.cache.release(`tex:${atlasUrl}`);
      kit.release();
    },
  };
  return instance;
};

export default createAscentScene;
