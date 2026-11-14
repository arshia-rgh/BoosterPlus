import {
  Color,
  DoubleSide,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
  type Texture,
} from "three";
import { hex } from "../palette";

/**
 * Backdrop plate (storyboard revision of 13 November 2026, owner-selected
 * art): one large plate that shows a picture fitted to a rectangle of the
 * plate, and can dissolve to a second picture fitted to another rectangle.
 * Each picture is cover-fitted to its rectangle, so whatever rectangle a
 * camera frames shows the whole composition of its picture; outside the
 * rectangle the picture's edge pixels continue and sink into mist. The art
 * has no depth map, so depth comes from the camera moving past real 3D
 * objects and from drifting mist layers (`createMistLayers`).
 */

/** Plate height in scene units before scaling; width follows `aspect`. */
export const backdropHeight = 3;

export type Rect = [u0: number, v0: number, u1: number, v1: number];

const vertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// The plate's relief: each picture's own depth map (generated for that
// picture) pushes near subjects toward the camera, through the same
// cover-fit mapping as its colour, blended with the dissolve. The border
// stays flat so the outline is always a straight edge.
const reliefVertex = /* glsl */ `
uniform sampler2D depthA;
uniform sampler2D depthB;
uniform float hasDepthA;
uniform float hasDepthB;
uniform vec4 rectA;
uniform vec4 rectB;
uniform vec4 cropA;
uniform vec4 cropB;
uniform float blend;
uniform float strength;
varying vec2 vUv;
float layerDepth(sampler2D map, vec4 rect, vec4 crop) {
  vec2 local = clamp((uv - rect.xy) / max(rect.zw - rect.xy, vec2(1e-4)), 0.0, 1.0);
  return texture2D(map, crop.xy + local * crop.zw).r;
}
void main() {
  vUv = uv;
  float a = hasDepthA > 0.5 ? layerDepth(depthA, rectA, cropA) : 0.3;
  float b = hasDepthB > 0.5 ? layerDepth(depthB, rectB, cropB) : a;
  float d = mix(a, b, blend);
  float edge = smoothstep(0.0, 0.06, uv.x) * smoothstep(0.0, 0.06, 1.0 - uv.x)
             * smoothstep(0.0, 0.06, uv.y) * smoothstep(0.0, 0.06, 1.0 - uv.y);
  vec3 p = position + vec3(0.0, 0.0, (d - 0.3) * strength * edge);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const fragment = /* glsl */ `
