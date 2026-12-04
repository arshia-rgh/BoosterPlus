/**
 * The painted stairway of the Climb picture (generated climb.png), shared by the
 * live story scene and the phone poster (skill decisions of 13 November
 * 2026: phones get the poster with the two emblems and the trail placed as
 * HTML on the same path points). Pure data: no Three.js.
 */

/** A path point in the picture: u right, v down, w = painted path width. */
export type PathPoint = [u: number, v: number, w: number];

/** The stairway into the storm, foot to summit: a stop for every rank. */
export const climbPath: PathPoint[] = [
  [0.47, 0.93, 0.14],
  [0.47, 0.8, 0.13],
  [0.47, 0.68, 0.12],
  [0.47, 0.58, 0.11],
  [0.47, 0.49, 0.09],
  [0.49, 0.41, 0.075],
  [0.5, 0.34, 0.06],
  [0.49, 0.26, 0.05],
  [0.5, 0.18, 0.045],
];

/**
 * The Boosting picture's throne stairs, foot to the throne step: the current
 * rank at the foot, the target at the top (about 60 px wide at 1440 px).
 */
export const boostPath: PathPoint[] = [
  [0.5, 0.88, 0.075],
  [0.5, 0.65, 0.062],
  [0.5, 0.4, 0.05],
];

/**
 * The Handoff picture's bridge (generated handoff.png), from its foot at the lower
 * left to the lit gate: the ordered rank's way in the story and the moments.
 */
export const bridgePath: PathPoint[] = [
  [0.17, 0.77, 0.08],
  [0.22, 0.72, 0.07],
  [0.28, 0.67, 0.06],
  [0.35, 0.62, 0.055],
  [0.42, 0.56, 0.06],
];

/** A point on the polyline at arc-length fraction t (0 = first point). */
export function along(path: PathPoint[], t: number): PathPoint {
  const lengths: number[] = [];
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    const a = path.at(i - 1);
    const b = path.at(i);
    if (!a || !b) continue;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    lengths.push(length);
    total += length;
  }
  let distance = Math.min(1, Math.max(0, t)) * total;
  for (let i = 1; i < path.length; i += 1) {
    const a = path.at(i - 1);
    const b = path.at(i);
    const length = lengths.at(i - 1) ?? 0;
    if (!a || !b) continue;
    if (distance <= length || i === path.length - 1) {
      const k = length ? Math.min(1, distance / length) : 0;
      return [
        a[0] + (b[0] - a[0]) * k,
        a[1] + (b[1] - a[1]) * k,
        a[2] + (b[2] - a[2]) * k,
      ];
    }
    distance -= length;
  }
  return path.at(-1) ?? [0.5, 0.5, 0.1];
}

/** The points of the path between two fractions, both ends included. */
export function stretch(path: PathPoint[], from: number, to: number) {
  const steps = 24;
  return Array.from({ length: steps + 1 }, (_, index) =>
    along(path, from + ((to - from) * index) / steps),
  );
}

/**
 * An emblem's diameter, in picture widths, at fraction t of a path: about
 * the painted path's width there, but never more than 85% of the gap to the
 * neighbouring rank stop (`step` apart; 0 when only the two ends are shown),
 * so neighbouring emblems never overlap. `aspect` is the picture's width /
 * height (path v runs down the height).
 */
export function emblemDiameter(
  path: PathPoint[],
  t: number,
  step: number,
  aspect: number,
) {
  const [u, v, w] = along(path, t);
  if (step <= 0) return w;
  const [un, vn] = along(path, t + (t + step <= 1 ? step : -step));
  return Math.min(w, Math.hypot(u - un, (v - vn) / aspect) * 0.85);
}
