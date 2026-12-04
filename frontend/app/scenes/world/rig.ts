import {
  AlwaysStencilFunc,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  EqualStencilFunc,
  Group,
  KeepStencilOp,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ReplaceStencilOp,
  ShaderMaterial,
  Vector4,
  type PointLight,
  type Texture,
} from "three";
import { hex } from "../palette";
import type { SceneContext } from "../types";
import { innerEdges, innerRadius, portalArcGeometry, tube } from "./geometry";
import { paintBasalt, shadowMaterial, type Kit } from "./materials";

/**
 * The portal rig (threejs-experience-spec §5.1–§5.3): the O as two extruded
 * arcs with a jade inner edge, the world plate seen only through the opening
 * (stencil), and the terrace that fogs into the page. Shared by hero, hub,
 * story and moments.
 */

const plateVertex = /* glsl */ `
uniform sampler2D depthMap;
uniform float depthOn;
uniform float displacement;
uniform float focus;
uniform vec4 coverA;
varying vec2 vUv;
varying float vDepth;
void main() {
  vUv = uv;
  float d = depthOn > 0.5 ? texture2D(depthMap, uv * coverA.xy + coverA.zw).r : focus;
  vDepth = d;
  vec3 p = position + vec3(0.0, 0.0, (d - focus) * displacement);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

/** §5.3 portal view dissolve, depth plate and mist, in one plate shader. */
const plateFragment = /* glsl */ `
uniform sampler2D mapA;
uniform sampler2D mapB;
uniform float hasA;
uniform float hasB;
uniform vec4 coverA;
uniform vec4 coverB;
uniform vec3 emptyColor;
uniform float progress;
uniform float light;
uniform float mist;
uniform float time;
uniform float aspect;
varying vec2 vUv;
varying float vDepth;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
vec3 sampleA() { return hasA > 0.5 ? texture2D(mapA, vUv * coverA.xy + coverA.zw).rgb : emptyColor; }
vec3 sampleB() { return hasB > 0.5 ? texture2D(mapB, vUv * coverB.xy + coverB.zw).rgb : emptyColor; }
void main() {
  vec3 a = sampleA();
  vec3 color = a;
  if (progress > 0.0) {
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
    // Grows outward from the O's two diagonal gaps.
    float d = min(distance(p, vec2(0.22, 0.24)), distance(p, vec2(-0.22, -0.24)));
    float n = noise(vUv * 9.0) * 0.22;
    float edge = progress * 1.5;
    float show = 1.0 - smoothstep(edge - 0.06, edge, d + n);
    color = mix(a, sampleB(), progress >= 1.0 ? 1.0 : show);
  }
  if (mist > 0.0) {
    float m = noise(vUv * 3.0 + vec2(time * 0.018, time * 0.011)) * 0.6
            + noise(vUv * 7.0 - vec2(time * 0.012, 0.0)) * 0.4;
    color += vec3(m * 0.06 * mist * (1.0 - vDepth));
  }
  gl_FragColor = vec4(color * light, 1.0);
  #include <colorspace_fragment>
}`;

export type PortalRig = {
  group: Group;
  portal: Group;
  arcs: Mesh[];
  flat: Mesh[];
  edge: Group;
  plate: Mesh;
  plateMaterial: ShaderMaterial;
  terrace: Group;
  light: PortalLightRef;
  /** Show texture `next` through the opening with the dissolve at `progress`. */
  setPlates: (
    a: Texture | null,
    b: Texture | null,
    focusA?: [number, number],
  ) => void;
  setEntrance: (t: number) => void;
  setLock: (t: number) => void;
  setDraw: (t: number) => void;
  setFlatten: (t: number) => void;
  dispose: () => void;
};

type PortalLightRef = { light: PointLight | null };

const plateWidth = 2.25;
const plateHeight = 1.5;
const plateZ = -0.9;

function cover(texture: Texture | null, focus: [number, number] = [0.5, 0.5]) {
  const image = texture?.image as
    { width?: number; height?: number } | undefined;
  const imageAspect = (image?.width ?? 16) / (image?.height ?? 9);
  const plateAspect = plateWidth / plateHeight;
  // §5.1: 8% overscan, so no plate edge shows at any camera position.
  const overscan = 1 / 1.08;
  const wide = imageAspect > plateAspect;
  // Game art (it carries a focal point) is shown closer, so its subject can
  // sit in the opening instead of only the landscape around it.
  const zoom = focus[0] === 0.5 && focus[1] === 0.5 ? 1 : 1.5;
  const sx = (wide ? (plateAspect / imageAspect) * overscan : overscan) / zoom;
  const sy = (wide ? overscan : (imageAspect / plateAspect) * overscan) / zoom;
  // Centre the opening on the art's focal point (its hero layout), clamped.
  const ox = Math.min(1 - sx, Math.max(0, focus[0] - sx / 2));
  const oy = Math.min(1 - sy, Math.max(0, 1 - focus[1] - sy / 2));
  return new Vector4(sx, sy, ox, oy);
}

export function createPortalRig(
  context: SceneContext,
  kit: Kit,
  options: { depth: Texture | null; empty?: boolean },
): PortalRig {
  const group = new Group();
  const portal = new Group();
  group.add(portal);

  // Arcs: their own basalt copy carries the draw-on clip (§5.3).
  const arcMaterial = kit.basalt.clone();
  const reveal = { value: 2 };
  arcMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.reveal = reveal;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vLocal;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvLocal = position.xy;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec2 vLocal;\nuniform float reveal;",
      )
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
        float sweep = fract((0.82 - atan(vLocal.y, vLocal.x) / 6.2831853) + 1.0);
        if (sweep > reveal) discard;`,
      );
  };
  arcMaterial.customProgramCacheKey = () => "portal-arc";
  const geometries = portalArcGeometry(context.tier === "full" ? 48 : 28).map(
    paintBasalt,
  );
  const arcs = geometries.map((geometry) => new Mesh(geometry, arcMaterial));
  const flatMaterial = new MeshBasicMaterial({
    color: hex("green-50"),
    transparent: true,
    opacity: 0,
    toneMapped: false,
    depthWrite: false,
  });
  const flat = geometries.map((geometry) => {
    const mesh = new Mesh(geometry, flatMaterial);
    mesh.visible = false;
    return mesh;
  });
  const arcGroups = arcs.map((arc, index) => {
    const holder = new Group();
    holder.add(arc);
    const flatMesh = flat.at(index);
    if (flatMesh) holder.add(flatMesh);
    portal.add(holder);
    return holder;
  });

  // Inner edge: a thin jade tube plus a two-sample additive halo (no bloom).
  const edge = new Group();
  const edgeGeometries = innerEdges(context.tier === "full" ? 48 : 28).flatMap(
    (points) => [tube(points, 0.0065, 0.092), tube(points, 0.016, 0.092)],
  );
  edgeGeometries.forEach((geometry, index) => {
    edge.add(new Mesh(geometry, index % 2 === 0 ? kit.jade : kit.halo));
  });
  arcGroups.forEach((holder, index) => {
    const mine = edge.children.slice(index * 2, index * 2 + 2);
    mine.forEach((child) => holder.add(child.clone()));
  });
  edge.clear();
  portal.add(edge);

  // The opening writes the stencil; the plate draws only there (§5.1).
  const disc = new Mesh(
    new CircleGeometry(innerRadius * 1.02, 48),
    new MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: AlwaysStencilFunc,
      stencilZPass: ReplaceStencilOp,
    }),
  );
  disc.renderOrder = -1;
  portal.add(disc);

  const segments = options.depth ? [160, 100] : [1, 1];
  const empty = new Color(hex(options.empty ? "green-850" : "green-1000"));
  const plateMaterial = new ShaderMaterial({
    uniforms: {
      mapA: { value: null },
      mapB: { value: null },
      hasA: { value: 0 },
      hasB: { value: 0 },
      coverA: { value: new Vector4(1, 1, 0, 0) },
      coverB: { value: new Vector4(1, 1, 0, 0) },
      emptyColor: { value: empty },
      progress: { value: 0 },
      light: { value: 1 },
      mist: { value: 0 },
      time: { value: 0 },
      aspect: { value: plateWidth / plateHeight },
      depthMap: { value: options.depth },
      depthOn: { value: options.depth ? 1 : 0 },
      displacement: { value: 0.32 },
      focus: { value: 0.55 },
    },
    vertexShader: plateVertex,
    fragmentShader: plateFragment,
    stencilWrite: true,
    stencilWriteMask: 0,
    stencilRef: 1,
    stencilFunc: EqualStencilFunc,
    stencilFail: KeepStencilOp,
    stencilZFail: KeepStencilOp,
    stencilZPass: KeepStencilOp,
  });
  const plate = new Mesh(
    new PlaneGeometry(plateWidth, plateHeight, segments[0], segments[1]),
    plateMaterial,
  );
  plate.position.z = plateZ;
  group.add(plate);

  // Terrace: shallow steps whose edges dissolve into the page (§5.1).
  const terrace = new Group();
  const terraceMaterial = kit.basalt.clone();
  terraceMaterial.vertexColors = false;
  terraceMaterial.color = new Color(hex("green-850"));
  terraceMaterial.alphaMap = kit.fade;
  terraceMaterial.transparent = true;
  [
    [2.6, 0],
    [1.95, 0.05],
    [1.35, 0.1],
  ].forEach(([radius = 1, lift = 0]) => {
    const step = new Mesh(
      new CylinderGeometry(radius, radius, 0.05, 72, 1),
      terraceMaterial,
    );
    step.position.y = -1.125 + lift;
    terrace.add(step);
  });
  const shadow = new Mesh(new PlaneGeometry(1.9, 0.7), shadowMaterial(kit));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, -0.998, 0.02);
  terrace.add(shadow);
  group.add(terrace);

  const light: PortalLightRef = { light: null };

  const setPlates = (
    a: Texture | null,
    b: Texture | null,
    focusA?: [number, number],
  ) => {
    const u = plateMaterial.uniforms;
    if (u.mapA) u.mapA.value = a;
    if (u.hasA) u.hasA.value = a ? 1 : 0;
    if (u.coverA) u.coverA.value = cover(a, focusA);
    if (u.mapB) u.mapB.value = b;
    if (u.hasB) u.hasB.value = b ? 1 : 0;
    if (u.coverB) u.coverB.value = cover(b);
  };

  // The two halves sit on either side of the 45° gap line.
  const gapNormal = [Math.SQRT1_2, -Math.SQRT1_2];
  const setArcs = (rotation: number, close: number) => {
    arcGroups.forEach((holder, index) => {
      const sign = index === 0 ? 1 : -1;
      holder.rotation.z = rotation * sign;
      holder.position.x = (gapNormal[0] ?? 0) * close * sign * 0.107;
      holder.position.y = (gapNormal[1] ?? 0) * close * sign * 0.107;
    });
  };

  return {
    group,
    portal,
    arcs,
    flat,
    edge,
    plate,
    plateMaterial,
    terrace,
    light,
    setPlates,
    /** §6.5: arcs rotate from ±10° into place and the inner edge lights. */
    setEntrance: (t) => {
      setArcs(((1 - t) * 10 * Math.PI) / 180, 0);
      kit.halo.opacity = 0.22 * t;
    },
    /**
     * §10.3 lock: the arcs turn 12° toward each other and close the
     * diagonal gaps. The two gaps lie on one 45° line, so the halves turn
     * and slide along its normal until they meet.
     */
    setLock: (t) => {
      setArcs((Math.sin(t * Math.PI) * 12 * Math.PI) / 180, t);
    },
    setDraw: (t) => {
      reveal.value = t >= 1 ? 2 : t;
    },
    /** §5.3 flatten: lit basalt → unlit flat O, depth 1 → 0.02. */
    setFlatten: (t) => {
      portal.scale.z = 1 - t * 0.98;
      arcs.forEach((mesh) => {
        mesh.visible = t < 1;
      });
      flat.forEach((mesh) => {
        mesh.visible = t > 0;
      });
      flatMaterial.opacity = t;
      arcMaterial.transparent = t > 0 && t < 1;
      arcMaterial.opacity = 1 - t;
      edge.visible = t < 0.6;
      arcGroups.forEach((holder) => {
        holder.children.forEach((child) => {
          if (
            child instanceof Mesh &&
            (child.material === kit.jade || child.material === kit.halo)
          )
            child.visible = t < 0.6;
        });
      });
    },
    dispose: () => {
      group.traverse((object) => {
        if (object instanceof Mesh && object.geometry instanceof BufferGeometry)
          object.geometry.dispose();
      });
      geometries.forEach((geometry) => {
        geometry.dispose();
      });
      arcMaterial.dispose();
      flatMaterial.dispose();
      plateMaterial.dispose();
      terraceMaterial.dispose();
      disc.material.dispose();
      shadow.material.dispose();
    },
  };
}