uniform sampler2D artA;
uniform sampler2D artB;
uniform float hasA;
uniform float hasB;
uniform vec4 rectA;
uniform vec4 rectB;
uniform vec4 cropA;
uniform vec4 cropB;
uniform float blend;
uniform vec3 mistColor;
uniform float mist;
uniform float time;
uniform float exposure;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
vec3 layer(sampler2D art, vec4 rect, vec4 crop, out float inside) {
  vec2 local = (vUv - rect.xy) / max(rect.zw - rect.xy, vec2(1e-4));
  vec2 outside = max(-local, local - 1.0);
  inside = 1.0 - smoothstep(0.0, 0.18, max(outside.x, outside.y));
  vec2 uv = crop.xy + clamp(local, 0.0, 1.0) * crop.zw;
  return texture2D(art, uv).rgb;
}
void main() {
  float inA; float inB;
  vec3 a = hasA > 0.5 ? layer(artA, rectA, cropA, inA) : mistColor * 0.4;
  vec3 b = hasB > 0.5 ? layer(artB, rectB, cropB, inB) : a;
  if (hasA < 0.5) inA = 0.0;
  if (hasB < 0.5) inB = inA;
  vec3 color = mix(a, b, blend) * exposure;
  float inside = mix(inA, inB, blend);
  float m = noise(vUv * 3.0 + vec2(time * 0.018, time * 0.011)) * 0.6
          + noise(vUv * 7.0 - vec2(time * 0.012, 0.0)) * 0.4;
  // Beyond its rectangle a picture sinks into the page's mist.
  color = mix(mistColor * (0.55 + m * 0.2), color, inside);
  color += mistColor * (m * 0.5 + 0.5) * mist * 0.12;
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

export type Backdrop = {
  mesh: Mesh;
  /** Plate width and height in scene units (scaled). */
  width: number;
  height: number;
  /** Scene point for a plate UV (u right, v down), on the plate. */
  point: (u: number, v: number) => Vector3;
  /** Show `texture` cover-fitted to `rect` (plate UV, v down) in a slot. */
  setLayer: (
    slot: "a" | "b",
    texture: Texture | null,
    rect: Rect,
    focus?: [number, number],
    depth?: Texture | null,
  ) => void;
  /** How far the relief can come toward the camera (scene units). */
  relief: number;
  /**
   * The scene point where a picture point (u right, v down) lands when the
   * picture is shown cover-fitted to `rect` around `focus` (setLayer).
   */
  map: (
    texture: Texture | null,
    rect: Rect,
    focus: [number, number] | undefined,
    u: number,
    v: number,
    depth?: Texture | null,
  ) => Vector3;
  /** 0 = layer a, 1 = layer b. */
  setBlend: (amount: number) => void;
  setMist: (amount: number, time: number) => void;
  setExposure: (value: number) => void;
  dispose: () => void;
};

/** CPU copies of depth maps, for placing objects on the relief. */
const depthPixels = new WeakMap<Texture, ImageData | null>();

/** The depth map's value (0–1) at a picture point (u right, v down). */
function sampleDepth(depth: Texture, u: number, v: number) {
  let pixels = depthPixels.get(depth);
  if (pixels === undefined) {
    pixels = null;
    const image = depth.image as CanvasImageSource & {
      width?: number;
      height?: number;
    };
    const width = image.width ?? 0;
    const height = image.height ?? 0;
    if (width && height && typeof OffscreenCanvas !== "undefined") {
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext("2d");
      if (context) {
        context.drawImage(image, 0, 0);
        pixels = context.getImageData(0, 0, width, height);
      }
    }
    depthPixels.set(depth, pixels);
  }
  if (!pixels) return 0.3;
  // The bitmap is stored flipped (v up), like the texture.
  const x = Math.min(
    pixels.width - 1,
    Math.max(0, Math.round(u * (pixels.width - 1))),
  );
  const y = Math.min(
    pixels.height - 1,
    Math.max(0, Math.round((1 - v) * (pixels.height - 1))),
  );
  return (pixels.data[(y * pixels.width + x) * 4] ?? 77) / 255;
}

function imageAspect(texture: Texture) {
  const image = texture.image as { width?: number; height?: number } | null;
  return (image?.width ?? 16) / (image?.height ?? 9);
}

export function createBackdrop(options: {
  aspect: number;
  scale?: number;
  z?: number;
  /** Relief depth in plate units (0 = flat); needs a subdivided plate. */
  strength?: number;
}): Backdrop {
  const scale = options.scale ?? 1;
  const width = backdropHeight * options.aspect;
  const strength = options.strength ?? 0;
  const geometry = strength
    ? new PlaneGeometry(
        width,
        backdropHeight,
        192,
        Math.round(192 / options.aspect),
      )
    : new PlaneGeometry(width, backdropHeight);
  const uniforms = {
    artA: { value: null as Texture | null },
    artB: { value: null as Texture | null },
    hasA: { value: 0 },
    hasB: { value: 0 },
    rectA: { value: [0, 0, 1, 1] },
    rectB: { value: [0, 0, 1, 1] },
    cropA: { value: [0, 0, 1, 1] },
    cropB: { value: [0, 0, 1, 1] },
    blend: { value: 0 },
    depthA: { value: null as Texture | null },
    depthB: { value: null as Texture | null },
    hasDepthA: { value: 0 },
    hasDepthB: { value: 0 },
    strength: { value: strength },
    mistColor: { value: new Color(hex("green-900")) },
    mist: { value: 0.4 },
    time: { value: 0 },
    exposure: { value: 1 },
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: strength ? reliefVertex : vertex,
    fragmentShader: fragment,
  });
  const mesh = new Mesh(geometry, material);
  mesh.scale.setScalar(scale);
  mesh.position.z = options.z ?? 0;
  /**
   * Cover-fit: crop the picture to the rectangle's shape around its focus
   * (u right, v down), kept inside the picture. Returned in shader terms
   * (offset and size, v up).
   */
  const cropFor = (
    texture: Texture | null,
    [u0, v0, u1, v1]: Rect,
    focus: [number, number] = [0.5, 0.5],
  ) => {
    const rectAspect =
      ((u1 - u0) * width) / Math.max(1e-4, (v1 - v0) * backdropHeight);
    const art = texture ? imageAspect(texture) : rectAspect;
    const clamp = (value: number, size: number) =>
      Math.min(1 - size, Math.max(0, value - size / 2));
    return art > rectAspect
      ? [clamp(focus[0], rectAspect / art), 0, rectAspect / art, 1]
      : [0, clamp(1 - focus[1], art / rectAspect), 1, art / rectAspect];
  };
  const point = (u: number, v: number) =>
    new Vector3(
      (u - 0.5) * width * scale,
      (0.5 - v) * backdropHeight * scale,
      mesh.position.z,
    );
  return {
    mesh,
    width: width * scale,
    height: backdropHeight * scale,
    point,
    map: (texture, [u0, v0, u1, v1], focus, u, v, depth = null) => {
      const crop = cropFor(texture, [u0, v0, u1, v1], focus);
      // Inverse of the shader: picture (v up) → rectangle-local → plate.
      const localU = (u - (crop[0] ?? 0)) / (crop[2] ?? 1);
      const localV = (1 - v - (crop[1] ?? 0)) / (crop[3] ?? 1);
      const at = point(u0 + localU * (u1 - u0), v1 - localV * (v1 - v0));
      // The same relief the vertex shader applies at that picture point.
      if (strength && depth)
        at.z += (sampleDepth(depth, u, v) - 0.3) * strength * scale;
      return at;
    },
    relief: strength * 0.7 * scale,
    setLayer: (slot, texture, [u0, v0, u1, v1], focus, depth = null) => {
      // Plate UV in the shader has v up; rectangles are given v down.
      const rect = [u0, 1 - v1, u1, 1 - v0];
      const crop = cropFor(texture, [u0, v0, u1, v1], focus);
      if (slot === "a") {
        uniforms.artA.value = texture;
        uniforms.hasA.value = texture ? 1 : 0;
        uniforms.rectA.value = rect;
        uniforms.cropA.value = crop;
        uniforms.depthA.value = depth;
        uniforms.hasDepthA.value = depth ? 1 : 0;
      } else {
        uniforms.artB.value = texture;
        uniforms.hasB.value = texture ? 1 : 0;
        uniforms.rectB.value = rect;
        uniforms.cropB.value = crop;
        uniforms.depthB.value = depth;
        uniforms.hasDepthB.value = depth ? 1 : 0;
      }
    },
    setBlend: (amount) => {
      uniforms.blend.value = Math.min(1, Math.max(0, amount));
    },
    setMist: (amount, time) => {
      uniforms.mist.value = amount;
      uniforms.time.value = time;
    },
    setExposure: (value) => {
      uniforms.exposure.value = value;
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}

const mistFragment = /* glsl */ `
uniform vec3 color;
uniform float time;
uniform float opacity;
uniform float seed;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
void main() {
  vec2 p = vUv * vec2(3.0, 1.6) + vec2(time * 0.01 + seed, seed * 0.7);
  float n = noise(p) * 0.6 + noise(p * 2.3 + seed) * 0.4;
  // Soft bands, strongest low in the frame, never a hard edge.
  float band = smoothstep(0.35, 0.8, n) * smoothstep(1.0, 0.25, vUv.y);
  float edge = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
  gl_FragColor = vec4(color, band * edge * opacity);
  #include <colorspace_fragment>
}`;

export type MistLayers = {
  /** Paint order per plane (index into the depths given). */
  orders: (order: (index: number) => number) => void;
  group: Group;
  step: (time: number) => void;
  setOpacity: (amount: number) => void;
  dispose: () => void;
};

/**
 * Drifting mist planes at several depths in front of a backdrop: the depth
 * cue for flat art. A moving camera sees them part at different speeds
 * (real parallax); they drift only while ambient motion runs.
 */
export function createMistLayers(
  width: number,
  height: number,
  depths: number[],
): MistLayers {
  const geometry = new PlaneGeometry(1, 1);
  const materials = depths.map(
    (_, index) =>
      new ShaderMaterial({
        uniforms: {
          color: { value: new Color(hex("green-200")) },
          time: { value: 0 },
          opacity: { value: 0.16 },
          seed: { value: index * 3.17 + 0.5 },
        },
        vertexShader: vertex,
        fragmentShader: mistFragment,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
      }),
  );
  const group = new Group();
  depths.forEach((z, index) => {
    const material = materials.at(index);
    if (!material) return;
    const plane = new Mesh(geometry, material);
    plane.scale.set(width, height, 1);
    plane.position.set(0, -height * 0.18, z);
    // Over the pictures by default; callers that stack several pictures
    // set each plane's order (see `orders`).
    plane.renderOrder = 40;
    group.add(plane);
  });
  return {
    group,
    orders: (order) => {
      group.children.forEach((plane, index) => {
        plane.renderOrder = order(index);
      });
    },
    step: (time) => {
      for (const material of materials) {
        const uniform = material.uniforms.time;
        if (uniform) uniform.value = time;
      }
    },
    setOpacity: (amount) => {
      for (const material of materials) {
        const uniform = material.uniforms.opacity;
        if (uniform) uniform.value = 0.16 * amount;
      }
    },
    dispose: () => {
      geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
