/**
 * The light on the sign-in logo (sign-in-layout.tsx): the pointer over the
 * logo half moves the plate's key light, the rim that follows it, the
 * reflection band and a small tilt. Values are in the logo's user space
 * (551 × 104). Nothing runs at rest. Design and constants:
 * docs/redesign/review-2026-11-15/signin-metal-2026-12-05/PROPOSAL.md §4–§6.
 *
 * Not scene code: no canvas, no WebGL. Keep the file name clear of the
 * prefixes the staff-build boundary check rejects (stage-, motion-, scene-).
 */
export type Pose = { x: number; y: number; tx: number; ty: number };
type Box = { left: number; top: number; width: number; height: number };

export const rest: Pose = { x: 190, y: -40, tx: 0, ty: 0 };
// The intro pass starts to the right of the logo and travels to rest.
const passFrom = { x: 640, y: 20 };
const passDelay = 260;
const passMs = 1600;
const touchHoldMs = 1200;

const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));

/**
 * The pose a pointer asks for. `frame` is the stage frame's box and `width`
 * the logo's layout width, centred in it: never the tilted logo's own box,
 * which would feed the tilt back into the light.
 */
export function poseAt(
  clientX: number,
  clientY: number,
  frame: Box,
  width: number,
): Pose {
  const scale = 551 / width;
  const left = frame.left + (frame.width - width) / 2;
  const top = frame.top + (frame.height - (width * 104) / 551) / 2;
  return {
    x: clamp((clientX - left) * scale, -80, 631),
    y: clamp((clientY - top) * scale, -110, 214),
    tx: clamp(((clientX - frame.left) / frame.width) * 2 - 1, -1, 1),
    ty: clamp(((clientY - frame.top) / frame.height) * 2 - 1, -1, 1),
  };
}

/**
 * The rim light for a key light at (x, y): it comes from the key's side and
 * fades to nothing as the key crosses the logo's centre, so its change of
 * direction is never seen.
 */
export function rimAt(x: number, y: number) {
  const dx = x - 275;
  const dy = y - 52;
  return {
    azimuth: ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360,
    strength: clamp(Math.hypot(dx / 3, dy) / 60, 0, 1),
  };
}

