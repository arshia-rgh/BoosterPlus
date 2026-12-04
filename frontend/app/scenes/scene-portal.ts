import { Box3, PerspectiveCamera, Scene, Vector3, type Texture } from "three";
import type {
  PortalModel,
  SceneFactory,
  SceneInstance,
  SceneModel,
  ServiceView,
} from "./types";
import { Damped, Tween, durations, easeEnter } from "./world/motion";
import { fitToBox } from "./world/valley";
import { createBackdrop, type Backdrop, type Rect } from "./world/backdrop";
import { loadDiorama, type Diorama } from "./world/diorama";
import { layersFor } from "./assets";
import { effectFor, type StopEffect } from "./world/effects";

/**
 * Arrival scene for the hero and the hub (skill decisions of 13 November
 * 2026). The main picture is a layered diorama (far, mid, near cut from its
 * own depth map): from the rest eye it is exactly the painting; the pointer
 * slides the camera a little sideways (fine pointers, Full tier), so the
 * guardian moves against the clouds and sky. No ambient loop: nothing moves
 * unless the visitor points, hovers or focuses. Hovering or focusing a
 * service crossfades the stage to that
 * service's own diorama (hover previews; a click commits) and back on
 * leaving. A picture without layers falls back to a flat plate.
 */

/** The subject in the main picture (u right, v down). */
const subject: [number, number] = [0.49, 0.42];

/**
 * The largest plate rectangle with the stage's aspect, centred on the
 * subject and kept inside the picture (flat-plate fallback and the story's
 * arrival frame).
 */
export function subjectRect(
  stageAspect: number,
  artAspect: number,
  focus: [number, number] = subject,
): Rect {
  const inset = 0.02;
  let h = 1 - inset * 2;
  let w = (stageAspect * h) / artAspect;
  if (w > 1 - inset * 2) {
    w = 1 - inset * 2;
    h = (w * artAspect) / stageAspect;
  }
  const place = (value: number, size: number) =>
    Math.min(1 - inset - size, Math.max(inset, value - size / 2));
  const u0 = place(focus[0], w);
  const v0 = place(focus[1], h);
  return [u0, v0, u0 + w, v0 + h];
}

const fov = 30;

type View = {
  diorama: Diorama;
  release: () => void;
  fade: Tween;
  /** A glint crosses the Shop's painted gems each time it is shown (Full). */
  effect: StopEffect | null;
};

