import {
  AlwaysStencilFunc,
  BufferGeometry,
  EqualStencilFunc,
  KeepStencilOp,
  ReplaceStencilOp,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
  type Texture,
} from "three";

/**
 * A painting as a layered diorama (skill decisions of 13 November 2026,
 * docs/redesign/reviews/THREEJS_SKILL_DECISIONS_2026-11-13.md): three cut-out
 * layers (far, mid, near) made offline from the picture's own depth map,
 * with the background inpainted behind every cut-out. Classic multiplane:
 * each layer stands at its own distance from a reference eye and is scaled
 * by that distance, so from the reference eye the layers reproduce the
 * painting exactly; any camera move away from it shows real parallax
 * between the layers, with no stretched silhouettes.
 */

export type LayerName = "far" | "mid" | "near";

/** Relative distance of each layer behind the reference plane (× depth). */
const recess: Record<LayerName, number> = { far: 1, mid: 0.5, near: 0.12 };

/** Paint order: far first; things on a layer draw just after it. */
export const layerOrder: Record<LayerName, number> = {
  far: 10,
  mid: 20,
  near: 30,
};

export type Diorama = {
  group: Group;
  /** Picture size on the reference plane (scene units). */
  width: number;
  height: number;
  /** Reference eye for a stage aspect and a focus, plus where it looks. */
  rest: (
    stageAspect: number,
    focus: [number, number],
    overscan?: number,
  ) => { eye: Vector3; target: Vector3 };
  /**
   * Lay the layers out for a reference eye (local to the group). Call after
   * `rest` whenever the stage aspect changes.
   */
  arrange: (eye: Vector3) => void;
  /** Scene point (local) on a layer's plane for a picture point (u, v down). */
  point: (layer: LayerName, u: number, v: number) => Vector3;
  /** Scale factor of a layer (objects on it scale the same way). */
  scaleOf: (layer: LayerName) => number;
  /** 0–1 opacity per layer (fading a layer as the camera passes it). */
  setOpacity: (layer: LayerName, amount: number) => void;
  /** Local z of a layer plane. */
  depthOf: (layer: LayerName) => number;
  /** Paint-order base (dioramas further along the flight draw first). */
  setOrder: (base: number) => void;
  /**
   * Clip the mid and near layers to the far layer's frame on screen with
   * stencil value `id` (1–255, unique per diorama in a scene), so no layer
   * shows outside its own picture while the camera moves.
   */
  setClip: (id: number) => void;
  /** Show or hide the fine jade rim around the far layer. */
  showRim: (visible: boolean) => void;
  dispose: () => void;
};

