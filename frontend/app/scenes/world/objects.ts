import {
  CircleGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  TorusGeometry,
  type BufferGeometry,
  type Material,
  type Texture,
} from "three";
import { hex } from "../palette";
import type { RankFamily } from "../types";
import {
  chamferBox,
  crystalGeometry,
  frameGeometry,
  glyph,
  portalArcGeometry,
  roundedSlab,
} from "./geometry";
import { paintBasalt, shadowMaterial, type Kit } from "./materials";

/**
 * The object family of threejs-experience-spec §5.1: plinths, emblem
 * tokens, path segments and the four item objects. Nothing else exists in a
 * scene. A Pieces instance owns its geometries and per-object materials.
 */

export const rankOrder: RankFamily[] = [
  "warrior",
  "elite",
  "master",
  "grandmaster",
  "epic",
  "legend",
  "mythic",
  "honor",
  "glory",
  "immortal",
];

export const plinthSize = { width: 0.42, height: 0.16, depth: 0.42 };
const tokenRadius = 0.17;

export class Pieces {
  private geometries: BufferGeometry[] = [];
  private materials: Material[] = [];
  readonly kit: Kit;
  private shared = new Map<string, BufferGeometry>();
  constructor(kit: Kit) {
    this.kit = kit;
  }
  private geometry(key: string, create: () => BufferGeometry) {
    let found = this.shared.get(key);
    if (!found) {
      found = create();
      this.shared.set(key, found);
      this.geometries.push(found);
    }
    return found;
  }
  material<T extends Material>(material: T) {
    this.materials.push(material);
    return material;
  }

