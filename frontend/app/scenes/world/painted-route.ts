import {
  CircleGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector3,
  type Raycaster,
  type Texture,
} from "three";
import { hex } from "../palette";
import type { RankFamily } from "../types";
import { Tween, durations } from "./motion";
import { setEmblem, type Pieces } from "./objects";
import { along, emblemDiameter, type PathPoint } from "../../home/climb-path";

export { along, type PathPoint };

/**
 * A rank route laid onto a painted path in a chapter's picture (skill
 * decisions of 13 November 2026): the throne stairs in Boosting, the
 * stairway in the Climb, the bridge to the lit gate in the Handoff. Only
 * the visitor's current and target ranks are full emblems; the ranks
 * between them are small jade ticks on the path, and the stretch from
 * current to target is a solid jade stroke in per-step dashes (DESIGN
 * §15.1) that follows the painted path. Everything stands on the diorama
 * layer that carries the path and draws between that layer and the next
 * nearer one, so nearer painted things cover it.
 */

/** "all": every rank has a stop on the path; "ends": current at the start. */
export type RouteMode = "all" | "ends";

export type PaintedRoute = {
  group: Group;
  /**
   * Place the route: `at` maps a picture point to the scene (on its layer,
   * a little toward the camera), `size` maps a painted width to units.
   */
  layout: (at: (u: number, v: number) => Vector3, size: number) => void;
  setSelection: (
    current: RankFamily | null,
    target: RankFamily | null,
    now: number,
    immediate: boolean,
  ) => void;
  pick: (raycaster: Raycaster) => RankFamily | null;
  /** The rank whose stop is nearest a picture-path fraction (dragging). */
  nearest: (point: Vector3) => RankFamily | null;
  setHover: (family: RankFamily | null) => void;
  step: (now: number) => boolean;
  setVisible: (amount: number) => void;
  dispose: () => void;
};

const dashCount = 18;

