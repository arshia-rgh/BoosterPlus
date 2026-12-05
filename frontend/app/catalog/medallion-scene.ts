import {
  CircleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoToneMapping,
  PerspectiveCamera,
  PMREMGenerator,
  SRGBColorSpace,
  Scene,
  TextureLoader,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
  type Texture,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { rankFamilies, type RankFamily } from "./rank-emblem";

/**
 * The endpoint medallions' scene (BT-10b, threejs §4; owner OA-2, 20 November
 * 2026: "Ship 3D coins."): a procedural coin, diameter 1.0 and thickness
 * 0.16, faced with the licensed asset-1 emblem sprite. No glTF files (asset 5
 * is not commissioned) and no HDR (asset 6): RoomEnvironment lights it.
 * Loaded only through medallion-loader.ts, on the Full tier.
 *
 * One shared WebGLRenderer on its own canvas draws each endpoint in turn and
 * copies the frame into that endpoint's 2D canvas, so the two endpoints never
 * hold two WebGL contexts. Frames are drawn on demand only: a first frame, a
 * resize, a context restore, and the ≤ 360 ms turn when the endpoint's rank
 * family changes. Nothing runs at rest.
 *
 * The face is unlit (MeshBasicMaterial, no tone mapping, sRGB output), so at
 * rest its colour equals the flat emblem's. The rim (steel) and the coin's
 * flat plates (dark green) are metal (MeshStandardMaterial), lit by
 * RoomEnvironment. The review build's second look (direct lights) and its
 * switches are not shipped.
 *
 * The storefront build prunes three's shaders (scripts/three-shader-prune.mjs).
 * This scene must stay inside what it keeps: only MeshStandardMaterial,
 * MeshBasicMaterial and RoomEnvironment's MeshLambertMaterial; no
 * scene.background; no shadows, fog, skinning, morphs or logarithmic depth;
 * no material map other than `map` and the environment map.
 */

/** The sprite cell of a family: 10 square cells, left to right. */
export function faceCell(family: string) {
  const index = rankFamilies.indexOf(family as RankFamily);
  return index < 0 ? null : { offset: index / rankFamilies.length };
}

/**
 * A box drawn at more device pixels than the 2D sheet's cell (the 160 px
 * home pair and rank-up coins, D10, build 27) takes this family's own
 * 320 px face file instead of the sheet cell: 13–22 KB each, loaded first
 * for the faces on screen (D10: two shown first, ≤ 130 KB); the home pair
 * then warms the rest at idle (warmFaces).
 */
export function faceFile(family: string) {
  return faceCell(family)
    ? `/artwork/mlbb-ranks/face-320-v2-${family}.webp`
    : null;
}

/** The turn: ≤ 360 ms, eased out; half-way is the face swap. */
export const turnMs = 360;
export function turnAngle(elapsed: number) {
  const t = Math.min(1, Math.max(0, elapsed / turnMs));
  const eased = 1 - (1 - t) ** 3;
  return eased * Math.PI;
}

/**
 * Whether this frame ends the turn (round 11, uxpro N-7): the turn finishes
 * on the last frame within 360 ms, not on the first frame after it. So it
 * ends when the next frame could pass `turnMs`. "Could": the next gap is
 * taken as one and a half measured frame gaps (clamped to 4–50 ms), so a
 * frame that comes a little late (frames of 15.5–19 ms alternate on the
 * review GPU) still never lands past 360 ms. By then the eased angle is
 * within 0.01% of the half turn at 60 Hz, so the final frame shows no
 * visible jump.
 */
export function turnEnds(elapsed: number, frameGap: number) {
  const gap = Math.min(50, Math.max(4, frameGap));
  return elapsed >= turnMs || elapsed + gap * 1.5 > turnMs;
}

/**
 * Finished turns on the turn's own clock, for the frame-timing acceptance
 * check (round 11, threejs N-1: measure the turn from its own start, not
 * from its first copy). `start` is the attach or family change, `end` the
 * animation-frame time of the final frame. The last 20 only.
 */
const turnLog: {
  endpoint: string;
  start: number;
  end: number;
  frames: number;
}[] = [];
export function medallionTurns() {
  return turnLog.map((turn) => ({ ...turn }));
}

const diameter = 1;
const thickness = 0.16;
// Neutral steel: never champagne (money only) or jade (actions only).
const rimColor = 0xc9d3cd;
// The coin's flat plates, dark green metal (owner, 20 November: "Try a
// darker plate"). They show through the sprite's transparent corners, so
// the base colour is calibrated on the GPU to render face-on under
// RoomEnvironment close to the emblem box's --surface-2 (#12241d): #07110d
// draws #162720. The steel stays on the rim edge only.
const plateColor = 0x07110d;
// 18° (≤ 20°, threejs §4). At rest the coin's front face spans the
// endpoint box exactly, as the flat sprite cell does.
const fov = 18;
const distance =
  diameter / 2 / Math.tan(((fov / 2) * Math.PI) / 180) + thickness / 2;

type View = {
  box: HTMLElement;
  canvas: HTMLCanvasElement;
  family: string;
  shown: string;
  endpoint: string;
  turnFrom: number | null;
  /** The previous turn frame's time, for the frame gap (turnEnds). */
  turnLast: number | null;
  /** Frames drawn in the current turn (diagnostics: medallionTurns). */
  turnFrames: number;
  ready: boolean;
  /**
   * Needs a frame: not drawn yet, resized or restored. A frame draws only
   * dirty or turning endpoints, so one endpoint's turn never redraws the
   * other (build 13: the unchanged endpoint redrew all 23 turn frames).
   */
  dirty: boolean;
};

type Shared = {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  coin: Group;
  front: MeshBasicMaterial;
  back: MeshBasicMaterial;
  faces: Map<string, Texture>;
  /** Per-family 320 px faces (faceFile); null while loading. */
  files: Map<string, Texture | null>;
  sprite: Texture | null;
  /** The sheet requested for `sprite` (the first endpoint's emblem). */
  spriteSource: string | null;
  lost: boolean;
  frame: number;
  views: Set<View>;
  resize: ResizeObserver | null;
  /** A release waiting for the end of this task (see detach). */
  releaseTimer: number;
};

let shared: Shared | null = null;

function build(): Shared {
  const canvas = document.createElement("canvas");
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
  });
  renderer.toneMapping = NoToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const camera = new PerspectiveCamera(fov, 1, 0.1, 10);
  camera.position.set(0, 0, distance);

  const metal = new MeshStandardMaterial({
    color: rimColor,
    metalness: 1,
    roughness: 0.38,
  });
  const plate = new MeshStandardMaterial({
    color: plateColor,
    metalness: 1,
    roughness: 0.38,
  });
  const radius = diameter / 2;
  const rim = new Mesh(
    new CylinderGeometry(radius, radius, thickness, 96, 1, true),
    metal,
  );
  rim.rotation.x = Math.PI / 2;
  const disc = new CircleGeometry(radius, 96);
  const plateFront = new Mesh(disc, plate);
  plateFront.position.z = thickness / 2;
  const plateBack = new Mesh(disc, plate);
  plateBack.position.z = -thickness / 2;
  plateBack.rotation.y = Math.PI;
  // The emblem decals, unlit and full size (the sprite cell fills the box,
  // as in 2D), just above each plate so they never z-fight.
  const front = new MeshBasicMaterial({ transparent: true, depthWrite: false });
  const back = new MeshBasicMaterial({ transparent: true, depthWrite: false });
  const decal = new CircleGeometry(radius, 96);
  const faceFront = new Mesh(decal, front);
  faceFront.position.z = thickness / 2 + 0.001;
  const faceBack = new Mesh(decal, back);
  faceBack.position.z = -thickness / 2 - 0.001;
  faceBack.rotation.y = Math.PI;
  const coin = new Group();
  coin.add(rim, plateFront, plateBack, faceFront, faceBack);
  scene.add(coin);

  const state: Shared = {
    renderer,
    scene,
    camera,
    coin,
    front,
    back,
    faces: new Map(),
    files: new Map(),
    sprite: null,
    spriteSource: null,
    lost: false,
    frame: 0,
    views: new Set(),
    releaseTimer: 0,
    resize:
      typeof ResizeObserver === "function"
        ? new ResizeObserver((entries) => {
            for (const entry of entries)
              for (const view of state.views)
                if (view.box === entry.target) view.dirty = true;
            schedule();
          })
        : null,
  };
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    state.lost = true;
    // Back to the 2D emblems until the context returns (round 10, H2): the
    // copies are cleared too, so no stale coin frame remains if the context
    // never comes back (medallion.css also hides a copy that isn't ready).
    for (const view of state.views) {
      view.ready = false;
      delete view.box.dataset.medallion;
      view.canvas
        .getContext("2d")
        ?.clearRect(0, 0, view.canvas.width, view.canvas.height);
    }
  });
  canvas.addEventListener("webglcontextrestored", () => {
    state.lost = false;
    for (const view of state.views) view.dirty = true;
    schedule();
  });
  return state;
}

