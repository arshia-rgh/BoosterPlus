import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  CanvasTexture,
  Color,
  DataTexture,
  Float32BufferAttribute,
  HemisphereLight,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  PMREMGenerator,
  PointLight,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  SphereGeometry,
  DirectionalLight,
  Vector2,
  type Texture,
  type WebGLRenderTarget,
} from "three";
import { hex, type SceneColor } from "../palette";
import type { ResourceCache, SceneContext } from "../types";

/**
 * Shared materials, lighting and environment (threejs-experience-spec §5.2).
 * Everything is reference-counted through the host cache, so scenes on one
 * page share one copy. Procedural textures are generated here at startup
 * (recorded deviation from §16.2's committed PNG: the generator is a few
 * hundred bytes and saves the 20 KB download).
 */

function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** 256 px tiling value-noise normal map (strength applied by the material). */
function noiseNormalMap() {
  const size = 256;
  const cells = 16;
  const random = seeded(0x9e37);
  const lattice = Array.from({ length: cells * cells }, () => random());
  const value = (x: number, y: number) => {
    const fx = (x / size) * cells;
    const fy = (y / size) * cells;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    const at = (cx: number, cy: number) =>
      lattice.at(
        (((cy % cells) + cells) % cells) * cells +
          (((cx % cells) + cells) % cells),
      ) ?? 0;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
    return a + (b - a) * sy;
  };
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1)
      height[y * size + x] = value(x, y) * 0.7 + value(x * 4, y * 4) * 0.3;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const h = (dx: number, dy: number) =>
        height[((y + dy + size) % size) * size + ((x + dx + size) % size)] ?? 0;
      const nx = (h(-1, 0) - h(1, 0)) * 4;
      const ny = (h(0, -1) - h(0, 1)) * 4;
      const length = Math.hypot(nx, ny, 1);
      const i = (y * size + x) * 4;
      // eslint-disable-next-line security/detect-object-injection -- Typed key or numeric index from scene code, never user input.
      data[i] = ((nx / length) * 0.5 + 0.5) * 255;
      data[i + 1] = ((ny / length) * 0.5 + 0.5) * 255;
      data[i + 2] = ((1 / length) * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = NoColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Baked contact shadow (§5.2): a soft radial texture, under 4 KB of memory. */
function shadowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(0,0,0,0.55)");
    gradient.addColorStop(0.6, "rgba(0,0,0,0.18)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
  }
  return new CanvasTexture(canvas);
}

/** Radial alpha for the terrace, so its edges dissolve into the page. */
function fadeTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(64, 64, 10, 64, 64, 64);
    gradient.addColorStop(0, "#fff");
    gradient.addColorStop(0.3, "#fff");
    gradient.addColorStop(1, "#000");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
  }
  return new CanvasTexture(canvas);
}

