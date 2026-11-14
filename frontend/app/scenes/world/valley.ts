import {
  Box3,
  Color,
  DoubleSide,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
  type PerspectiveCamera,
  type Texture,
} from "three";
import { hex } from "../palette";

/**
 * The valley plate (threejs-storyboard-2026-11-13.md, "Shared world"): the
 * game's key art as a layered 2.5D plate built from its own approved depth
 * map. The far layer is displaced by the depth map with its near band
 * flattened and filled with mist; the near layer (the character and near
 * foliage) is the same art cut out by the depth map's near band and
 * displaced toward the camera. Both share one UV mapping, so they stay
 * registered from every viewpoint, and real camera movement produces
 * parallax without stretched silhouette edges. Without a depth map (Light
 * tier, or a game without one) the plate is a single flat layer.
 */

/** Plate size in scene units: height 3, width from the art's aspect. */
export const plateHeight = 3;

const vertex = /* glsl */ `
uniform sampler2D depthMap;
uniform float hasDepth;
uniform float strength;
uniform float focus;
uniform float cut;
uniform float layer;
varying vec2 vUv;
varying float vDepth;
void main() {
  vUv = uv;
  float d = hasDepth > 0.5 ? texture2D(depthMap, uv).r : focus;
  vDepth = d;
  // The far layer flattens the near band; the near layer keeps it.
  float shaped = layer > 0.5 ? d : min(d, cut);
  // The plate's border stays flat, so its outline is a straight edge from
  // any viewpoint, never a jagged displaced silhouette.
  float edge = smoothstep(0.0, 0.08, uv.x) * smoothstep(0.0, 0.08, 1.0 - uv.x)
             * smoothstep(0.0, 0.08, uv.y) * smoothstep(0.0, 0.08, 1.0 - uv.y);
  shaped = mix(focus, shaped, edge);
  vec3 p = position + vec3(0.0, 0.0, (shaped - focus) * strength + layer * 0.01);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const fragment = /* glsl */ `