export function createPaintedRoute(
  pieces: Pieces,
  atlas: Texture | null,
  families: RankFamily[],
  path: PathPoint[],
  mode: RouteMode,
  order: number,
): PaintedRoute {
  const group = new Group();
  const tickGeometry = new CircleGeometry(1, 20);
  const dashGeometry = new PlaneGeometry(1, 1);
  const jade = new MeshBasicMaterial({
    color: hex("jade-400"),
    transparent: true,
    toneMapped: false,
    depthWrite: false,
  });
  const tickMaterial = new MeshBasicMaterial({
    color: hex("green-200"),
    transparent: true,
    opacity: 0.55,
    toneMapped: false,
    depthWrite: false,
  });
  // The two full emblems: the visitor's current and target ranks.
  const current = pieces.token(atlas, families[0] ?? null);
  const target = pieces.token(atlas, families[1] ?? families[0] ?? null);
  const ends = [
    {
      ...current,
      scale: new Tween(0),
      base: 1,
      family: null as RankFamily | null,
    },
    {
      ...target,
      scale: new Tween(0),
      base: 1,
      family: null as RankFamily | null,
    },
  ];
  for (const end of ends) group.add(end.group);
  // One small tick per rank stop ("all" mode), on the path.
  const ticks = (mode === "all" ? families : []).map((family) => {
    const mesh = new Mesh(tickGeometry, tickMaterial);
    mesh.renderOrder = order + 1;
    group.add(mesh);
    return { family, mesh };
  });
  const dashes = Array.from({ length: dashCount }, () => {
    const mesh = new Mesh(dashGeometry, jade);
    mesh.renderOrder = order + 2;
    group.add(mesh);
    return mesh;
  });
  group.traverse((object) => {
    if (object.renderOrder === 0) object.renderOrder = order + 3;
  });
  let place: (u: number, v: number) => Vector3 = () => new Vector3();
  let unit = 1;
  /** The picture's width / height, from where its corners land. */
  let aspect = 1;
  let currentFamily: RankFamily | null = null;
  let targetFamily: RankFamily | null = null;
  let hovered: RankFamily | null = null;
  const trail = new Tween(0);
  let visible = 1;

  /** Where a family stands on the path (0–1), or -1. */
  const slot = (family: RankFamily | null) => {
    const index = family ? families.indexOf(family) : -1;
    if (index < 0) return -1;
    if (mode === "ends") {
      if (family === currentFamily) return 0;
      if (family === targetFamily) return 1;
      return -1;
    }
    return families.length > 1 ? index / (families.length - 1) : 0;
  };

  const arrange = () => {
    ends.forEach((end, index) => {
      end.family = index === 0 ? currentFamily : targetFamily;
      const t = slot(end.family);
      end.group.visible = t >= 0 && visible > 0.01;
      if (t < 0) return;
      const [u, v] = along(path, t);
      end.group.position.copy(place(u, v));
      // Shared rule (home/climb-path.ts, tested): about the painted width,
      // never more than 85% of the gap to the next rank stop.
      const step =
        mode === "all" && families.length > 1 ? 1 / (families.length - 1) : 0;
      const diameter = emblemDiameter(path, t, step, aspect) * unit;
      end.base = diameter / (2 * 0.17);
    });
    ticks.forEach(({ family, mesh }) => {
      const [u, v, w] = along(path, slot(family));
      mesh.position.copy(place(u, v));
      mesh.scale.setScalar(Math.max(0.004, w * unit * 0.07));
      mesh.visible =
        visible > 0.01 && family !== currentFamily && family !== targetFamily;
    });
    // Per-step dashes from the current stop to the target stop, each laid
    // along the painted path's direction.
    const from = Math.max(0, slot(currentFamily));
    const to = Math.max(from, slot(targetFamily));
    dashes.forEach((dash, index) => {
      const a = from + ((to - from) * index) / dashCount;
      const b = from + ((to - from) * (index + 0.55)) / dashCount;
      const [ua, va, wa] = along(path, a);
      const [ub, vb] = along(path, b);
      const pa = place(ua, va);
      const pb = place(ub, vb);
      dash.position.copy(pa).lerp(pb, 0.5);
      dash.rotation.z = Math.atan2(pb.y - pa.y, pb.x - pa.x);
      dash.scale.set(
        Math.max(0.002, pa.distanceTo(pb)),
        Math.max(0.004, wa * unit * 0.07),
        1,
      );
    });
  };

  const emphasis = (index: number) => {
    const family = ends.at(index)?.family ?? null;
    const base = index === 1 ? 1 : 0.85;
    return family && family === hovered ? base * 1.1 : base;
  };

  return {
    group,
    layout: (at, size) => {
      place = at;
      unit = size;
      aspect = unit / Math.max(1e-6, at(0.5, 0).distanceTo(at(0.5, 1)));
      arrange();
    },
    setSelection: (nextCurrent, nextTarget, now, immediate) => {
      currentFamily = nextCurrent;
      targetFamily = nextTarget;
      if (nextCurrent && current.faceMaterial)
        setEmblem(current.faceMaterial, nextCurrent);
      if (nextTarget && target.faceMaterial)
        setEmblem(target.faceMaterial, nextTarget);
      arrange();
      ends.forEach((end, index) => {
        end.scale.set(emphasis(index), now, immediate ? 0 : durations.world);
      });
      trail.jump(0);
      trail.set(1, now, immediate ? 0 : durations.world * 2);
    },
    pick: (raycaster) => {
      // Stops are generous hit discs: emblems and ticks.
      const hits = raycaster.intersectObjects(
        [
          ...ends.filter((end) => end.group.visible).map((end) => end.coin),
          ...ticks.filter((tick) => tick.mesh.visible).map((tick) => tick.mesh),
        ],
        false,
      );
      const hit = hits[0]?.object;
      const end = ends.find((item) => item.coin === hit);
      if (end) return end.family;
      return ticks.find((tick) => tick.mesh === hit)?.family ?? null;
    },
    nearest: (point) => {
      let best: RankFamily | null = null;
      let distance = Infinity;
      for (const family of families) {
        const t = slot(family);
        if (t < 0) continue;
        const [u, v] = along(path, t);
        const d = place(u, v).distanceTo(point);
        if (d < distance) {
          distance = d;
          best = family;
        }
      }
      return best;
    },
    setHover: (family) => {
      if (family === hovered) return;
      hovered = family;
      const now = performance.now();
      ends.forEach((end, index) => {
        end.scale.set(emphasis(index), now, durations.fade);
      });
    },
    step: (now) => {
      let more = false;
      for (const end of ends) {
        if (end.scale.step(now)) more = true;
        end.group.scale.setScalar(end.base * end.scale.value * visible);
      }
      if (trail.step(now)) more = true;
      jade.opacity = 0.95 * visible;
      tickMaterial.opacity = 0.55 * visible;
      dashes.forEach((dash, index) => {
        dash.visible = visible > 0.01 && trail.value * dashCount - index > 0.01;
      });
      return more;
    },
    setVisible: (amount) => {
      visible = amount;
      for (const end of ends)
        end.group.visible = amount > 0.01 && slot(end.family) >= 0;
      for (const tick of ticks)
        tick.mesh.visible =
          amount > 0.01 &&
          tick.family !== currentFamily &&
          tick.family !== targetFamily;
    },
    dispose: () => {
      // The two emblems' face materials own an atlas clone each.
      pieces.release(current.faceMaterial);
      pieces.release(target.faceMaterial);
      tickGeometry.dispose();
      dashGeometry.dispose();
      jade.dispose();
      tickMaterial.dispose();
    },
  };
}