/**
 * The face sheet: the very file the endpoint's 2D emblem already shows (its
 * <img> currentSrc, which the <picture> chose by format and pixel ratio, so
 * the browser has it cached). Only a box larger than its cell downloads
 * its own faces (faceFile, D10). With no loaded emblem picture (its 2D
 * fallback icon) there is no face, nothing is drawn and the 2D fallback
 * stays.
 */
function loadSprite(state: Shared, box: HTMLElement) {
  if (state.spriteSource) return;
  const image = box.querySelector("img");
  if (!image) return;
  // Not decoded yet (an in-app navigation): try again once it is.
  if (!image.complete || !image.naturalWidth || !image.currentSrc) {
    image.addEventListener("load", schedule, { once: true });
    return;
  }
  const source = image.currentSrc;
  state.spriteSource = source;
  new TextureLoader().load(source, (sheet) => {
    sheet.colorSpace = SRGBColorSpace;
    if (shared !== state) {
      sheet.dispose();
      return;
    }
    state.sprite = sheet;
    schedule();
  });
}

/** Requests a family's 320 px face once; an endpoint showing it redraws. */
function loadFace(state: Shared, family: string) {
  const file = faceFile(family);
  if (!file || state.files.has(family)) return;
  state.files.set(family, null);
  new TextureLoader().load(file, (texture) => {
    texture.colorSpace = SRGBColorSpace;
    if (shared !== state) {
      texture.dispose();
      return;
    }
    state.files.set(family, texture);
    // A warmed face is not on screen: only an endpoint showing it redraws.
    for (const view of state.views)
      if (view.family === family || view.shown === family) view.dirty = true;
    schedule();
  });
}

