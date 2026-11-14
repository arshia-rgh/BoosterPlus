import {
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector3,
  type Texture,
} from "three";
import { hex } from "./palette";
import type {
  MomentModel,
  SceneFactory,
  SceneInstance,
  SceneModel,
} from "./types";
import { acquireKit, addLights } from "./world/materials";
import { Pieces } from "./world/objects";
import { loadDiorama, type Diorama } from "./world/diorama";
import { createGlow, type Glow } from "./world/effects";
import { layersFor } from "./assets";
import { along, bridgePath } from "../home/climb-path";
import {
  clamp01,
  durations,
  easeEnter,
  easeStandard,
  lerp,
} from "./world/motion";

/**
 * Confirmation moments (threejs-experience-spec §10.3, revised by the skill
 * decisions of 13 November 2026). Presentation of a state the server already
 * confirmed: the scene receives only kind, variant, object, target family
 * and diamond tier (§14.6), plays once from a still camera, and then holds
 * its final frame. For a game with the Handoff picture (H1) the moment is
 * that picture as a diorama, and the ordered object arrives at its lit gate
 * along the painted bridge; the ledge and box objects are gone. A neutral
 * game keeps a plain dark ground.
 *
 * - payment, 1,600 ms: 0–200 fade in (the host's canvas fade), 200–1,200 the
 *   picture lightens from dusk and the gate lights, 600–1,600 the ordered
 *   object travels the bridge to the gate. The trail stays unlit: nothing
 *   has been played.
 * - request, 900 ms: the picture stays at dusk; the gate takes a low light
 *   (received, not started). No object.
 * - completed, 900 ms: the object stands at the gate; the trail lights in
 *   climb order along the bridge up to it.
 */

/** Where the camera looks in the picture: the bridge and the gate. */
const focus: [number, number] = [0.3, 0.6];
const fov = 30;
const dashCount = 12;

type Timeline = {
  duration: number;
  dawn?: [number, number];
  travel?: [number, number];
  path?: [number, number];
};

const timelines: Record<MomentModel["kind"], Timeline> = {
  payment: {
    duration: durations.moment,
    dawn: [200, 1200],
    travel: [600, 1600],
  },
  request: { duration: durations.momentShort, dawn: [0, 900] },
  completed: { duration: durations.momentShort, path: [200, 900] },
};

function phase(range: [number, number] | undefined, t: number) {
  if (!range) return 1;
  return clamp01((t - range[0]) / Math.max(1, range[1] - range[0]));
}