  shadow(size: number) {
    const mesh = new Mesh(
      this.geometry("shadow", () => new PlaneGeometry(1, 1)),
      this.material(shadowMaterial(this.kit)),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.scale.set(size, size, 1);
    return mesh;
  }

  /** Plinth with division notches on its front face (§8.2). */
  plinth(notches = 0) {
    const group = new Group();
    const body = new Mesh(
      this.geometry("plinth", () =>
        paintBasalt(
          chamferBox(
            plinthSize.width,
            plinthSize.height,
            plinthSize.depth,
            0.025,
          ),
        ),
      ),
      this.kit.basalt,
    );
    body.position.y = plinthSize.height / 2;
    group.add(body);
    const shadow = this.shadow(0.8);
    shadow.position.y = 0.002;
    group.add(shadow);
    const marks: Mesh[] = [];
    const notchGeometry = this.geometry("notch", () =>
      paintBasalt(chamferBox(0.035, 0.02, 0.012, 0.004)),
    );
    for (let i = 0; i < notches; i += 1) {
      const material = this.material(
        new MeshStandardMaterial({ color: hex("green-700"), roughness: 0.85 }),
      );
      const mark = new Mesh(notchGeometry, material);
      const span = (notches - 1) * 0.06;
      mark.position.set(
        -span / 2 + i * 0.06,
        0.06,
        plinthSize.depth / 2 + 0.004,
      );
      group.add(mark);
      marks.push(mark);
    }
    // Hover lightens the top edge to --green-300 (§8.5).
    const rim = new Mesh(
      this.geometry(
        "rim",
        () => new PlaneGeometry(plinthSize.width * 0.96, 0.012),
      ),
      this.material(
        new MeshBasicMaterial({
          color: hex("green-300"),
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      ),
    );
    rim.position.set(
      0,
      plinthSize.height - 0.004,
      plinthSize.depth / 2 + 0.002,
    );
    group.add(rim);
    return { group, body, marks, rim };
  }

  /** Emblem token: a pewter coin with the rank sprite cell, unlit (§5.2). */
  token(atlas: Texture | null, family: RankFamily | null, ghost = false) {
    const group = new Group();
    const coin = new Mesh(
      this.geometry("coin", () => {
        const geometry = new CylinderGeometry(
          tokenRadius,
          tokenRadius,
          0.045,
          40,
        );
        geometry.rotateX(Math.PI / 2);
        return geometry;
      }),
      ghost
        ? this.material(
            new MeshStandardMaterial({
              color: hex("green-850"),
              roughness: 0.85,
              transparent: true,
              opacity: 0.4,
            }),
          )
        : this.kit.pewter,
    );
    group.add(coin);
    const rim = new Mesh(
      this.geometry(
        "coin-rim",
        () => new TorusGeometry(tokenRadius - 0.006, 0.012, 8, 40),
      ),
      ghost ? coin.material : this.kit.pewter,
    );
    rim.position.z = 0.024;
    group.add(rim);
    let face: Mesh | null = null;
    let faceMaterial: MeshBasicMaterial | null = null;
    if (atlas && family && !ghost) {
      faceMaterial = this.material(
        new MeshBasicMaterial({
          map: atlas.clone(),
          transparent: true,
          toneMapped: false,
          alphaTest: 0.04,
        }),
      );
      face = new Mesh(
        this.geometry(
          "coin-face",
          () => new CircleGeometry(tokenRadius * 0.86, 40),
        ),
        faceMaterial,
      );
      face.position.z = 0.0235;
      group.add(face);
      setEmblem(faceMaterial, family);
    }
    return { group, coin, face, faceMaterial };
  }

  /** One path segment between two points on plinth tops (§5.1). */
  segment() {
    const material = this.material(
      new MeshStandardMaterial({
        color: hex("green-800"),
        roughness: 0.8,
        emissive: new Color(hex("jade-400")),
        emissiveIntensity: 0,
      }),
    );
    const mesh = new Mesh(
      this.geometry("segment", () =>
        paintBasalt(chamferBox(1, 0.03, 0.06, 0.008)),
      ),
      material,
    );
    return { mesh, material };
  }

  crystal(scale: number) {
    const mesh = new Mesh(
      this.geometry("crystal", crystalGeometry),
      this.kit.crystal,
    );
    mesh.scale.setScalar(scale);
    return mesh;
  }

  /** Cluster of 1, 3, 5 or 7 crystals: a scale cue, never a count (§9.3). */
  cluster(count: 1 | 3 | 5 | 7) {
    const group = new Group();
    const layout: [number, number, number, number][] = [
      [0, 0.13, 0, 0.13],
      [-0.12, 0.08, 0.05, 0.085],
      [0.12, 0.075, 0.04, 0.08],
      [-0.06, 0.06, -0.11, 0.07],
      [0.07, 0.055, -0.12, 0.065],
      [-0.19, 0.05, -0.04, 0.055],
      [0.19, 0.05, -0.05, 0.055],
    ];
    layout.slice(0, count).forEach(([x, y, z, s], index) => {
      const crystal = this.crystal(s);
      crystal.position.set(x, y, z);
      crystal.rotation.set(
        index === 0 ? 0 : 0.35 * (index % 2 ? 1 : -1),
        index * 0.7,
        index === 0 ? 0 : 0.18,
      );
      group.add(crystal);
    });
    return group;
  }

  /** Pass token: a thick rounded card with an embossed O (§5.1). */
  pass() {
    const group = new Group();
    const card = new Mesh(
      this.geometry("pass", () =>
        paintBasalt(roundedSlab(0.34, 0.22, 0.05, 0.035)),
      ),
      this.kit.pewter,
    );
    group.add(card);
    portalArcGeometry(16).forEach((geometry, index) => {
      const mark = new Mesh(
        this.geometry(`pass-o-${String(index)}`, () => geometry),
        this.kit.basalt,
      );
      paintBasalt(geometry);
      mark.scale.set(0.07, 0.07, 0.1);
      mark.position.z = 0.03;
      group.add(mark);
    });
    return group;
  }

  /** Evidence frame with an embossed image or play glyph (§5.1, §9.4). */
  frame(kind: "image" | "play") {
    const group = new Group();
    group.add(
      new Mesh(
        this.geometry("frame", () =>
          paintBasalt(frameGeometry(0.34, 0.25, 0.03, 0.03)),
        ),
        this.kit.basalt,
      ),
    );
    const back = new Mesh(
      this.geometry("frame-back", () => new PlaneGeometry(0.29, 0.2)),
      this.material(
        new MeshStandardMaterial({ color: hex("green-900"), roughness: 0.9 }),
      ),
    );
    back.position.z = -0.006;
    group.add(back);
    const glyphMaterial = this.material(
      new MeshStandardMaterial({ color: hex("green-200"), roughness: 0.7 }),
    );
    if (kind === "play") {
      const play = new Mesh(
        this.geometry("glyph-play", () =>
          glyph(
            [
              [-0.03, -0.04],
              [0.05, 0],
              [-0.03, 0.04],
            ],
            0.012,
          ),
        ),
        glyphMaterial,
      );
      play.position.z = 0.004;
      group.add(play);
    } else {
      const mountain = new Mesh(
        this.geometry("glyph-mountain", () =>
          glyph(
            [
              [-0.09, -0.06],
              [0.09, -0.06],
              [0.02, 0.04],
              [-0.01, 0.0],
            ],
            0.012,
          ),
        ),
        glyphMaterial,
      );
      mountain.position.z = 0.004;
      const sun = new Mesh(
        this.geometry("glyph-sun", () =>
          new CylinderGeometry(0.022, 0.022, 0.012, 20).rotateX(Math.PI / 2),
        ),
        glyphMaterial,
      );
      sun.position.set(0.06, 0.05, 0.004);
      group.add(mountain, sun);
    }
    return group;
  }

  /** News slab: a standing slab with three ruled grooves (§5.1). */
  slab() {
    const group = new Group();
    group.add(
      new Mesh(
        this.geometry("slab", () =>
          paintBasalt(roundedSlab(0.36, 0.46, 0.07, 0.02)),
        ),
        this.kit.basalt,
      ),
    );
    const grooveMaterial = this.material(
      new MeshStandardMaterial({ color: hex("green-700"), roughness: 0.9 }),
    );
    [0.1, 0.0, -0.1].forEach((y, index) => {
      const groove = new Mesh(
        this.geometry("groove", () => new PlaneGeometry(1, 0.01)),
        grooveMaterial,
      );
      groove.scale.x = index === 2 ? 0.16 : 0.26;
      groove.position.set(index === 2 ? -0.05 : 0, y, 0.0365);
      group.add(groove);
    });
    return group;
  }

  /** Free per-object materials (and their own maps) before the scene ends. */
  release(material: Material | null | undefined) {
    if (!material) return;
    const index = this.materials.indexOf(material);
    if (index < 0) return;
    this.materials.splice(index, 1);
    const map = (material as { map?: { dispose: () => void } | null }).map;
    if (map) map.dispose();
    material.dispose();
  }

  dispose() {
    this.geometries.forEach((geometry) => {
      geometry.dispose();
    });
    this.materials.forEach((material) => {
      const map = (material as { map?: { dispose: () => void } | null }).map;
      // Atlas clones share the image; dispose only the clone's GPU binding.
      if (map) map.dispose();
      material.dispose();
    });
    this.geometries = [];
    this.materials = [];
    this.shared.clear();
  }
}

/** Points the face material at one sprite cell (ten cells, rank order). */
export function setEmblem(material: MeshBasicMaterial, family: RankFamily) {
  const map = material.map;
  if (!map) return;
  const cell = rankOrder.indexOf(family);
  map.repeat.set(0.1, 1);
  map.offset.set(Math.max(0, cell) * 0.1, 0);
  map.needsUpdate = true;
}