function face(state: Shared, family: string, hi: boolean) {
  const cell = faceCell(family);
  if (!state.sprite || !cell) return null;
  if (hi) {
    loadFace(state, family);
    const file = state.files.get(family);
    if (file) return file;
    // Still loading, or failed: the sheet cell draws meanwhile, so a rank
    // change never waits for the network (owner, 4 December 2026).
  }
  let texture = state.faces.get(family);
  if (!texture) {
    texture = state.sprite.clone();
    texture.repeat.set(1 / rankFamilies.length, 1);
    texture.offset.set(cell.offset, 0);
    texture.needsUpdate = true;
    state.faces.set(family, texture);
  }
  return texture;
}

/**
 * A picker's coin (inside [data-medallion-warm], the home pair) can turn to
 * any rank, so once its first frame is drawn the other families' 320 px
 * faces load at idle: 183 KB in all, and the first view stays the faces on
 * screen (D10). The first change to a rank then turns sharp, at once.
 */
function warmFaces(state: Shared, box: HTMLElement) {
  if (!box.closest("[data-medallion-warm]")) return;
  const warm = () => {
    if (shared === state)
      for (const family of rankFamilies) loadFace(state, family);
  };
  if (typeof window.requestIdleCallback === "function")
    window.requestIdleCallback(warm, { timeout: 2000 });
  else window.setTimeout(warm, 200);
}

function draw(state: Shared, view: View, now: number) {
  if (!state.sprite) loadSprite(state, view.box);
  // The layout box, not the drawn one: the home plate tilts its discs, and
  // a transformed box a hair over the sheet's cell would ask for the file.
  const bounds = view.box.getBoundingClientRect();
  const rect = {
    width: view.box.offsetWidth || bounds.width,
    height: view.box.offsetHeight || bounds.height,
  };
  if (!rect.width || !rect.height) return false;
  const ratio = state.renderer.getPixelRatio();
  // The sheet cell is the sheet's height; a box drawn larger takes the file.
  const hi =
    !!state.sprite &&
    rect.width * ratio > (state.sprite.image as { height: number }).height;
  if (
    view.turnFrom !== null &&
    !(face(state, view.shown, hi) && face(state, view.family, hi))
  ) {
    // A face still loading: the turn starts when both faces are in.
    view.turnFrom = now;
    return false;
  }
  state.renderer.setSize(rect.width, rect.height, false);
  state.camera.aspect = rect.width / rect.height;
  state.camera.updateProjectionMatrix();
  let angle = 0;
  let turning = false;
  if (view.turnFrom !== null) {
    const elapsed = now - view.turnFrom;
    const gap = view.turnLast === null ? 1000 / 60 : now - view.turnLast;
    view.turnLast = now;
    view.turnFrames += 1;
    angle = turnAngle(elapsed);
    turning = !turnEnds(elapsed, gap);
    if (!turning) {
      // The turn ends face-on with the new family on the front.
      turnLog.push({
        endpoint: view.endpoint,
        start: view.turnFrom,
        end: now,
        frames: view.turnFrames,
      });
      if (turnLog.length > 20) turnLog.shift();
      view.turnFrames = 0;
      view.turnFrom = null;
      view.turnLast = null;
      view.shown = view.family;
      angle = 0;
    }
  }
  const shownFace = face(state, view.shown, hi);
  const nextFace = face(state, view.family, hi);
  if (!shownFace || !nextFace) return false;
  state.front.map = shownFace;
  state.back.map = nextFace;
  state.front.needsUpdate = state.back.needsUpdate = true;
  state.coin.rotation.y = angle;
  state.renderer.render(state.scene, state.camera);
  const width = Math.round(rect.width * ratio);
  const height = Math.round(rect.height * ratio);
  if (view.canvas.width !== width) view.canvas.width = width;
  if (view.canvas.height !== height) view.canvas.height = height;
  const context = view.canvas.getContext("2d");
  if (!context) return false;
  context.clearRect(0, 0, width, height);
  context.drawImage(state.renderer.domElement, 0, 0, width, height);
  view.dirty = false;
  if (!view.ready) {
    view.ready = true;
    view.box.dataset.medallion = "ready";
    if (hi) warmFaces(state, view.box);
  }
  return turning;
}