/** Aims the stage's light at the pointer. Returns the cleanup. */
export function brandLight(stage: HTMLElement, { pass }: { pass: boolean }) {
  const frame = stage.firstElementChild;
  const svg = stage.querySelector("svg");
  if (!frame || !svg) return () => undefined;
  // Typed copies: the functions below are hoisted past the guard.
  const plate: SVGSVGElement = svg;
  const sticky: Element = frame;
  const keys = svg.querySelectorAll(".brand-key");
  const reflections = svg.querySelectorAll("linearGradient");
  const rim = svg.querySelector(".brand-rim");
  const rimLight = svg.querySelector(".brand-rim-light");
  const side = svg.querySelector(".brand-side");

  const now = { ...rest };
  const goal = { ...rest };
  // Smoothing time constants: the light leads, the plate's mass follows.
  let tauLight = 110;
  let tauTilt = 176;
  let frameId = 0;
  let passId = 0;
  let hold = 0;
  let last = 0;
  let slow = 0;
  let off = false;
  let box: { frame: Box; width: number } | null = null;

  function paint() {
    const x = now.x.toFixed(1);
    const y = now.y.toFixed(1);
    for (const key of keys) {
      key.setAttribute("x", x);
      key.setAttribute("y", y);
    }
    const { azimuth, strength } = rimAt(now.x, now.y);
    rimLight?.setAttribute("azimuth", azimuth.toFixed(1));
    rim?.setAttribute("specularConstant", strength.toFixed(2));
    const shift = (30 + now.tx * 90).toFixed(1);
    for (const reflection of reflections)
      reflection.setAttribute(
        "gradientTransform",
        `translate(${shift} 0) skewX(-30)`,
      );
    side?.setAttribute("dx", (-now.tx * 1.6).toFixed(2));
    side?.setAttribute("dy", (2.4 - now.ty * 1.2).toFixed(2));
    // CSSOM, which the style-src policy allows. No transform at rest, so the
    // still logo is the plain vector, not a 3D layer.
    plate.style.setProperty(
      "transform",
      now.tx === 0 && now.ty === 0
        ? ""
        : `perspective(1000px) rotateX(${(now.ty * -5).toFixed(2)}deg) rotateY(${(now.tx * 8).toFixed(2)}deg)`,
    );
  }

  function step(time: number) {
    const dt = Math.min(64, time - (last || time));
    // A device that cannot keep 25 frames a second keeps the still logo. A
    // hidden or throttled page (gaps of a second or more) is not a slow one.
    const gap = time - last;
    if (last) slow = gap > 40 && gap < 250 && !document.hidden ? slow + 1 : 0;
    last = time;
    if (slow >= 20) {
      off = true;
      Object.assign(goal, rest);
    }
    const light = off ? 1 : 1 - Math.exp(-dt / tauLight);
    const tilt = off ? 1 : 1 - Math.exp(-dt / tauTilt);
    now.x += (goal.x - now.x) * light;
    now.y += (goal.y - now.y) * light;
    now.tx += (goal.tx - now.tx) * tilt;
    now.ty += (goal.ty - now.ty) * tilt;
    const moving =
      Math.abs(goal.x - now.x) + Math.abs(goal.y - now.y) > 0.3 ||
      Math.abs(goal.tx - now.tx) + Math.abs(goal.ty - now.ty) > 0.004;
    if (!moving) Object.assign(now, goal);
    paint();
    frameId = moving ? requestAnimationFrame(step) : 0;
    if (!moving) last = 0;
  }

  function run() {
    if (!frameId) frameId = requestAnimationFrame(step);
  }

  function aim(event: PointerEvent) {
    if (off) return;
    // The pointer takes over from the intro pass where the light now is.
    cancelAnimationFrame(passId);
    passId = 0;
    window.clearTimeout(hold);
    box ??= {
      frame: sticky.getBoundingClientRect(),
      width: Number.parseFloat(getComputedStyle(plate).width),
    };
    if (!(box.width > 0) || !box.frame.width || !box.frame.height) return;
    Object.assign(
      goal,
      poseAt(event.clientX, event.clientY, box.frame, box.width),
    );
    tauLight = 110;
    tauTilt = 176;
    run();
  }

  function release(delay: number) {
    window.clearTimeout(hold);
    hold = window.setTimeout(() => {
      Object.assign(goal, rest);
      tauLight = 280;
      tauTilt = 450;
      run();
    }, delay);
  }

  const forget = () => {
    box = null;
  };
  const listening = new AbortController();
  const options = { passive: true, signal: listening.signal };
  stage.addEventListener("pointermove", aim, options);
  stage.addEventListener("pointerdown", aim, options);
  stage.addEventListener(
    "pointerleave",
    (event) => {
      release(event.pointerType === "touch" ? touchHoldMs : 0);
    },
    options,
  );
  stage.addEventListener(
    "pointerup",
    (event) => {
      if (event.pointerType === "touch") release(touchHoldMs);
    },
    options,
  );
  stage.addEventListener(
    "pointercancel",
    () => {
      release(touchHoldMs);
    },
    options,
  );
  // The frame is sticky and the logo's size follows the viewport.
  window.addEventListener("resize", forget, options);
  window.addEventListener("scroll", forget, options);

  // The one light pass that goes with the assembly; skipped while the stage
  // is not displayed (below 64rem).
  if (pass && stage.getClientRects().length) {
    Object.assign(now, passFrom);
    paint();
    let start = 0;
    const travel = (time: number) => {
      start ||= time + passDelay;
      const progress = clamp((time - start) / passMs, 0, 1);
      const eased =
        progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
      now.x = passFrom.x + (rest.x - passFrom.x) * eased;
      now.y = passFrom.y + (rest.y - passFrom.y) * eased;
      paint();
      passId = progress < 1 ? requestAnimationFrame(travel) : 0;
    };
    passId = requestAnimationFrame(travel);
  }

  return () => {
    listening.abort();
    cancelAnimationFrame(frameId);
    cancelAnimationFrame(passId);
    window.clearTimeout(hold);
    Object.assign(now, rest);
    paint();
  };
}
