import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  NormalBlending,
  Object3D,
  OctahedronGeometry,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector3,
} from "three";
import type { LayerName } from "./diorama";

/**
 * Bounded effects of the story's pictures (skill decisions of 13 November
 * 2026, docs/redesign/reviews/THREEJS_SKILL_DECISIONS_2026-11-13.md, "The
 * effects"). Every effect belongs to something painted in its picture and
 * is finite: a burst that ends, or a state driven by scroll that stops when
 * scrolling stops. None loops, none is champagne, and the callers run them
 * only on the Full tier and never while the scene is paused or under
 * reduced motion.
 *
 * - Shop: 5–8 gems lift from behind the painted pile once per arrival, and
 *   a glint crosses the painted gems.
 * - Boosting: one ember burst of at most 3 s, between the layers.
 * - Handoff: snow in three depth bands while the camera travels in (driven
 *   by the settle, gone before the payment text), and the gate's light
 *   rising with the same settle, then held.
 * - Climb: one masked lightning glow when a target is set, at most once
 *   every 8 s.
 */

/** Where a picture point lands in the world, and a layer's picture height. */
export type Placement = {
  at: (layer: LayerName, u: number, v: number) => Vector3;
  span: (layer: LayerName) => number;
  /** The reference eye of the picture, in world space. */
  eye: Vector3;
};

export type StopEffect = {
  group: Group;
  layout: (placement: Placement) => void;
  /** Arrival burst (Shop, Boosting). */
  trigger: (now: number) => void;
  /** Scroll-driven approach, 0 (far) to 1 (arrived) (Handoff). */
  approach: (amount: number) => void;
  /** A target was chosen (Climb). */
  select: (now: number) => void;
  /** Advance; false once nothing is moving. `allowed` = Full and running. */
  step: (now: number, allowed: boolean) => boolean;
  dispose: () => void;
};

const pointVertex = `
attribute float alpha;
attribute float size;
uniform float scale;
varying float vAlpha;
void main() {
  vAlpha = alpha;
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * scale / max(0.05, -view.z);
  gl_Position = projectionMatrix * view;
}`;

const pointFragment = `
uniform vec3 color;
uniform float star;
varying float vAlpha;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float glow = pow(max(0.0, 1.0 - length(p)), 2.0);
  float beam = max(0.0, 1.0 - abs(p.x) * 10.0) * max(0.0, 1.0 - abs(p.y))
    + max(0.0, 1.0 - abs(p.y) * 10.0) * max(0.0, 1.0 - abs(p.x));
  float a = mix(glow, max(glow * 0.6, beam), star) * vAlpha;
  if (a < 0.003) discard;
  gl_FragColor = vec4(color * a, a);
}`;

const glowVertex = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const glowFragment = `
uniform vec3 color;
uniform float amount;
varying vec2 vUv;
void main() {
  float r = length(vUv * 2.0 - 1.0);
  float a = pow(max(0.0, 1.0 - r), 2.2) * amount;
  if (a < 0.003) discard;
  gl_FragColor = vec4(color * a, a);
}`;