/**
 * Whether an endpoint draws in this animation frame: only when it is dirty
 * (not drawn yet, resized, restored, family changed) or turning. An
 * unchanged endpoint never redraws during the other endpoint's turn
 * (build 13 found the current coin redrawing all 23 frames of the goal's).
 */
export function needsFrame(view: { dirty: boolean; turnFrom: number | null }) {
  return view.dirty || view.turnFrom !== null;
}

function schedule() {
  const state = shared;
  if (!state || state.frame) return;
  state.frame = requestAnimationFrame((now) => {
    state.frame = 0;
    if (state.lost) return;
    let again = false;
    for (const view of state.views)
      if (needsFrame(view) && draw(state, view, now)) again = true;
    if (again) schedule();
  });
}

/**
 * Arrival turns (parent's ruling on the build 12 finding, 20 November; the
 * owner approved "each endpoint turns once (≤ 360 ms) when you change a
 * rank"). On the track every rank family has its own stop, so a rank change
 * moves an endpoint to another stop: its medallion there is a new
 * attachment. Each ladder remembers the family its endpoints last showed;
 * an endpoint arriving with a different family turns once from that family
 * to its own. A ladder seen for the first time (a page load, a navigation)
 * has no memory, so nothing turns on first load. Keyed by the ladder
 * element, so it is forgotten with the ladder.
 */
const lastShown = new WeakMap<Element, Map<string, string>>();

/** The ladder an endpoint box belongs to (the box itself if none). */
export function endpointScope(box: Element) {
  return box.closest(".rank-ladder") ?? box;
}

/** Remembers the family an endpoint of `scope` showed last. */
export function rememberEndpoint(
  scope: Element,
  endpoint: string,
  family: string,
) {
  let families = lastShown.get(scope);
  if (!families) {
    families = new Map();
    lastShown.set(scope, families);
  }
  families.set(endpoint, family);
}

/**
 * The family an arriving endpoint turns from, or null for no turn: only
 * when this ladder's endpoint last showed another family.
 */
export function arrivalFrom(scope: Element, endpoint: string, family: string) {
  const previous = lastShown.get(scope)?.get(endpoint);
  return previous && previous !== family ? previous : null;
}

export type MedallionHandle = {
  setFamily: (family: string) => void;
  /**
   * The rank-up moment (P-3): `rest` shows a face still, `turn` turns once
   * from the face shown to the endpoint's family.
   */
  rest: (face: string) => void;
  turn: () => void;
  detach: () => void;
};

/**
 * Attaches an endpoint: its box and its own 2D canvas. `initial` is the face
 * shown at rest until `turn` (the rank-up moment's starting rank); with it,
 * no arrival turn plays.
 */
