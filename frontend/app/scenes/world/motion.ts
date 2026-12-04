/**
 * Scene timing (threejs-experience-spec §5.4, §12). Durations are the scene's
 * own constants: under the visitor's "On" override for reduced motion the
 * CSS tokens are 0.01 ms, and scenes switch to minimal crossfades instead.
 */
export const durations = {
  world: 420,
  fade: 140,
  crossfade: 200,
  entrance: 900,
  moment: 1600,
  momentShort: 900,
  reframe: 420,
} as const;

/** cubic-bezier(0.05, 0.7, 0.1, 1) (--ease-enter), solved numerically. */
export function easeEnter(t: number) {
  return bezier(0.05, 0.7, 0.1, 1, t);
}
export function easeStandard(t: number) {
  return bezier(0.2, 0, 0, 1, t);
}

function bezier(x1: number, y1: number, x2: number, y2: number, t: number) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const cx = 3 * x1,
    bx = 3 * (x2 - x1) - cx,
    ax = 1 - cx - bx;
  const cy = 3 * y1,
    by = 3 * (y2 - y1) - cy,
    ay = 1 - cy - by;
  let u = t;
  for (let i = 0; i < 6; i += 1) {
    const x = ((ax * u + bx) * u + cx) * u - t;
    const d = (3 * ax * u + 2 * bx) * u + cx;
    if (Math.abs(d) < 1e-6) break;
    u -= x / d;
  }
  u = Math.min(1, Math.max(0, u));
  return ((ay * u + by) * u + cy) * u;
}

/** A time-bounded tween that can be retargeted; never queues (§8.3). */
export class Tween {
  from = 0;
  to = 0;
  value = 0;
  private start = 0;
  private duration = 1;
  private ease: (t: number) => number = easeEnter;
  active = false;
  constructor(value = 0) {
    this.from = this.to = this.value = value;
  }
  set(target: number, now: number, duration: number, ease = easeEnter) {
    if (target === this.to && this.active) return;
    if (duration <= 0) {
      this.jump(target);
      return;
    }
    this.from = this.value;
    this.to = target;
    this.start = now;
    this.duration = duration;
    this.ease = ease;
    this.active = this.from !== target;
  }
  jump(target: number) {
    this.from = this.to = this.value = target;
    this.active = false;
  }
  step(now: number) {
    if (!this.active) return false;
    const t = Math.min(1, (now - this.start) / this.duration);
    this.value = this.from + (this.to - this.from) * this.ease(t);
    if (t >= 1) this.active = false;
    return true;
  }
}

/**
 * Critically damped spring toward a target (§5.4, response ~350 ms; scrubbed
 * story uses 120 ms). Optional speed cap for time-based moves (1.5 u/s).
 */
export class Damped {
  value: number[];
  target: number[];
  private velocity: number[];
  constructor(values: number[]) {
    this.value = [...values];
    this.target = [...values];
    this.velocity = values.map(() => 0);
  }
  jump(values: number[]) {
    this.value = [...values];
    this.target = [...values];
    this.velocity = values.map(() => 0);
  }
  step(dt: number, response: number, maxSpeed = Infinity) {
    const omega = 2 / Math.max(0.001, response / 1000);
    const x = omega * dt;
    const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    let moving = false;
    for (let i = 0; i < this.value.length; i += 1) {
      // eslint-disable-next-line security/detect-object-injection -- Typed key or numeric index from scene code, never user input.
      const value = this.value[i] ?? 0;
      // eslint-disable-next-line security/detect-object-injection -- Typed key or numeric index from scene code, never user input.
      const target = this.target[i] ?? 0;
      // eslint-disable-next-line security/detect-object-injection -- Typed key or numeric index from scene code, never user input.
      const velocity = this.velocity[i] ?? 0;
      const change = value - target;
      const temp = (velocity + omega * change) * dt;
      let next = target + (change + temp) * decay;
      let nextVelocity = (velocity - omega * temp) * decay;
      if (Math.abs(next - value) > maxSpeed * dt) {
        next = value + Math.sign(next - value) * maxSpeed * dt;
        nextVelocity = Math.sign(nextVelocity) * maxSpeed;
      }
      if (Math.abs(next - target) < 1e-4 && Math.abs(nextVelocity) < 1e-3) {
        next = target;
        nextVelocity = 0;
      } else moving = true;
      // eslint-disable-next-line security/detect-object-injection -- Typed key or numeric index from scene code, never user input.
      this.value[i] = next;
      // eslint-disable-next-line security/detect-object-injection -- Typed key or numeric index from scene code, never user input.
      this.velocity[i] = nextVelocity;
    }
    return moving;
  }
}

export function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