const smooth = (value: number, from: number, to: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** A deterministic random source, so captures and posters repeat. */
function random(seed: number) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

type Sprites = {
  points: Points;
  positions: Float32Array;
  alphas: Float32Array;
  sizes: Float32Array;
  material: ShaderMaterial;
  commit: () => void;
  dispose: () => void;
};

function createSprites(
  count: number,
  color: Color,
  scale: () => number,
  star = 0,
  /** "over": premultiplied normal blending, for white on light pictures. */
  blend: "add" | "over" = "add",
): Sprites {
  const geometry = new BufferGeometry();
  const positions = new Float32Array(count * 3);
  const alphas = new Float32Array(count);
  const sizes = new Float32Array(count);
  // BufferAttribute keeps these arrays (Float32BufferAttribute would copy).
  const position = new BufferAttribute(positions, 3);
  const alpha = new BufferAttribute(alphas, 1);
  const size = new BufferAttribute(sizes, 1);
  for (const attribute of [position, alpha, size])
    attribute.setUsage(DynamicDrawUsage);
  geometry.setAttribute("position", position);
  geometry.setAttribute("alpha", alpha);
  geometry.setAttribute("size", size);
  const material = new ShaderMaterial({
    vertexShader: pointVertex,
    fragmentShader: pointFragment,
    uniforms: {
      color: { value: color },
      scale: { value: 1 },
      star: { value: star },
    },
    transparent: true,
    depthWrite: false,
    blending: blend === "add" ? AdditiveBlending : NormalBlending,
    premultipliedAlpha: blend === "over",
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  return {
    points,
    positions,
    alphas,
    sizes,
    material,
    commit: () => {
      const uniform = material.uniforms.scale;
      if (uniform) uniform.value = scale();
      position.needsUpdate = true;
      alpha.needsUpdate = true;
      size.needsUpdate = true;
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}

export type Glow = {
  mesh: Mesh;
  set: (amount: number) => void;
  dispose: () => void;
};

/** A soft additive glow quad (lit gates, lightning). */
export function createGlow(color: Color): Glow {
  const geometry = new PlaneGeometry(1, 1);
  const material = new ShaderMaterial({
    vertexShader: glowVertex,
    fragmentShader: glowFragment,
    uniforms: { color: { value: color }, amount: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const mesh = new Mesh(geometry, material);
  mesh.visible = false;
  return {
    mesh,
    set: (amount) => {
      const uniform = material.uniforms.amount;
      if (uniform) uniform.value = amount;
      mesh.visible = amount > 0.003;
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}

/** The scene renders this many framebuffer pixels per unit at distance 1. */
export type PixelScale = () => number;

const inert = {
  trigger: () => undefined,
  approach: () => undefined,
  select: () => undefined,
};

/**
 * Shop: gems lift from behind the painted pile; a glint crosses it. With
 * `glintOnly` (the hero's tightly cropped Shop view) only the glint runs.
 */
function shopEffect(
  order: number,
  pixels: PixelScale,
  glintOnly = false,
): StopEffect {
  const group = new Group();
  const count = 7;
  const geometry = new OctahedronGeometry(1, 0);
  geometry.scale(0.8, 1.15, 0.8);
  // The painting's gem blue, lit by the scene's key light so the facets
  // catch it.
  const material = new MeshStandardMaterial({
    // The painting's glowing cyan gems.
    color: new Color(0.3, 0.9, 1),
    emissive: new Color(0.08, 0.62, 0.8),
    emissiveIntensity: 1.3,
    roughness: 0.12,
    metalness: 0.6,
    flatShading: true,
    transparent: true,
    opacity: 0,
  });
  const gems = new InstancedMesh(geometry, material, count);
  gems.instanceMatrix.setUsage(DynamicDrawUsage);
  gems.frustumCulled = false;
  gems.visible = false;
  // On the chest's layer (mid), drawn just after it: the gems lift out of
  // the painted pile, which sits above the chest's front lip.
  gems.renderOrder = order + 25;
  const glints = createSprites(5, new Color(0.75, 0.97, 1), pixels, 1);
  glints.points.renderOrder = order + 35;
  // Each lifted gem carries the painting's blue inner light.
  const halos = createSprites(count, new Color(0.2, 0.85, 1), pixels);
  halos.points.renderOrder = order + 24;
  group.add(halos.points, gems, glints.points);
  const pick = random(7);
  const paths = Array.from({ length: count }, (_, index) => ({
    from: [0.38 + pick() * 0.14, 0.42 + pick() * 0.03] as const,
    rise: 0.18 + pick() * 0.12,
    drift: (pick() - 0.5) * 0.08,
    delay: index * 70 + pick() * 60,
    spin: 1.5 + pick() * 2,
    size: 0.022 + pick() * 0.012,
  }));
  // Glints on painted gems of the pile and the spill.
  const glintAt: [number, number][] = [
    [0.46, 0.43],
    [0.4, 0.47],
    [0.53, 0.47],
    [0.56, 0.66],
    [0.65, 0.66],
  ];
  let placement: Placement | null = null;
  let started = -1;
  const dummy = new Object3D();
  const gemTime = 1500;
  const glintTime = 1100;
  return {
    group,
    layout: (next) => {
      placement = next;
    },
    trigger: (now) => {
      started = now;
    },
    approach: inert.approach,
    select: inert.select,
    step: (now, allowed) => {
      const elapsed = now - started;
      if (!placement || started < 0 || !allowed || elapsed > gemTime) {
        gems.visible = false;
        glints.points.visible = false;
        halos.points.visible = false;
        if (!allowed) started = -1;
        return false;
      }
      const span = placement.span("mid");
      gems.visible = !glintOnly;
      material.opacity = 1;
      paths.forEach((path, index) => {
        const k = Math.min(1, Math.max(0, (elapsed - path.delay) / 1100));
        const lift = 1 - (1 - k) ** 3;
        const fade = 1 - smooth(k, 0.7, 1);
        const point = placement?.at(
          "mid",
          path.from[0] + path.drift * lift,
          path.from[1] - path.rise * lift,
        );
        // A hair toward the eye, off the layer's own plane.
        if (point)
          dummy.position
            .copy(point)
            .add(
              placement?.eye
                .clone()
                .sub(point)
                .normalize()
                .multiplyScalar(0.05) ?? new Vector3(),
            );
        dummy.rotation.set(0.4, k * path.spin * Math.PI, 0.2);
        dummy.scale.setScalar(k > 0 ? span * path.size * fade : 0);
        dummy.updateMatrix();
        gems.setMatrixAt(index, dummy.matrix);
        halos.positions.set(dummy.position.toArray(), index * 3);
        halos.alphas.set([k > 0 ? fade : 0], index);
        halos.sizes.set([span * path.size * 6], index);
      });
      gems.instanceMatrix.needsUpdate = true;
      halos.points.visible = !glintOnly;
      halos.commit();
      glints.points.visible = true;
      glintAt.forEach(([u, v], index) => {
        const k = (elapsed - index * 160) / 360;
        const flash = k > 0 && k < 1 ? Math.sin(k * Math.PI) : 0;
        const point = placement?.at("mid", u, v) ?? new Vector3();
        glints.positions.set(point.toArray(), index * 3);
        glints.alphas.set([flash], index);
        glints.sizes.set([placement ? placement.span("mid") * 0.14 : 0], index);
      });
      glints.commit();
      return elapsed < Math.max(gemTime, glintTime);
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
      gems.dispose();
      glints.dispose();
      halos.dispose();
    },
  };
}

/** Boosting: one ember burst rising between the layers, under 3 s. */
function emberEffect(order: number, pixels: PixelScale): StopEffect {
  const count = 140;
  const sprites = createSprites(count, new Color(1, 0.6, 0.28), pixels);
  sprites.points.renderOrder = order + 25;
  const group = new Group();
  group.add(sprites.points);
  const pick = random(11);
  const embers = Array.from({ length: count }, () => ({
    u: 0.15 + pick() * 0.7,
    v: 0.72 + pick() * 0.25,
    rise: 0.25 + pick() * 0.3,
    sway: (pick() - 0.5) * 0.06,
    depth: pick(),
    delay: pick() * 700,
    life: 1500 + pick() * 700,
    size: 0.014 + pick() * 0.016,
  }));
  let placement: Placement | null = null;
  let started = -1;
  const total = 2900;
  return {
    group,
    layout: (next) => {
      placement = next;
    },
    trigger: (now) => {
      started = now;
    },
    approach: inert.approach,
    select: inert.select,
    step: (now, allowed) => {
      const elapsed = now - started;
      if (!placement || started < 0 || !allowed || elapsed > total) {
        sprites.points.visible = false;
        if (!allowed) started = -1;
        return false;
      }
      sprites.points.visible = true;
      const span = placement.span("mid");
      embers.forEach((ember, index) => {
        const k = (elapsed - ember.delay) / ember.life;
        const alive = k > 0 && k < 1;
        // Between the mid layer and the near figures.
        const back = placement?.at(
          "mid",
          ember.u + Math.sin(k * 5 + index) * ember.sway,
          ember.v - ember.rise * Math.max(0, k),
        );
        const front = placement?.at("near", ember.u, ember.v);
        const point =
          back && front ? back.lerp(front, ember.depth * 0.85) : new Vector3();
        sprites.positions.set(point.toArray(), index * 3);
        sprites.alphas.set(
          [alive ? smooth(k, 0, 0.15) * (1 - smooth(k, 0.6, 1)) * 0.9 : 0],
          index,
        );
        sprites.sizes.set([span * ember.size], index);
      });
      sprites.commit();
      return true;
    },
    dispose: sprites.dispose,
  };
}

/**
 * Handoff: snow in three depth bands while the camera travels in, and the
 * gate's light. Both follow the scroll-driven approach; the snow is gone by
 * 85% of the settle, before the payment text can be seen.
 */
function handoffEffect(order: number, pixels: PixelScale): StopEffect {
  const count = 300;
  const snow = createSprites(count, new Color(0.9, 0.95, 1), pixels, 0, "over");
  // In front of the whole picture.
  snow.points.renderOrder = order + 40;
  const gate = createGlow(new Color(0.55, 0.85, 1));
  // On the gate (mid layer), under the near bridge cut-out.
  gate.mesh.renderOrder = order + 25;
  const group = new Group();
  group.add(gate.mesh, snow.points);
  const pick = random(23);
  const bands = [0.35, 0.9, 1.6];
  const flakes = Array.from({ length: count }, (_, index) => ({
    band: index % 3,
    x: pick() - 0.5,
    y: pick(),
    fall: 0.5 + pick() * 0.7,
    phase: pick() * Math.PI * 2,
    size: 0.018 + pick() * 0.014,
  }));
  let placement: Placement | null = null;
  let amount = 0;
  let drawn = -1;
  return {
    group,
    layout: (next) => {
      placement = next;
      drawn = -1;
    },
    trigger: inert.trigger,
    approach: (next) => {
      amount = Math.min(1, Math.max(0, next));
    },
    select: inert.select,
    step: (_now, allowed) => {
      if (!placement) return false;
      const gatePoint = placement.at("mid", 0.42, 0.48);
      gate.mesh.position.copy(gatePoint);
      gate.mesh.position.z += 0.01;
      gate.mesh.scale.setScalar(placement.span("mid") * 0.36);
      gate.set(allowed ? smooth(amount, 0.1, 0.85) * 0.75 : 0);
      const fall = allowed
        ? smooth(amount, 0.03, 0.15) * (1 - smooth(amount, 0.65, 0.85))
        : 0;
      snow.points.visible = fall > 0.003;
      if (!snow.points.visible || drawn === amount) return false;
      drawn = amount;
      const place = placement;
      const { eye } = place;
      const reference = place.at("near", 0.5, 0.5);
      const height = placement.span("near");
      flakes.forEach((flake, index) => {
        const lift = bands.at(flake.band) ?? 1;
        const y = (((flake.y - amount * flake.fall * 2) % 1) + 1) % 1;
        // Each flake lies on the ray from the picture's eye to a point of
        // the picture, so it always falls inside the picture's frame.
        const u = Math.min(
          0.97,
          Math.max(
            0.03,
            flake.x + 0.5 + Math.sin(amount * 9 + flake.phase) * 0.01,
          ),
        );
        const target = place.at("near", u, 0.03 + y * 0.94);
        const k = 1 - lift / Math.max(1, eye.z - target.z);
        snow.positions.set(
          [
            eye.x + (target.x - eye.x) * k,
            eye.y + (target.y - eye.y) * k,
            reference.z + lift,
          ],
          index * 3,
        );
        snow.alphas.set([fall * (0.7 + flake.band * 0.15)], index);
        snow.sizes.set([height * flake.size * (1 + flake.band * 0.4)], index);
      });
      snow.commit();
      return false;
    },
    dispose: () => {
      snow.dispose();
      gate.dispose();
    },
  };
}

/** Climb: a masked lightning glow in the storm sky, once per 8 s at most. */
function lightningEffect(order: number): StopEffect {
  const glow = createGlow(new Color(0.7, 0.82, 1));
  // In the storm sky over the summit gate (far layer): the mountains and
  // the stairs (mid, near) mask it.
  glow.mesh.renderOrder = order + 15;
  const group = new Group();
  group.add(glow.mesh);
  let placement: Placement | null = null;
  let started = -1;
  let last = -Infinity;
  const duration = 700;
  return {
    group,
    layout: (next) => {
      placement = next;
      glow.mesh.position.copy(next.at("far", 0.5, 0.1));
      glow.mesh.position.z += 0.01;
      glow.mesh.scale.setScalar(next.span("far") * 0.6);
    },
    trigger: inert.trigger,
    approach: inert.approach,
    select: (now) => {
      if (now - last < 8000) return;
      last = now;
      started = now;
    },
    step: (now, allowed) => {
      const e = (now - started) / duration;
      if (!placement || started < 0 || !allowed || e > 1) {
        glow.set(0);
        if (!allowed) started = -1;
        return false;
      }
      // Two quick flickers, then dark.
      const flash =
        Math.exp(-(((e - 0.06) / 0.05) ** 2)) +
        0.7 * Math.exp(-(((e - 0.32) / 0.08) ** 2));
      glow.set(flash * 0.85);
      return true;
    },
    dispose: glow.dispose,
  };
}

/** The effect of a chapter's picture, if it has one. */
export function effectFor(
  name: string,
  order: number,
  pixels: PixelScale,
  options: { glintOnly?: boolean } = {},
): StopEffect | null {
  if (name === "shop") return shopEffect(order, pixels, options.glintOnly);
  if (name === "boost") return emberEffect(order, pixels);
  if (name === "handoff") return handoffEffect(order, pixels);
  if (name === "climb") return lightningEffect(order);
  return null;
}