uniform sampler2D art;
uniform float cut;
uniform float layer;
uniform float hasDepth;
uniform vec3 mistColor;
uniform float mist;
uniform float time;
uniform float exposure;
uniform float nearFade;
uniform float veil;
uniform float veilFrom;
varying vec2 vUv;
varying float vDepth;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
void main() {
  vec3 color = texture2D(art, vUv).rgb * exposure;
  float alpha = 1.0;
  if (hasDepth > 0.5) {
    float nearBand = smoothstep(cut - 0.06, cut + 0.02, vDepth);
    if (layer > 0.5) {
      alpha = nearBand * nearFade;
      if (alpha < 0.02) discard;
    }
    // The far layer keeps the art's own colours everywhere, the character
    // included: the depth map's near band does not cover her hair and cape,
    // so any fill there would erase them. The near layer sits registered on
    // top; the camera moves are small enough that the two never visibly part.
  }
  // Inside the valley the character's side of the art sinks into mist: a
  // smooth gradient across the art, never a cut-out silhouette.
  float side = smoothstep(veilFrom, veilFrom + 0.2, vUv.x);
  float figure = hasDepth > 0.5 ? smoothstep(cut - 0.22, cut + 0.02, vDepth) : 0.0;
  float haze = noise(vUv * 4.0 + vec2(time * 0.015, 0.0)) * 0.12;
  color = mix(color, mistColor * (0.75 + haze), max(side, figure) * veil * 0.92);
  // Atmosphere on far depths only (§5.3 mist, restrained).
  float far = 1.0 - clamp(vDepth * 1.4, 0.0, 1.0);
  float m = noise(vUv * 3.0 + vec2(time * 0.018, time * 0.011)) * 0.6
          + noise(vUv * 7.0 - vec2(time * 0.012, 0.0)) * 0.4;
  color += mistColor * (m * 0.5 + 0.5) * mist * far * 0.35;
  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}`;

export type Valley = {
  group: Group;
  /** Plate width in scene units. */
  width: number;
  /** The plate's uniform scale. */
  scale: number;
  far: Mesh;
  near: Mesh | null;
  /** Scene point on the far plate for an art UV (u right, v down). */
  point: (u: number, v: number, depth?: number) => Vector3;
  /** A box around an art-UV rectangle, for camera fitting. */
  rect: (u0: number, v0: number, u1: number, v1: number) => Box3;
  setMist: (amount: number, time: number) => void;
  /** 0 = in place, 1 = the near layer gone (dissolved). */
  setNearExit: (t: number) => void;
  /** 0–1: the character's side of the art sinks into mist. */
  setVeil: (amount: number) => void;
  dispose: () => void;
};

export function createValley(
  art: Texture,
  depth: Texture | null,
  options: { segments: number; scale?: number; z?: number },
): Valley {
  const image = art.image as { width?: number; height?: number } | undefined;
  const aspect = (image?.width ?? 3) / (image?.height ?? 2);
  const width = plateHeight * aspect;
  const strength = 1.7;
  const focus = 0.42;
  // The near band takes the whole marksman, bow included.
  const cut = 0.52;
  const uniforms = (layer: number) => ({
    art: { value: art },
    depthMap: { value: depth },
    hasDepth: { value: depth ? 1 : 0 },
    strength: { value: strength },
    focus: { value: focus },
    cut: { value: cut },
    layer: { value: layer },
    mistColor: { value: new Color(hex("green-800")) },
    mist: { value: 0.6 },
    time: { value: 0 },
    exposure: { value: 1.08 },
    nearFade: { value: 1 },
    veil: { value: 0 },
    veilFrom: { value: 0.6 },
  });
  const segmentsX = depth ? options.segments : 1;
  const segmentsY = depth ? Math.round(options.segments / aspect) : 1;
  const geometry = new PlaneGeometry(width, plateHeight, segmentsX, segmentsY);
  const farMaterial = new ShaderMaterial({
    uniforms: uniforms(0),
    vertexShader: vertex,
    fragmentShader: fragment,
  });
  const far = new Mesh(geometry, farMaterial);
  const group = new Group();
  const scale = options.scale ?? 1;
  group.scale.setScalar(scale);
  group.position.z = options.z ?? 0;
  group.add(far);
  let near: Mesh | null = null;
  let nearMaterial: ShaderMaterial | null = null;
  if (depth) {
    nearMaterial = new ShaderMaterial({
      uniforms: uniforms(1),
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    });
    near = new Mesh(geometry, nearMaterial);
    near.renderOrder = 1;
    group.add(near);
  }
  // Scene-space point for an art UV, through the group's scale and depth.
  const point = (u: number, v: number, d = focus) =>
    new Vector3(
      (u - 0.5) * width * scale,
      (0.5 - v) * plateHeight * scale,
      (Math.min(d, cut) - focus) * strength * scale + group.position.z,
    );
  return {
    group,
    width: width * scale,
    scale,
    far,
    near,
    point,
    rect: (u0, v0, u1, v1) =>
      new Box3().setFromPoints([point(u0, v0), point(u1, v1)]),
    setMist: (amount, time) => {
      for (const material of [farMaterial, nearMaterial]) {
        if (!material) continue;
        const u = material.uniforms;
        if (u.mist) u.mist.value = amount;
        if (u.time) u.time.value = time;
      }
    },
    setNearExit: (t) => {
      if (!near || !nearMaterial) return;
      // The character stays registered with the plate (no sliding image);
      // she dissolves before the camera's move would carry it through her.
      const fade = nearMaterial.uniforms.nearFade;
      // Gone before the camera reaches it (fade before clipping).
      if (fade) fade.value = 1 - Math.min(1, Math.max(0, (t - 0.05) / 0.3));
      near.visible = t < 0.999;
    },
    setVeil: (amount) => {
      const u = farMaterial.uniforms.veil;
      if (u) u.value = amount;
    },
    dispose: () => {
      geometry.dispose();
      farMaterial.dispose();
      nearMaterial?.dispose();
    },
  };
}

/**
 * Place the camera so the box's corners fill `margin` of the frame, looking
 * along `direction` (from target toward the camera). Iterative projection fit
 * against both fields of view (threejs-scene: fit both axes).
 */
export function fitToBox(
  probe: PerspectiveCamera,
  box: Box3,
  direction: Vector3,
  margin: number,
) {
  const centre = box.getCenter(new Vector3());
  const corners: Vector3[] = [];
  for (const x of [box.min.x, box.max.x])
    for (const y of [box.min.y, box.max.y])
      for (const z of [box.min.z, box.max.z])
        corners.push(new Vector3(x, y, z));
  let distance = 6;
  const eye = new Vector3();
  const scratch = new Vector3();
  for (let i = 0; i < 8; i += 1) {
    eye.copy(centre).addScaledVector(direction, distance);
    probe.position.copy(eye);
    probe.lookAt(centre);
    probe.updateMatrixWorld(true);
    let max = 0;
    for (const corner of corners) {
      scratch.copy(corner).project(probe);
      max = Math.max(max, Math.abs(scratch.x), Math.abs(scratch.y));
    }
    distance *= max / margin;
  }
  eye.copy(centre).addScaledVector(direction, distance);
  return { position: eye.clone(), target: centre };
}