export function attachMedallion(
  box: HTMLElement,
  canvas: HTMLCanvasElement,
  family: string,
  endpoint = "goal",
  initial?: string,
): MedallionHandle {
  shared ??= build();
  const state = shared;
  // A stop change detaches one endpoint and attaches another in the same
  // commit: keep the renderer rather than release and rebuild it.
  window.clearTimeout(state.releaseTimer);
  state.releaseTimer = 0;
  const scope = endpointScope(box);
  const from = initial ? null : arrivalFrom(scope, endpoint, family);
  const view: View = {
    box,
    canvas,
    family,
    endpoint,
    shown: initial ?? from ?? family,
    turnFrom: from ? performance.now() : null,
    turnLast: null,
    turnFrames: 0,
    ready: false,
    dirty: true,
  };
  rememberEndpoint(scope, endpoint, family);
  state.views.add(view);
  loadSprite(state, box);
  state.resize?.observe(box);
  // The first frame now, before the browser paints (Medallion attaches in
  // a layout effect), so an arriving endpoint never shows its 2D emblem for
  // a frame first. Then frames on demand: only while the turn runs.
  if (!state.lost && state.sprite && draw(state, view, performance.now()))
    schedule();
  else if (!view.ready) schedule();
  return {
    setFamily(next) {
      if (next === view.family) return;
      view.family = next;
      rememberEndpoint(scope, endpoint, next);
      // A first frame not drawn yet shows the new family directly.
      if (!view.ready) view.shown = next;
      else {
        view.turnFrom = performance.now();
        view.turnLast = null;
        view.turnFrames = 0;
      }
      view.dirty = true;
      schedule();
    },
    rest(next) {
      view.shown = next;
      view.turnFrom = null;
      view.turnLast = null;
      view.turnFrames = 0;
      view.dirty = true;
      schedule();
    },
    turn() {
      if (view.shown === view.family) return;
      view.turnFrom = performance.now();
      view.turnLast = null;
      view.turnFrames = 0;
      view.dirty = true;
      schedule();
    },
    detach() {
      state.views.delete(view);
      state.resize?.unobserve(box);
      delete box.dataset.medallion;
      if (state.views.size) return;
      // Last endpoint gone: release the context and every resource at the
      // end of this task, unless an endpoint attaches first (a stop change).
      window.clearTimeout(state.releaseTimer);
      state.releaseTimer = window.setTimeout(() => {
        state.releaseTimer = 0;
        if (state.views.size || shared !== state) return;
        release(state);
        shared = null;
      }, 0);
    },
  };
}

/** Releases every resource of a scene and its WebGL context. */
function release(state: Shared) {
  cancelAnimationFrame(state.frame);
  state.resize?.disconnect();
  for (const texture of state.faces.values()) texture.dispose();
  for (const texture of state.files.values()) texture?.dispose();
  state.sprite?.dispose();
  state.front.map?.dispose();
  state.back.map?.dispose();
  state.scene.environment?.dispose();
  state.scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const mesh = object as Mesh<BufferGeometry, Material>;
    mesh.geometry.dispose();
    mesh.material.dispose();
  });
  state.renderer.dispose();
  state.renderer.forceContextLoss();
}

/**
 * Diagnostics for scripts/check-scene-lifecycle.mjs: the live renderer's
 * memory (three's renderer.info), or `disposed` when no endpoint is
 * attached. Reads state only; never creates a renderer.
 */
export function medallionMemory() {
  const state = shared;
  if (!state)
    return {
      disposed: true,
      geometries: 0,
      textures: 0,
      programs: 0,
      held: [] as string[],
    };
  const { geometries, textures } = state.renderer.info.memory;
  return {
    disposed: false,
    geometries,
    textures,
    programs: state.renderer.info.programs?.length ?? 0,
    held: [...state.faces.keys(), ...state.files.keys()],
  };
}

/**
 * Diagnostics for scripts/check-medallion-shaders.mjs: compiles the
 * medallion scene on a throwaway renderer and reports every program's link
 * status and info log. Called only by that check.
 */
export function medallionShaderReport() {
  const state = build();
  try {
    // A placeholder face so the map path compiles too.
    const blank = new TextureLoader().load(
      "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
    );
    blank.colorSpace = SRGBColorSpace;
    state.front.map = blank;
    state.back.map = blank;
    state.renderer.compile(state.scene, state.camera);
    state.renderer.render(state.scene, state.camera);
    const gl = state.renderer.getContext();
    return [
      {
        light: "room" as const,
        programs:
          state.renderer.info.programs?.map((program) => {
            const { program: handle, type } = program as unknown as {
              program: WebGLProgram;
              type?: string;
            };
            // three names a program after material.name (empty here); its
            // type is the material type (MeshStandardMaterial, ...).
            return {
              name: type || program.name,
              linked: gl.getProgramParameter(handle, gl.LINK_STATUS) === true,
              log: gl.getProgramInfoLog(handle) ?? "",
            };
          }) ?? [],
      },
    ];
  } finally {
    release(state);
  }
}
