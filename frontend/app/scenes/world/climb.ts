import {
  Box3,
  BoxGeometry,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type Raycaster,
  type Texture,
} from "three";
import { hex } from "../palette";
import type { AscentSide, RankFamily } from "../types";
import { chamferBox, portalArcGeometry } from "./geometry";
import { paintBasalt, shadowMaterial } from "./materials";
import { Tween, durations, easeEnter, easeStandard } from "./motion";
import { setEmblem, type Pieces } from "./objects";

/**
 * Rank markers (threejs-experience-spec §8.2, restyled per the storyboard of
 * 13 November 2026, docs/redesign/threejs-storyboard-2026-11-13.md): one
 * tall basalt monolith per catalog rank family along a gentle path, each
 * family taller than the last, the final one the tallest (no destination
 * ring). Selected current and target markers carry large emblem tokens on
 * their faces; the route between their bases lights jade segment by segment.
 * Division notches, star/point pips, the ghost, the loadout tray and the
 * same-family layout keep their behaviour. Shared by the configurator,
 * previews, packages and the home story's Climb chapter.
 */

export type ClimbSelection = {
  current?: AscentSide | undefined;
  target?: AscentSide | undefined;
  /** Show a 40% basalt ghost on the next plinth when there is no target. */
  ghost: boolean;
  loadout?:
    { heroes?: number | undefined; together?: boolean | undefined } | undefined;
  dimmed?: ReadonlySet<RankFamily> | undefined;
};

export interface Climb {
  group: Group;
  plinths: { family: RankFamily; group: Group }[];
  setSelection(
    selection: ClimbSelection,
    now: number,
    immediate: boolean,
  ): void;
  /** Advance tweens; true while anything still moves. */
  step(now: number): boolean;
  frameBox(selection: ClimbSelection): Box3;
  /** Centres of the selected tokens, for the camera's minimum token size. */
  tokens(selection: ClimbSelection): Vector3[];
  /** Turn the tokens to face a camera at this yaw (radians). */
  setFacing(yaw: number): void;
  pick(raycaster: Raycaster): RankFamily | null;
  setHover(family: RankFamily | null): void;
  dispose(): void;
}

const pipCount = 25;
/** Monolith footprint, and heights rising per family (the last is tallest). */
export const marker = { width: 0.44, depth: 0.3, base: 0.62, rise: 0.1 };
/** Emblem tokens are mounted large on the marker face (≥ 15% of the stage). */
export const tokenScale = 1.3;
/** Where a token sits, relative to the marker's top-front edge. */
const mount = { below: 0.3, out: 0.07 };
const stone = hex("green-800");
const jade = hex("jade-400");

type Token = {
  group: Group;
  face: MeshBasicMaterial | null;
  pips: Mesh[];
  outer: Mesh[];
  move: Tween;
  from: Vector3;
  to: Vector3;
  scale: number;
};

type Segment = {
  mesh: Mesh;
  material: MeshStandardMaterial;
  light: Tween;
  wanted: number;
  startAt: number;
};

/** Marker base positions along the gentle path, lowest family first. */
export function climbLayout(count: number) {
  return Array.from({ length: count }, (_, i) => {
    const t = count > 1 ? i / (count - 1) : 0;
    return new Vector3(-2.3 + 4.6 * t, 0.03 * i, -1.4 * t * t);
  });
}

export function markerHeight(index: number) {
  return marker.base + marker.rise * index;
}