export function createDiorama(
  layers: Partial<Record<LayerName, Texture | null>>,
  options: { height?: number; aspect: number; depth?: number; fov: number },
): Diorama {
  const height = options.height ?? 3;
  const width = height * options.aspect;
  const depth = options.depth ?? 2.4;
  const group = new Group();
  const geometry = new PlaneGeometry(1, 1);
  let eye = new Vector3(0, 0, 6);
  let distance = 6;
  const meshes = new Map<LayerName, Mesh>();
  // Corner radius as a fraction of the half-width and half-height.
  const cornerUniform = {
    value: [0.06, (0.06 * width) / height] as [number, number],
  };
  const materials: MeshBasicMaterial[] = [];
  for (const name of ["far", "mid", "near"] as const) {
    // eslint-disable-next-line security/detect-object-injection -- Closed layer union.
    const texture = layers[name];
    if (!texture) continue;
    texture.colorSpace = SRGBColorSpace;
    // The far layer is opaque and writes depth, so dioramas further along
    // the flight are hidden behind it until it fades.
    const material = new MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: name === "far",
      toneMapped: false,
      // Fully transparent texels (rounded corners, outside a cut-out) are
      // dropped, so they neither show nor mark the stencil.
      alphaTest: 0.01,
    });
    // Rounded aperture corners (DESIGN §5.5): every layer is clipped to the
    // same rounded rectangle, which lines up from the rest eye.
    material.onBeforeCompile = (shader) => {
      shader.uniforms.corner = cornerUniform;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform vec2 corner;`,
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          {
            vec2 q = abs(vMapUv - 0.5) * 2.0 - (1.0 - corner);
            float d = length(max(q / corner, 0.0));
            diffuseColor.a *= 1.0 - smoothstep(0.96, 1.0, d);
          }`,
        );
    };
    material.transparent = true;
    materials.push(material);
    const mesh = new Mesh(geometry, material);
    // eslint-disable-next-line security/detect-object-injection -- Closed layer union.
    mesh.renderOrder = layerOrder[name];
    group.add(mesh);
    meshes.set(name, mesh);
  }

  /** Distance of a layer from the reference eye. */
  const reach = (name: LayerName) =>
    // eslint-disable-next-line security/detect-object-injection -- Closed layer union.
    distance + recess[name] * depth;
  const scaleOf = (name: LayerName) => reach(name) / distance;
  const depthOf = (name: LayerName) => eye.z - reach(name);

  const arrange = (next: Vector3) => {
    eye = next.clone();
    distance = eye.z;
    meshes.forEach((mesh, name) => {
      const k = scaleOf(name);
      // Scaled about the eye: from the eye each layer covers exactly the
      // picture's rectangle on the reference plane (z = 0).
      mesh.position.set(eye.x * (1 - k), eye.y * (1 - k), depthOf(name));
      mesh.scale.set(width * k, height * k, 1);
    });
  };

  const point = (name: LayerName, u: number, v: number) => {
    const k = scaleOf(name);
    const x = (u - 0.5) * width;
    const y = (0.5 - v) * height;
    return new Vector3(
      eye.x + (x - eye.x) * k,
      eye.y + (y - eye.y) * k,
      depthOf(name),
    );
  };

  // A fine jade rim around the far layer: the aperture seen in flight.
  const rimMaterial = new MeshBasicMaterial({
    color: 0x5fd3a0,
    transparent: true,
    opacity: 0.6,
    toneMapped: false,
    depthWrite: false,
  });
  materials.push(rimMaterial);
  const rim = new Mesh(
    roundedFrame(0.06, (0.06 * width) / height),
    rimMaterial,
  );
  group.add(rim);
  const placeRim = () => {
    const k = scaleOf("far");
    rim.position.set(eye.x * (1 - k), eye.y * (1 - k), depthOf("far") + 0.002);
    rim.scale.set(width * k, height * k, 1);
  };
  const arrangeLayers = arrange;
  const arrangeAll = (next: Vector3) => {
    arrangeLayers(next);
    placeRim();
  };

  arrangeAll(eye);

  return {
    group,
    width,
    height,
    rest: (stageAspect, [fu, fv], overscan = 0.9) => {
      // The largest stage-shaped rectangle inside the picture (cover-fit),
      // shrunk by `overscan` so camera moves never reach the edges, centred
      // on the focus and kept inside the picture.
      let vh = height * overscan;
      let vw = vh * stageAspect;
      if (vw > width * overscan) {
        vw = width * overscan;
        vh = vw / stageAspect;
      }
      const clamp = (value: number, size: number, total: number) =>
        Math.min(total / 2 - size / 2, Math.max(-total / 2 + size / 2, value));
      const cx = clamp((fu - 0.5) * width, vw, width);
      const cy = clamp((0.5 - fv) * height, vh, height);
      const z = vh / 2 / Math.tan((options.fov * Math.PI) / 360);
      return {
        eye: new Vector3(cx, cy, z),
        target: new Vector3(cx, cy, 0),
      };
    },
    arrange: arrangeAll,
    point,
    scaleOf,
    depthOf,
    setOpacity: (name, amount) => {
      const mesh = meshes.get(name);
      if (!mesh) return;
      const material = mesh.material as MeshBasicMaterial;
      material.opacity = amount;
      // The far layer writes depth (hiding dioramas behind it) until it
      // starts to fade.
      const writes = name === "far" && amount >= 0.999;
      if (material.depthWrite !== writes) material.depthWrite = writes;
      mesh.visible = amount > 0.005;
    },
    showRim: (visible) => {
      rim.visible = visible;
    },
    setClip: (id) => {
      meshes.forEach((mesh, name) => {
        const material = mesh.material as MeshBasicMaterial;
        material.stencilWrite = true;
        material.stencilRef = id;
        if (name === "far") {
          material.stencilFunc = AlwaysStencilFunc;
          material.stencilZPass = ReplaceStencilOp;
        } else {
          material.stencilFunc = EqualStencilFunc;
          material.stencilZPass = KeepStencilOp;
        }
      });
    },
    setOrder: (base) => {
      meshes.forEach((mesh, name) => {
        // eslint-disable-next-line security/detect-object-injection -- Closed layer union.
        mesh.renderOrder = base + layerOrder[name];
      });
      rim.renderOrder = base + layerOrder.far + 1;
    },
    dispose: () => {
      geometry.dispose();
      rim.geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}

/**
 * A thin rounded-rectangle outline on the unit square (−0.5…0.5), corner
 * radii given as fractions of the half-width and half-height.
 */
function roundedFrame(rx: number, ry: number, thickness = 0.004) {
  const outline: [number, number][] = [];
  const segments = 8;
  const corners: [number, number, number][] = [
    [0.5 - rx / 2, 0.5 - ry / 2, 0],
    [-0.5 + rx / 2, 0.5 - ry / 2, Math.PI / 2],
    [-0.5 + rx / 2, -0.5 + ry / 2, Math.PI],
    [0.5 - rx / 2, -0.5 + ry / 2, (3 * Math.PI) / 2],
  ];
  for (const [cx, cy, start] of corners)
    for (let i = 0; i <= segments; i += 1) {
      const a = start + (i / segments) * (Math.PI / 2);
      outline.push([cx + (Math.cos(a) * rx) / 2, cy + (Math.sin(a) * ry) / 2]);
    }
  const positions: number[] = [];
  for (let i = 0; i < outline.length; i += 1) {
    const a = outline.at(i) ?? [0, 0];
    const b = outline.at((i + 1) % outline.length) ?? [0, 0];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const length = Math.hypot(dx, dy) || 1;
    const nx = (-dy / length) * thickness;
    const ny = (dx / length) * thickness;
    positions.push(
      a[0] - nx,
      a[1] - ny,
      0,
      b[0] - nx,
      b[1] - ny,
      0,
      b[0] + nx,
      b[1] + ny,
      0,
      a[0] - nx,
      a[1] - ny,
      0,
      b[0] + nx,
      b[1] + ny,
      0,
      a[0] + nx,
      a[1] + ny,
      0,
    );
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  return geometry;
}

/**
 * Load a picture's layers through the scene cache and build its diorama.
 * Resolves null when the far layer is unavailable (the caller keeps its
 * poster); every acquired texture is released by `release`.
 */
export async function loadDiorama(
  cache: {
    texture: (url: string, options?: { mipmaps?: boolean }) => Promise<Texture>;
    release: (key: string) => void;
  },
  layers: {
    far: string;
    mid: string;
    near: string;
    aspect: number;
    mipmaps?: boolean;
  },
  options: { height?: number; depth?: number; fov: number },
): Promise<{
  diorama: Diorama;
  release: () => void;
  /** The loaded layer textures (for uploading ahead of first use). */
  textures: Texture[];
} | null> {
  const urls = [layers.far, layers.mid, layers.near];
  const textures = await Promise.all(
    urls.map((url) =>
      cache
        .texture(url, layers.mipmaps === false ? { mipmaps: false } : undefined)
        .catch(() => null),
    ),
  );
  const release = () => {
    for (const url of urls) cache.release(`tex:${url}`);
  };
  const [far, mid, near] = textures;
  if (!far) {
    release();
    return null;
  }
  return {
    diorama: createDiorama(
      { far, mid: mid ?? null, near: near ?? null },
      { ...options, aspect: layers.aspect },
    ),
    release,
    textures: textures.filter((texture): texture is Texture => !!texture),
  };
}