const createMomentScene: SceneFactory = (context) => {
  const scene = new Scene();
  const camera = new PerspectiveCamera(fov, 1, 0.05, 40);
  const kit = acquireKit(context);
  addLights(scene).intensity = 0;
  const key = new DirectionalLight(hex("green-50"), 1.2);
  key.position.set(-2, 4, 6);
  scene.add(key, key.target);
  const pieces = new Pieces(kit);
  let diorama: Diorama | null = null;
  let releaseDiorama: (() => void) | null = null;
  let ground: Mesh | null = null;
  let model: MomentModel | null = null;
  let atlasUrl: string | null = null;
  let start = -1;
  let done = false;
  let final = false;
  let aspect = 1;
  /** The ordered object (token, crystals or frame), placed on the bridge. */
  const object = new Group();
  let objectSize = 1;
  /** Scene units per picture width on the bridge's layer. */
  let unit = 1;
  const dashes: Mesh[] = [];
  const owned: MeshStandardMaterial[] = [];
  const dashGeometry = new PlaneGeometry(1, 1);
  const jade = new MeshBasicMaterial({
    color: hex("jade-400"),
    transparent: true,
    toneMapped: false,
    depthWrite: false,
  });
  // Dusk: a dark veil over the picture that lifts as the moment plays.
  const veil = new Mesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({
      color: hex("green-950"),
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  veil.renderOrder = 35;
  let gate: Glow | null = null;

  let resolveReady: () => void = () => undefined;
  // A build failure rejects, so the host keeps the poster (§14.3).
  let failReady: (cause: unknown) => void = () => undefined;
  const ready = new Promise<void>((resolve, reject) => {
    resolveReady = resolve;
    failReady = reject;
  });

  /** A bridge point (u, v) on the near layer, a hair toward the camera. */
  const at = (u: number, v: number) => {
    if (!diorama) return new Vector3();
    const local = diorama.point("near", u, v);
    return local.add(
      camera.position.clone().sub(local).normalize().multiplyScalar(0.05),
    );
  };

  const buildObject = (next: MomentModel, atlas: Texture | null) => {
    const kind = next.object;
    if ((kind === "token" || kind === "path") && next.target) {
      const token = pieces.token(atlas, next.target);
      object.add(token.group);
      objectSize = 0.34;
    } else if (kind === "crystal" && next.crystals) {
      const cluster = pieces.cluster(next.crystals);
      // The Shop picture's glowing cyan gems (own copies: the kit's
      // materials are shared).
      cluster.traverse((child) => {
        if (!(child instanceof Mesh)) return;
        const material = (child.material as MeshStandardMaterial).clone();
        material.color.setRGB(0.25, 0.85, 1);
        material.emissive.setRGB(0.04, 0.5, 0.65);
        material.roughness = 0.12;
        material.metalness = 0.35;
        child.material = material;
        owned.push(material);
      });
      object.add(cluster);
      objectSize = 0.4;
    } else if (kind === "frame") {
      object.add(pieces.frame("image"));
      objectSize = 0.34;
    }
    object.traverse((child) => {
      child.renderOrder = 40;
    });
    scene.add(object);
    if (kind === "token" || kind === "path")
      for (let i = 0; i < dashCount; i += 1) {
        const dash = new Mesh(dashGeometry, jade);
        dash.renderOrder = 34;
        dash.visible = false;
        scene.add(dash);
        dashes.push(dash);
      }
  };

  let disposed = false;
  const build = async (next: MomentModel) => {
    atlasUrl =
      next.object === "token" || next.object === "path" ? next.atlas : null;
    const layers = next.variant === "mlbb" ? layersFor(next.plate) : null;
    const [result, atlas] = await Promise.all([
      layers
        ? loadDiorama(context.cache, layers, { fov, depth: 2.4 })
        : Promise.resolve(null),
      atlasUrl ? context.cache.texture(atlasUrl).catch(() => null) : null,
    ]);
    if (disposed) {
      result?.diorama.dispose();
      result?.release();
      failReady(new Error("disposed"));
      return;
    }
    if (result) {
      diorama = result.diorama;
      releaseDiorama = result.release;
      scene.add(diorama.group);
      gate = createGlow(new Color(0.55, 0.85, 1));
      // On the gate (mid layer), under the near bridge cut-out.
      gate.mesh.renderOrder = 25;
      scene.add(gate.mesh);
      scene.add(veil);
    } else {
      // Neutral: a quiet green-black ground instead of a game's world.
      ground = new Mesh(
        new PlaneGeometry(40, 20),
        new ShaderMaterial({
          uniforms: {
            top: { value: new Color(hex("green-900")) },
            bottom: { value: new Color(hex("green-950")) },
          },
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`,
          fragmentShader: /* glsl */ `
            uniform vec3 top;
            uniform vec3 bottom;
            varying vec2 vUv;
            void main() {
              gl_FragColor = vec4(mix(bottom, top, smoothstep(0.35, 0.6, vUv.y)), 1.0);
              #include <colorspace_fragment>
            }`,
        }),
      );
      ground.position.z = -4;
      scene.add(ground);
    }
    buildObject(next, atlas);
    layout();
    apply(0);
    resolveReady();
  };

  /** The still camera at the picture's rest eye around the gate. */
  const layout = () => {
    if (!diorama) {
      camera.position.set(0, 0, 4);
      camera.lookAt(0, 0, 0);
      object.position.set(0, -0.3, 0);
      object.scale.setScalar(1.6);
      return;
    }
    const rest = diorama.rest(aspect, focus, 0.92);
    diorama.arrange(rest.eye);
    camera.position.copy(rest.eye);
    camera.lookAt(rest.target);
    const span = diorama.height * diorama.scaleOf("mid");
    if (gate) {
      gate.mesh.position.copy(diorama.point("mid", 0.42, 0.48));
      gate.mesh.position.z += 0.01;
      gate.mesh.scale.setScalar(span * 0.36);
    }
    // The veil covers the whole view, just in front of the near layer.
    const near = diorama.point("near", 0.5, 0.5);
    veil.position.set(rest.eye.x, rest.eye.y, near.z + 0.02);
    veil.scale.set(diorama.width * 2, diorama.height * 2, 1);
    unit = at(0.6, 0.5).distanceTo(at(0.5, 0.5)) * 10;
    // The object spans a little more than the bridge's width at the gate.
    const [, , w] = along(bridgePath, 1);
    object.scale.setScalar((w * unit * 1.5) / objectSize);
  };

  /** Pose at `t` ms into the timeline (or the final frame). */
  const apply = (t: number) => {
    if (!model) return;
    const line = timelines[model.kind];
    const dawn = easeStandard(phase(line.dawn, t));
    const lit =
      model.kind === "request" ? 0.35 : model.kind === "completed" ? 1 : dawn;
    veil.material.opacity = lerp(0.6, 0, lit);
    gate?.set(lerp(0.05, 0.75, model.kind === "request" ? 0.25 : lit));
    key.intensity = lerp(0.4, 1.2, lit);
    // The ordered object walks the bridge to the gate (never on a request).
    const travel =
      model.kind === "payment" ? easeEnter(phase(line.travel, t)) : 1;
    object.visible =
      model.kind !== "request" &&
      object.children.length > 0 &&
      (model.kind !== "payment" || phase(line.travel, t) > 0);
    if (diorama) {
      const [u, v] = along(bridgePath, lerp(0.15, 1, travel));
      object.position.copy(at(u, v));
    }
    // The trail lights in climb order on a completed boost only (§10.3).
    const path = model.kind === "completed" ? phase(line.path, t) : 0;
    dashes.forEach((dash, index) => {
      const a = index / dashCount;
      const b = (index + 0.55) / dashCount;
      const [ua, va] = along(bridgePath, a);
      const [ub, vb] = along(bridgePath, b);
      const pa = at(ua, va);
      const pb = at(ub, vb);
      dash.position.copy(pa).lerp(pb, 0.5);
      dash.rotation.z = Math.atan2(pb.y - pa.y, pb.x - pa.x);
      dash.scale.set(
        Math.max(0.002, pa.distanceTo(pb)),
        Math.max(0.004, along(bridgePath, a)[2] * unit * 0.14),
        1,
      );
      dash.visible = !!diorama && path * dashCount - index > 0.01;
    });
  };

  const finish = () => {
    if (done) return;
    done = true;
    context.finished?.();
  };

  const instance: SceneInstance = {
    scene,
    camera,
    ready,
    update(next: SceneModel, first) {
      if (next.type !== "moment") return;
      model = next;
      if (first) {
        final = next.final || context.minimal;
        void build(next).catch((cause: unknown) => {
          failReady(cause);
        });
        return;
      }
      if (next.final && !final) instance.skip?.();
    },
    frame(_dt, now) {
      if (!model || (!diorama && !ground)) return false;
      if (final) {
        apply(Number.POSITIVE_INFINITY);
        finish();
        return false;
      }
      if (start < 0) start = now;
      const t = now - start;
      apply(t);
      if (t >= timelines[model.kind].duration) {
        finish();
        return false;
      }
      return true;
    },
    resize(width, height) {
      aspect = width / height;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      layout();
    },
    skip() {
      final = true;
      context.invalidate();
    },
    dispose() {
      disposed = true;
      diorama?.dispose();
      releaseDiorama?.();
      gate?.dispose();
      veil.geometry.dispose();
      veil.material.dispose();
      dashGeometry.dispose();
      jade.dispose();
      for (const material of owned) material.dispose();
      ground?.geometry.dispose();
      (ground?.material as ShaderMaterial | undefined)?.dispose();
      pieces.dispose();
      if (atlasUrl) context.cache.release(`tex:${atlasUrl}`);
      kit.release();
    },
  };
  return instance;
};

export default createMomentScene;
