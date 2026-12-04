import "./preview3d.css";

/**
 * 3D preview card tilt (06-3d-plan §7.4): discovery cards lean toward the
 * pointer in CSS 3D and carry a light sheen where the pointer is. One
 * delegated listener; values reach CSS through custom properties set with
 * CSSOM (no inline style attributes in SSR markup).
 */
const cards = [
  ".game-card",
  ".discovery-game-card",
  ".home-offer",
  ".review-card",
  ".game-service-card",
  ".home-service",
  ".featured-offer",
  ".shop-card",
  ".account-card",
  ".news-card",
  ".package-card",
].join(", ");
const maxTilt = 7;

export function startTilt() {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches)
    return () => undefined;
  let active: HTMLElement | null = null;
  let frame = 0;
  let pending: PointerEvent | null = null;

  const reset = (card: HTMLElement) => {
    card.style.removeProperty("--tilt-x");
    card.style.removeProperty("--tilt-y");
    card.removeAttribute("data-tilting");
  };
  const apply = () => {
    frame = 0;
    const event = pending;
    if (!event) return;
    const target = event.target instanceof Element ? event.target : null;
    const card = target?.closest<HTMLElement>(cards) ?? null;
    if (active && active !== card) reset(active);
    active = card;
    if (!card) return;
    if (!card.querySelector(":scope > .preview3d-sheen")) {
      const sheen = document.createElement("span");
      sheen.className = "preview3d-sheen";
      sheen.setAttribute("aria-hidden", "true");
      card.append(sheen);
    }
    const rect = card.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    card.dataset.tilting = "";
    card.style.setProperty(
      "--tilt-x",
      `${((0.5 - y) * maxTilt).toFixed(2)}deg`,
    );
    card.style.setProperty(
      "--tilt-y",
      `${((x - 0.5) * maxTilt).toFixed(2)}deg`,
    );
    card.style.setProperty("--sheen-x", `${(x * 100).toFixed(1)}%`);
    card.style.setProperty("--sheen-y", `${(y * 100).toFixed(1)}%`);
  };
  const onMove = (event: PointerEvent) => {
    pending = event;
    if (!frame) frame = requestAnimationFrame(apply);
  };
  const onLeave = () => {
    if (active) reset(active);
    active = null;
  };
  document.addEventListener("pointermove", onMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  return () => {
    cancelAnimationFrame(frame);
    document.removeEventListener("pointermove", onMove);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    if (active) reset(active);
    for (const sheen of document.querySelectorAll(".preview3d-sheen"))
      sheen.remove();
  };
}