export function createClimb(
  pieces: Pieces,
  atlas: Texture | null,
  families: { family: RankFamily; divisions: number }[],
  options: { full: boolean },
): Climb {
  const kit = pieces.kit;
  const group = new Group();
  const layout = climbLayout(families.length);
  const disposables: { dispose: () => void }[] = [];
  const own = <T extends { dispose: () => void }>(item: T) => {
    disposables.push(item);
    return item;
  };
  const stoneMaterial = pieces.material(
    new MeshStandardMaterial({ color: stone, roughness: 0.85 }),
  );
  const pipGeometry = own(new BoxGeometry(0.016, 0.016, 0.016));
  const notchGeometry = own(paintBasalt(chamferBox(0.04, 0.022, 0.014, 0.004)));
  const rimGeometry = own(new PlaneGeometry(marker.width * 0.94, 0.014));
  // A small O on every base: basalt-embossed, jade on the selected markers.
  const oGeometries = portalArcGeometry(options.full ? 24 : 16).map(
    (geometry) => own(paintBasalt(geometry)),
  );

  const plinths = families.map(({ family, divisions }, index) => {
    const height = markerHeight(index);
    const holder = new Group();
    const material = pieces.material(kit.basalt.clone());
    const body = new Mesh(
      own(paintBasalt(chamferBox(marker.width, height, marker.depth, 0.03))),
      material,
    );
    body.position.y = height / 2;
    holder.add(body);
    const shadow = new Mesh(
      own(new PlaneGeometry(1, 1)),
      pieces.material(shadowMaterial(kit)),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(0.95, 0.8, 1);
    shadow.position.y = 0.002;
    holder.add(shadow);
    const face = marker.depth / 2 + 0.004;
    // Division notches along the base of the face (§8.2).
    const marks = Array.from(
      { length: divisions > 1 ? divisions : 0 },
      (_, d) => {
        const mark = new Mesh(
          notchGeometry,
          pieces.material(
            new MeshStandardMaterial({
              color: hex("green-700"),
              roughness: 0.85,
            }),
          ),
        );
        const span = (divisions - 1) * 0.065;
        mark.position.set(-span / 2 + d * 0.065, 0.06, face);
        holder.add(mark);
        return mark;
      },
    );
    const oMaterial = pieces.material(
      new MeshStandardMaterial({ color: hex("green-700"), roughness: 0.6 }),
    );
    const o = new Group();
    oGeometries.forEach((geometry) => {
      o.add(new Mesh(geometry, oMaterial));
    });
    o.scale.set(0.045, 0.045, 0.05);
    o.position.set(0, divisions > 1 ? 0.14 : 0.09, face);
    holder.add(o);
    // Hover lightens the top edge to --green-300 (§8.5).
    const rim = new Mesh(
      rimGeometry,
      pieces.material(
        new MeshBasicMaterial({
          color: hex("green-300"),
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      ),
    );
    rim.position.set(0, height - 0.006, face);
    holder.add(rim);
    holder.position.copy(layout.at(index) ?? new Vector3());
    // Markers turn slightly toward the camera along the path.
    holder.rotation.y = -0.22 * (index / Math.max(1, families.length - 1));
    group.add(holder);
    return {
      family,
      group: holder,
      body,
      marks,
      rim,
      material,
      oMaterial,
      height,
    };
  });

  /** A point on marker `index`'s face: x across, y up from its base. */
  const onFace = (index: number, x: number, y: number, out: number) => {
    const plinth = plinths.at(index);
    if (!plinth) return new Vector3();
    // In the climb group's space (the home story scales the group).
    plinth.group.updateMatrix();
    return new Vector3(x, y, marker.depth / 2 + out).applyMatrix4(
      plinth.group.matrix,
    );
  };
  const mountAt = (index: number, x = 0, drop = 0, out = 0) =>
    onFace(
      index,
      x,
      (plinths.at(index)?.height ?? marker.base) - mount.below - drop,
      mount.out + out,
    );

  // Route: one segment per gap between adjacent bases, on the ground in
  // front of the markers; lit solid jade per segment (§5.1, never a gradient).
  const xAxis = new Vector3(1, 0, 0);
  const segments: Segment[] = [];
  const routeAt = (index: number) => onFace(index, 0, 0.012, 0.16);
  for (let i = 0; i < plinths.length - 1; i += 1) {
    const { mesh, material } = pieces.segment();
    const a = routeAt(i);
    const b = routeAt(i + 1);
    const direction = b.clone().sub(a);
    const length = Math.max(0.05, direction.length() - 0.08);
    mesh.position.copy(a.clone().add(b).multiplyScalar(0.5));
    mesh.quaternion.copy(
      new Quaternion().setFromUnitVectors(xAxis, direction.normalize()),
    );
    mesh.scale.set(length, 1.2, 1.8);
    group.add(mesh);
    segments.push({
      mesh,
      material,
      light: new Tween(0),
      wanted: 0,
      startAt: 0,
    });
  }
  const intraParts = pieces.segment();
  const intra: Segment = {
    mesh: intraParts.mesh,
    material: intraParts.material,
    light: new Tween(0),
    wanted: 0,
    startAt: 0,
  };
  intra.mesh.visible = false;
  group.add(intra.mesh);

  const makeToken = (ghost: boolean, scale = 1): Token => {
    const built = pieces.token(
      ghost ? null : atlas,
      ghost ? null : "warrior",
      ghost,
    );
    built.group.scale.setScalar(scale);
    const ring = (radius: number) =>
      Array.from({ length: pipCount }, (_, i) => {
        const pip = new Mesh(pipGeometry, stoneMaterial);
        const angle = Math.PI / 2 - (i / pipCount) * Math.PI * 2;
        pip.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
        pip.visible = false;
        built.group.add(pip);
        return pip;
      });
    const token: Token = {
      group: built.group,
      face: built.faceMaterial,
      pips: ghost ? [] : ring(0.2),
      outer: ghost ? [] : ring(0.228),
      move: new Tween(1),
      from: new Vector3(),
      to: new Vector3(),
      scale,
    };
    built.group.visible = false;
    group.add(built.group);
    return token;
  };
  const current = makeToken(false, tokenScale);
  const target = makeToken(false, tokenScale);
  const ghost = makeToken(true, tokenScale);

  // Loadout tray: markers only for choices the customer made (§8.2).
  const tray = new Group();
  const trayBody = new Mesh(
    own(paintBasalt(chamferBox(0.46, 0.04, 0.18, 0.01))),
    kit.basalt,
  );
  trayBody.position.y = 0.02;
  tray.add(trayBody);
  const markerMaterial = pieces.material(
    // A light stone tone, so markers read against the dark tray.
    new MeshStandardMaterial({ color: hex("green-300"), roughness: 0.85 }),
  );
  const heroGeometry = own(new BoxGeometry(0.05, 0.012, 0.05));
  const heroEdge = own(new BoxGeometry(0.056, 0.004, 0.056));
  const heroes = Array.from({ length: 5 }, (_, i) => {
    const coin = new Mesh(heroGeometry, markerMaterial);
    coin.position.set(-0.19 + i * 0.065, 0.046, 0.02);
    const edge = new Mesh(heroEdge, kit.jade);
    edge.position.y = -0.006;
    coin.add(edge);
    coin.visible = false;
    tray.add(coin);
    return coin;
  });
  tray.visible = false;
  group.add(tray);
  // Play-together marker: a smaller basalt token with a jade edge, seated
  // upright in the tray beside the hero markers (§8.2).
  const together = makeToken(false, 0.42);
  together.group.removeFromParent();
  tray.add(together.group);
  together.group.position.set(0.165, 0.04 + 0.17 * 0.42, 0);
  together.face = null;
  const [togetherCoin, togetherRim, togetherFace] = together.group.children;
  if (togetherCoin instanceof Mesh) togetherCoin.material = markerMaterial;
  if (togetherRim instanceof Mesh) togetherRim.material = kit.jade;
  if (togetherFace instanceof Mesh && togetherFace.material !== stoneMaterial)
    togetherFace.visible = false;

  let hovered: RankFamily | null = null;
  const indexOf = (family: RankFamily | undefined) =>
    family ? families.findIndex((item) => item.family === family) : -1;

  const place = (
    token: Token,
    position: Vector3,
    now: number,
    immediate: boolean,
  ) => {
    if (
      token.group.visible &&
      !immediate &&
      token.to.distanceTo(position) > 1e-4
    ) {
      token.from.copy(token.group.position);
      token.to.copy(position);
      token.move.jump(0);
      token.move.set(1, now, durations.world, easeEnter);
    } else if (immediate || !token.group.visible) {
      token.from.copy(position);
      token.to.copy(position);
      token.move.jump(1);
      token.group.position.copy(position);
    }
  };

  const setPips = (token: Token, side: AscentSide | undefined) => {
    const units = side?.units;
    const max = side?.unitsMax;
    const shown =
      units === undefined
        ? 0
        : max === undefined
          ? pipCount
          : Math.min(pipCount, max);
    const lit =
      units === undefined
        ? 0
        : max === undefined
          ? Math.min(pipCount, units)
          : max > pipCount
            ? Math.round((pipCount * units) / max)
            : Math.min(max, units);
    token.pips.forEach((pip, i) => {
      pip.visible = i < shown;
      pip.material = i < lit ? kit.jade : stoneMaterial;
    });
    // Open-ended bound: a second thin outer ring from 25 upward.
    const outer = units !== undefined && max === undefined && units >= pipCount;
    token.outer.forEach((pip) => {
      pip.visible = outer;
      pip.material = kit.jade;
    });
  };

  const light = (
    segment: Segment,
    wanted: number,
    now: number,
    delay: number,
  ) => {
    if (
      segment.wanted === wanted &&
      (segment.light.active || segment.light.value === wanted)
    )
      return;
    segment.wanted = wanted;
    segment.startAt = now + (wanted ? delay : 0);
  };

  const applyLight = (segment: Segment) => {
    const value = segment.light.value;
    segment.material.color.set(stone).lerp(new Color(jade), value);
    segment.material.emissiveIntensity = value * 0.9;
  };

  /** Token positions: same family puts current back-left, target front-right. */
  const positions = (selection: ClimbSelection) => {
    const ci = indexOf(selection.current?.family);
    const ti = indexOf(selection.target?.family);
    const same = ci >= 0 && ci === ti;
    return {
      ci,
      ti,
      same,
      scale: same ? tokenScale * 0.7 : tokenScale,
      current:
        ci >= 0
          ? mountAt(ci, same ? -0.17 : 0, same ? 0.12 : 0, same ? 0.08 : 0)
          : null,
      target:
        ti >= 0
          ? mountAt(ti, same ? 0.19 : 0, same ? -0.04 : 0, same ? 0.14 : 0)
          : null,
    };
  };

  const climb: Climb = {
    group,
    plinths: plinths.map(({ family, group: plinthGroup }) => ({
      family,
      group: plinthGroup,
    })),
    setSelection(selection, now, immediate) {
      const { ci, ti, same, scale, ...at } = positions(selection);
      if (at.current && selection.current) {
        if (current.face) setEmblem(current.face, selection.current.family);
        current.group.scale.setScalar(scale);
        place(current, at.current, now, immediate);
        current.group.visible = true;
        setPips(current, selection.current);
      } else current.group.visible = false;
      if (at.target && selection.target) {
        if (target.face) setEmblem(target.face, selection.target.family);
        target.group.scale.setScalar(scale);
        place(target, at.target, now, immediate);
        target.group.visible = true;
        setPips(target, selection.target);
      } else target.group.visible = false;
      const ghostIndex = ci + 1;
      if (selection.ghost && ti < 0 && ci >= 0 && ghostIndex < plinths.length) {
        ghost.group.position.copy(mountAt(ghostIndex));
        ghost.group.visible = true;
      } else ghost.group.visible = false;

      // Notches: current and target divisions; within one family, every
      // notch between them (§8.2). Unselected markers stay quiet; the
      // selected ones carry a jade O on their base.
      plinths.forEach((plinth, index) => {
        const lit = new Set<number>();
        if (index === ci && selection.current)
          lit.add(selection.current.division);
        if (index === ti && selection.target)
          lit.add(selection.target.division);
        if (same && index === ci && selection.current && selection.target)
          for (
            let d = selection.current.division;
            d <= selection.target.division;
            d += 1
          )
            lit.add(d);
        plinth.marks.forEach((mark, d) => {
          const material = mark.material;
          material.color.set(lit.has(d) ? jade : hex("green-700"));
          material.emissive.set(lit.has(d) ? jade : 0x000000);
          material.emissiveIntensity = lit.has(d) ? 0.8 : 0;
        });
        const selected = index === ci || index === ti;
        plinth.oMaterial.color.set(selected ? jade : hex("green-700"));
        plinth.oMaterial.emissive.set(selected ? jade : 0x000000);
        plinth.oMaterial.emissiveIntensity = selected ? 0.7 : 0;
        plinth.material.color.setScalar(
          selection.dimmed?.has(plinth.family) ? 0.6 : 1,
        );
      });

      // Route: segments from the current base to the target base, lit in
      // climb order with a 40 ms stagger; the rest fade out in 140 ms.
      let order = 0;
      segments.forEach((segment, index) => {
        const on = ci >= 0 && ti > ci && index >= ci && index < ti;
        light(segment, on ? 1 : 0, now, on ? order++ * 40 : 0);
      });
      intra.mesh.visible = same;
      if (same && at.current && at.target) {
        // Within one family: a short lit link on the face between tokens.
        const a = at.current.clone();
        const b = at.target.clone();
        const direction = b.clone().sub(a);
        intra.mesh.position.copy(a.clone().add(b).multiplyScalar(0.5));
        intra.mesh.quaternion.copy(
          new Quaternion().setFromUnitVectors(
            xAxis,
            direction.clone().normalize(),
          ),
        );
        intra.mesh.scale.set(
          Math.max(0.04, direction.length() - 0.34 * scale),
          1,
          1,
        );
      }
      light(intra, same && !!selection.target ? 1 : 0, now, 0);
      if (immediate)
        for (const segment of [...segments, intra]) {
          segment.light.jump(segment.wanted);
          applyLight(segment);
        }

      // Loadout tray on the ground in front of the current marker.
      const load = selection.loadout;
      const showTray = !!load && ci >= 0;
      tray.visible = showTray;
      if (showTray) {
        tray.position.copy(onFace(ci, 0, 0, 0.3));
        tray.rotation.y = plinths.at(ci)?.group.rotation.y ?? 0;
        heroes.forEach((coin, i) => {
          coin.visible = i < (load.heroes ?? 0);
        });
      }
      together.group.visible = showTray && !!load.together;
    },
    step(now) {
      let moving = false;
      for (const token of [current, target]) {
        if (token.move.step(now)) {
          moving = true;
          const t = token.move.value;
          token.group.position.lerpVectors(token.from, token.to, t);
          // A 0.3-unit arc between markers (§8.3).
          token.group.position.y += Math.sin(Math.PI * Math.min(1, t)) * 0.3;
        }
      }
      for (const segment of [...segments, intra]) {
        if (segment.light.to !== segment.wanted) {
          if (now >= segment.startAt)
            segment.light.set(
              segment.wanted,
              now,
              durations.fade,
              segment.wanted ? easeEnter : easeStandard,
            );
          else moving = true;
        }
        if (segment.light.step(now)) {
          applyLight(segment);
          moving = true;
        }
      }
      return moving;
    },
    frameBox(selection) {
      const box = new Box3();
      const { ci, ti } = positions(selection);
      const radius = 0.17 * tokenScale + 0.06;
      const include = (index: number) => {
        const at = layout.at(index);
        if (!at) return;
        const height = markerHeight(index);
        box.expandByPoint(at.clone().add(new Vector3(-0.3, 0, -0.2)));
        box.expandByPoint(at.clone().add(new Vector3(0.3, height + 0.04, 0.3)));
        // The mounted token, which stands proud of the face.
        const token = mountAt(index);
        box.expandByPoint(token.clone().add(new Vector3(-radius, -radius, 0)));
        box.expandByPoint(token.clone().add(new Vector3(radius, radius, 0.05)));
      };
      if (ci < 0) {
        layout.forEach((_, index) => {
          include(index);
        });
        return box;
      }
      if (ti === ci) [ci - 1, ci, ci + 1].forEach(include);
      else if (ti > ci) [ci, ti].forEach(include);
      else [ci, ci + 1, ci + 2, ci + 3].forEach(include);
      if (selection.loadout) {
        box.expandByPoint(onFace(ci, -0.26, 0, 0.42));
        box.expandByPoint(onFace(ci, 0.26, 0.2, 0.42));
      }
      return box;
    },
    tokens(selection) {
      const at = positions(selection);
      return [at.current, at.target].filter(
        (point): point is Vector3 => point !== null,
      );
    },
    setFacing(yaw) {
      for (const token of [current, target, ghost])
        token.group.rotation.y = yaw;
    },
    pick(raycaster) {
      const hits = raycaster.intersectObjects(
        plinths.map((plinth) => plinth.body),
        false,
      );
      const hit = hits[0]?.object;
      return plinths.find((plinth) => plinth.body === hit)?.family ?? null;
    },
    setHover(family) {
      if (family === hovered) return;
      hovered = family;
      plinths.forEach((plinth) => {
        plinth.rim.material.opacity = plinth.family === family ? 1 : 0;
      });
    },
    dispose() {
      disposables.forEach((item) => {
        item.dispose();
      });
    },
  };
  return climb;
}