/** A gradient room prefiltered into a 128 px environment (no HDR download). */
function environment(context: SceneContext): WebGLRenderTarget {
  const room = new Scene();
  const geometry = new SphereGeometry(10, 24, 12);
  const colors: number[] = [];
  const position = geometry.getAttribute("position");
  const sky = new Color(hex("green-200"));
  const ground = new Color(hex("green-1000"));
  const mid = new Color(hex("green-700"));
  for (let i = 0; i < position.count; i += 1) {
    const t = position.getY(i) / 10;
    const c = t > 0 ? mid.clone().lerp(sky, t) : mid.clone().lerp(ground, -t);
    colors.push(c.r, c.g, c.b);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  room.add(
    new Mesh(
      geometry,
      new MeshBasicMaterial({ vertexColors: true, side: BackSide }),
    ),
  );
  // One soft key panel matching the key light's direction.
  const panel = new Mesh(
    new SphereGeometry(1.6, 12, 8),
    new MeshBasicMaterial({
      color: new Color(hex("green-50")).multiplyScalar(3),
    }),
  );
  panel.position.set(-5, 6, 5);
  room.add(panel);
  // Two dimmer panels give faceted surfaces (the crystal) contrast.
  for (const [x, y, z, scale] of [
    [6, 2, 3, 0.9],
    [-2, -1, 7, 0.5],
  ] as const) {
    const fill = new Mesh(
      new SphereGeometry(0.9, 10, 6),
      new MeshBasicMaterial({
        color: new Color(hex("green-200")).multiplyScalar(scale * 2),
      }),
    );
    fill.position.set(x, y, z);
    room.add(fill);
  }
  const pmrem = new PMREMGenerator(context.renderer);
  const target = pmrem.fromScene(room, 0.04, 0.1, 100, { size: 128 });
  pmrem.dispose();
  room.traverse((object) => {
    if (object instanceof Mesh) {
      (object.geometry as BufferGeometry).dispose();
      (object.material as MeshBasicMaterial).dispose();
    }
  });
  return target;
}

const shadeColors: Record<number, SceneColor> = {
  1: "green-850",
  2: "green-700",
  3: "green-800",
};

/** Turns the geometry builder's shade codes into basalt token colours. */
export function paintBasalt(geometry: BufferGeometry) {
  const color = geometry.getAttribute("color");
  const cache = new Map<number, Color>();
  for (let i = 0; i < color.count; i += 1) {
    const code = Math.round(color.getX(i));
    let c = cache.get(code);
    if (!c) {
      // eslint-disable-next-line security/detect-object-injection -- Typed key or numeric index from scene code, never user input.
      c = new Color(hex(shadeColors[code] ?? "green-850"));
      cache.set(code, c);
    }
    color.setXYZ(i, c.r, c.g, c.b);
  }
  color.needsUpdate = true;
  return geometry;
}

export type Kit = {
  env: Texture;
  basalt: MeshStandardMaterial;
  jade: MeshBasicMaterial;
  halo: MeshBasicMaterial;
  pewter: MeshStandardMaterial;
  crystal: MeshStandardMaterial;
  shadow: Texture;
  fade: Texture;
  release: () => void;
};

/** The shared material kit of §5.2, one copy per host. */
export function acquireKit(context: SceneContext): Kit {
  const cache: ResourceCache = context.cache;
  const keys: string[] = [];
  const get = <T>(
    key: string,
    create: () => T,
    dispose: (value: T) => void,
  ) => {
    keys.push(key);
    return cache.acquire(key, create, dispose);
  };
  const env = get(
    "env",
    () => environment(context),
    (target) => {
      target.dispose();
    },
  ).texture;
  const normal = get("noise", noiseNormalMap, (texture) => {
    texture.dispose();
  });
  const basalt = get(
    "basalt",
    () =>
      new MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.85,
        metalness: 0,
        normalMap: normal,
        normalScale: new Vector2(0.2, 0.2),
        envMap: env,
        envMapIntensity: 0.6,
      }),
    (material) => {
      material.dispose();
    },
  );
  const jade = get(
    "jade",
    () => new MeshBasicMaterial({ color: hex("jade-400"), toneMapped: false }),
    (material) => {
      material.dispose();
    },
  );
  const halo = get(
    "halo",
    () =>
      new MeshBasicMaterial({
        color: hex("jade-400"),
        toneMapped: false,
        transparent: true,
        opacity: 0.22,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    (material) => {
      material.dispose();
    },
  );
  const pewter = get(
    "pewter",
    () =>
      new MeshStandardMaterial({
        color: hex("green-300"),
        metalness: 1,
        roughness: 0.42,
        envMap: env,
      }),
    (material) => {
      material.dispose();
    },
  );
  const crystal = get(
    "crystal",
    () => {
      // A lower base value than green-50 so facets read instead of
      // clipping to white under the environment.
      // Less metal and more environment than the first cut: the facets read
      // as cut stone with bright and dark planes instead of a matte grey
      // (07 design review, shop item poster).
      const material = new MeshStandardMaterial({
        color: hex("green-200"),
        roughness: 0.04,
        metalness: 0.12,
        flatShading: true,
        envMap: env,
        envMapIntensity: 1.35,
      });
      // §5.2 crystal: Fresnel edge lift and an internal fire term held to a
      // cyan-to-white band (never violet). No transmission pass.
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <dithering_fragment>",
          `#include <dithering_fragment>
          vec3 facing = normalize(vViewPosition);
          float fresnel = pow(1.0 - clamp(abs(dot(normal, facing)), 0.0, 1.0), 3.0);
          float band = 0.5 + 0.5 * sin(dot(normal, vec3(11.0, 7.0, 5.0)));
          vec3 fire = mix(vec3(0.55, 0.93, 0.98), vec3(1.0), band);
          gl_FragColor.rgb += fresnel * 0.7 * fire;`,
        );
      };
      return material;
    },
    (material) => {
      material.dispose();
    },
  );
  const shadow = get("shadow", shadowTexture, (texture) => {
    texture.dispose();
  });
  const fade = get("fade", fadeTexture, (texture) => {
    texture.dispose();
  });
  return {
    env,
    basalt,
    jade,
    halo,
    pewter,
    crystal,
    shadow,
    fade,
    release: () => {
      keys.forEach((key) => {
        cache.release(key);
      });
    },
  };
}

/** §5.2 lighting, identical in every scene. Returns the portal light. */
export function addLights(scene: Scene) {
  const key = new DirectionalLight(0xffffff, 2.2);
  key.position.set(-3, 4, 3);
  scene.add(key, key.target);
  scene.add(new HemisphereLight(hex("green-200"), hex("green-1000"), 0.25));
  const portal = new PointLight(hex("green-50"), 0.6, 4, 1.6);
  scene.add(portal);
  return portal;
}

export function shadowMaterial(kit: Kit) {
  return new MeshBasicMaterial({
    map: kit.shadow,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
}