const createPortalScene: SceneFactory = (context) => {
  const scene = new Scene();
  const camera = new PerspectiveCamera(fov, 1, 0.1, 60);
  const probe = new PerspectiveCamera(fov, 1, 0.1, 60);
  const full = context.tier === "full" && !context.minimal;
  const minimal = context.minimal;
  // Retina desktops preview services with the story's 2560 w cuts, so the
  // story reuses them from the cache instead of loading a second cut.
  const retina = full && (window.devicePixelRatio || 1) >= 1.5;
  let main: View | null = null;
  /** The main picture's layers, kept to reload it after `suspend`. */
  let mainLayers: ReturnType<typeof layersFor> = null;
  let mainReleased = false;
  /** Bumped by every suspend, so a reload that lands late is let go. */
  let generation = 0;
  const currentGeneration = () => generation;
  const isDisposed = () => disposed;
  let flat: Backdrop | null = null;
  let flatArt: Texture | null = null;
  let flatUrl: string | null = null;
  let aspect = 1;
  let disposed = false;
  let model: PortalModel | null = null;
  const views = new Map<string, View | "loading" | "failed">();
  const rest = { position: new Vector3(0, 0, 8), target: new Vector3() };
  const look = new Damped([0, 0]);
  const entrance = new Tween(1);
  let entranceStarted = false;
  let pointerInside = false;
  let leaveAt = 0;
  let wanted: ServiceView | null = null;
  let wantedAt = 0;
  let shown: ServiceView | null = null;
  /** Scene units the camera may slide sideways with the pointer. */
  let slide = 0.2;
  let stageHeight = 1;
  const pixels = () =>
    (stageHeight * context.renderer.getPixelRatio()) /
    (2 * Math.tan((camera.fov * Math.PI) / 360));

  let resolveReady: () => void = () => undefined;
  let failReady: (cause: unknown) => void = () => undefined;
  const ready = new Promise<void>((resolve, reject) => {
    resolveReady = resolve;
    failReady = reject;
  });

  /** A service view shares the main view's rest eye. */
  const place = (view: View) => {
    const own = view.diorama.rest(aspect, [0.5, 0.5], 0.9);
    view.diorama.arrange(own.eye);
    view.diorama.group.position.copy(rest.position).sub(own.eye);
    const diorama = view.diorama;
    view.effect?.layout({
      at: (layer, u, v) =>
        diorama.point(layer, u, v).add(diorama.group.position),
      span: (layer) => diorama.height * diorama.scaleOf(layer),
      eye: rest.position.clone(),
    });
  };

  /** Rest frame for this stage; every view is arranged for the same eye. */
  const frameRest = () => {
    if (main) {
      const { eye, target } = main.diorama.rest(aspect, subject, 0.9);
      rest.position.copy(eye);
      rest.target.copy(target);
      main.diorama.arrange(eye);
      views.forEach((view) => {
        if (typeof view !== "string") place(view);
      });
      slide = Math.min(0.25, main.diorama.height * 0.04);
      return;
    }
    if (!flat) return;
    const image = flatArt?.image as { width?: number; height?: number } | null;
    const [u0, v0, u1, v1] = subjectRect(
      aspect,
      (image?.width ?? 16) / (image?.height ?? 9),
    );
    probe.fov = camera.fov;
    probe.aspect = aspect;
    probe.updateProjectionMatrix();
    const fit = fitToBox(
      probe,
      new Box3().setFromPoints([flat.point(u0, v0), flat.point(u1, v1)]),
      new Vector3(0, 0, 1),
      1,
    );
    rest.position.copy(fit.position);
    rest.target.copy(fit.target);
  };

  /** Service pictures, most recently shown first. */
  let recent: string[] = [];
  /** A Retina preview waiting for the previous one to fade out. */
  let deferred: ServiceView | null = null;
  let nextClip = 0;
  /**
   * Keep at most two service dioramas (Light: one) besides the main one,
   * releasing the least recently shown that is fully faded out, so decoded
   * textures stay inside the §15.1 GPU budget.
   */
  const trim = (cap: number, keep: string | null, force = false) => {
    const loaded = [...views.entries()].filter(
      (entry): entry is [string, View] => typeof entry[1] !== "string",
    );
    if (loaded.length <= cap) return;
    const order = (url: string) => {
      const index = recent.indexOf(url);
      return index < 0 ? Infinity : index;
    };
    // Least recently shown first; a view still fading stays until its fade
    // ends (the next frames retry), unless the stage is being suspended.
    const candidates = loaded
      .filter(
        ([url, view]) => url !== keep && (force || view.fade.value <= 0.001),
      )
      .sort((a, b) => order(b[0]) - order(a[0]));
    for (const [url, view] of candidates.slice(0, loaded.length - cap)) {
      scene.remove(view.diorama.group);
      view.diorama.dispose();
      view.release();
      if (view.effect) scene.remove(view.effect.group);
      view.effect?.dispose();
      views.delete(url);
    }
  };
  // Retina cuts are 2.5× the texels: one preview at a time (§15.1).
  const cap = full && !retina ? 2 : 1;
  /** Make room for `incoming` (before its load) or re-check after it. */
  const evict = (incoming: string) => {
    trim(views.has(incoming) ? cap : cap - 1, incoming);
  };

  /** Crossfade to a service's own diorama, or back to the main one. */
  const preview = (view: ServiceView | null, now: number) => {
    const duration = minimal ? 0 : 300;
    // eslint-disable-next-line security/detect-object-injection -- Closed ServiceView union.
    const url = view ? model?.plates.views[view] : undefined;
    const layers = layersFor(url ?? null, { retina });
    views.forEach((entry, key) => {
      if (typeof entry !== "string") {
        entry.fade.set(key === url ? 1 : 0, now, duration);
        if (key === url && full) entry.effect?.trigger(now + duration);
      }
    });
    const ready = url ? views.get(url) : undefined;
    main?.fade.set(ready && typeof ready !== "string" ? 0 : 1, now, duration);
    if (url) recent = [url, ...recent.filter((item) => item !== url)];
    if (!url || !layers || views.has(url)) return;
    // Retina: the next preview loads only once the previous one has faded
    // out (the main picture shows meanwhile), so two Retina previews are
    // never held beside the main picture (§15.1).
    const fading = [...views.entries()].some(
      ([key, entry]) =>
        key !== url && typeof entry !== "string" && entry.fade.value > 0.001,
    );
    if (retina && fading) {
      deferred = view;
      return;
    }
    deferred = null;
    evict(url);
    // Loaded once per picture; a failed load is not retried.
    views.set(url, "loading");
    void loadDiorama(context.cache, layers, { fov, depth: 2.4 }).then(
      (result) => {
        if (!result) {
          views.set(url, "failed");
          return;
        }
        if (disposed) {
          result.diorama.dispose();
          result.release();
          return;
        }
        // Each picture paints in its own band (far, mid, near, then its
        // effects) after the main one, so the stencil clip of one never
        // hides another's layers during a crossfade.
        const band = 1 + (nextClip++ % 200);
        result.diorama.setOrder(band * 100);
        result.diorama.setClip(1 + band);
        const entry: View = {
          ...result,
          fade: new Tween(0),
          effect:
            full && view === "shop"
              ? effectFor(view, band * 100, pixels, { glintOnly: true })
              : null,
        };
        if (entry.effect) scene.add(entry.effect.group);
        for (const layer of ["far", "mid", "near"] as const)
          entry.diorama.setOpacity(layer, 0);
        scene.add(entry.diorama.group);
        place(entry);
        views.set(url, entry);
        // Quick hovers can start several loads: re-check the cap on arrival.
        evict(url);
        if (shown === view) {
          entry.fade.set(1, performance.now(), duration);
          main?.fade.set(0, performance.now(), duration);
          entry.effect?.trigger(performance.now() + duration);
        }
        context.invalidate();
      },
    );
  };

  const build = async (first: PortalModel) => {
    const layers = layersFor(first.plates.art);
    mainLayers = layers;
    if (layers) {
      const result = await loadDiorama(context.cache, layers, {
        fov,
        depth: 2.4,
      });
      if (disposed) {
        result?.diorama.dispose();
        result?.release();
        failReady(new Error("disposed"));
        return;
      }
      if (result) {
        result.diorama.setOrder(0);
        result.diorama.setClip(1);
        main = { ...result, fade: new Tween(1), effect: null };
        scene.add(main.diorama.group);
      }
    }
    if (!main) {
      // No layers (another game's art): a flat picture plate.
      flatUrl = first.plates.art;
      flatArt = flatUrl
        ? await context.cache.texture(flatUrl).catch(() => null)
        : null;
      if (disposed) {
        failReady(new Error("disposed"));
        return;
      }
      if (!flatArt) {
        failReady(new Error("art unavailable"));
        return;
      }
      const image = flatArt.image as { width?: number; height?: number } | null;
      flat = createBackdrop({
        aspect: (image?.width ?? 16) / (image?.height ?? 9),
      });
      flat.setLayer("a", flatArt, [0, 0, 1, 1]);
      scene.add(flat.mesh);
    }
    frameRest();
    if (first.entrance && !minimal) entrance.jump(0);
    resolveReady();
  };

  const instance: SceneInstance = {
    scene,
    camera,
    ready,
    update(next: SceneModel, first) {
      if (next.type !== "portal") return;
      model = next;
      if (first) {
        void build(next).catch((cause: unknown) => {
          failReady(cause);
        });
        return;
      }
      if (next.view !== wanted) {
        wanted = next.view;
        // 120 ms hover intent; 400 ms before returning to the main picture.
        wantedAt = performance.now() + (next.view === null ? 400 : 120);
      }
      context.invalidate();
    },
    frame(dt, now) {
      if (!main && !flat) return false;
      const allowed = full && !context.paused?.();
      let more = false;
      if (entrance.value < 1 && !entranceStarted) {
        entranceStarted = true;
        entrance.set(1, now, durations.entrance);
      }
      if (entrance.step(now)) more = true;
      if (wanted !== shown && now >= wantedAt) {
        shown = wanted;
        preview(shown, now);
      } else if (wanted !== shown) more = true;
      else if (deferred !== null) {
        // Retry the waiting preview each frame until it can load.
        if (deferred === shown) preview(shown, now);
        else deferred = null;
        more = true;
      }
      if (main) {
        if (main.fade.step(now)) more = true;
        for (const layer of ["far", "mid", "near"] as const)
          main.diorama.setOpacity(layer, main.fade.value);
      }
      // The cap holds once fades end (a view fading out is released then).
      trim(
        cap,
        // eslint-disable-next-line security/detect-object-injection -- Closed ServiceView union.
        shown ? (model?.plates.views[shown] ?? null) : null,
      );
      views.forEach((view) => {
        if (typeof view === "string") return;
        if (view.fade.step(now)) more = true;
        for (const layer of ["far", "mid", "near"] as const)
          view.diorama.setOpacity(layer, view.fade.value);
        if (view.effect) {
          view.effect.group.visible = view.fade.value > 0.5;
          // Bounded burst; the Pause preference stops and clears it.
          if (view.effect.step(now, allowed)) more = true;
        }
      });
      if (full) {
        if (!pointerInside && leaveAt && now >= leaveAt) {
          look.target = [0, 0];
          leaveAt = 0;
        }
        if (look.step(dt, 350)) more = true;
        if (leaveAt) more = true;
      }
      // Entrance: the camera dollies in, a little low.
      const e = easeEnter(entrance.value);
      const offset = new Vector3(
        (look.value[0] ?? 0) * slide,
        (look.value[1] ?? 0) * slide * 0.6 - (1 - e) * 0.15,
        (1 - e) * rest.position.z * 0.12,
      );
      camera.position.copy(rest.position).add(offset);
      // Sliding the eye while looking straight ahead keeps the far layer
      // nearly still and moves the near one: parallax without rotation.
      camera.lookAt(
        rest.target.clone().add(new Vector3(offset.x, offset.y, 0)),
      );
      flat?.setMist(full ? 0.5 : 0.3, 0);
      return more;
    },
    resize(width, height) {
      aspect = width / height;
      stageHeight = height;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      frameRest();
    },
    pointer(event, phase) {
      if (!full || event.pointerType !== "mouse") return;
      if (phase === "leave") {
        pointerInside = false;
        leaveAt = performance.now() + 400;
        return;
      }
      if (phase !== "move") return;
      pointerInside = true;
      leaveAt = 0;
      const rect = context.element.getBoundingClientRect();
      const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      look.target = [nx, -ny];
    },
    suspend() {
      // Not drawn: release every service picture (they reload on hover)
      // and the main one (it reloads before the stage is drawn again), so
      // a hidden hero holds no GPU memory beside the story (§15.1; the
      // story's Retina pictures need the room).
      generation += 1;
      trim(0, null, true);
      wanted = null;
      shown = null;
      if (main) {
        scene.remove(main.diorama.group);
        main.diorama.dispose();
        main.release();
        main = null;
        mainReleased = true;
      }
    },
    async resume() {
      if (!mainReleased || !mainLayers || disposed) return;
      const mine = generation;
      const result = await loadDiorama(context.cache, mainLayers, {
        fov,
        depth: 2.4,
      });
      // Read through a function: both change while the load is awaited.
      if (isDisposed() || mine !== currentGeneration()) {
        result?.diorama.dispose();
        result?.release();
        return;
      }
      if (!result) throw new Error("art unavailable");
      mainReleased = false;
      result.diorama.setOrder(0);
      result.diorama.setClip(1);
      main = { ...result, fade: new Tween(1), effect: null };
      scene.add(main.diorama.group);
      frameRest();
    },
    dispose() {
      disposed = true;
      main?.diorama.dispose();
      main?.release();
      views.forEach((view) => {
        if (typeof view === "string") return;
        view.effect?.dispose();
        view.diorama.dispose();
        view.release();
      });
      flat?.dispose();
      if (flatUrl) context.cache.release(`tex:${flatUrl}`);
    },
  };
  return instance;
};

export default createPortalScene;
