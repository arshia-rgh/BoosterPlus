import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Portal } from "./portal";
import { motionReduced } from "../ui/reduced-motion";
import "./sign-in.css";
import "./sign-in-gate.css";

// Set once this page view has decided between playing and still, so a later
// mount (a step change, a remount) starts still: no replay and no blank
// frame. Only ever set inside the effect, so server rendering never shares it.
let brandDecided = false;
// The assembly settles at 1,160 ms; then the stage stays still, so showing it
// again (a resize across 64rem, a rotation) never replays it.
const playMs = 1300;
// The no-JavaScript reveal (sign-in-gate.css) shows the still logo at 4 s;
// from just before then, rebuilding it would hide a logo already shown.
const revealMs = 3900;

type Brand = "wait" | "play" | "still";

// Whether the no-JavaScript reveal has shown (or is about to show) the logo.
function revealed(frame: HTMLElement | null) {
  const svg = frame?.querySelector("svg");
  if (!svg || typeof svg.getAnimations !== "function") return false;
  return svg
    .getAnimations()
    .some((animation) => Number(animation.currentTime ?? 0) >= revealMs);
}

// playora-dark.svg with the P and the O ring split into parts CSS can move.
const brandLogo = (
  <svg
    className="sign-in-brand-logo"
    viewBox="0 0 551 104"
    focusable="false"
    fillRule="evenodd"
  >
    <g className="brand-letters" fill="#eeeae0">
      <path
        transform="translate(105 22)"
        d="M0 0H33Q53 0 53 18T33 36H18V60H0V25H31Q36 25 36 18T31 11H0Z"
      />
      <path transform="translate(164 22)" d="M0 0H18V44H46V60H0Z" />
      <path
        transform="translate(216 22)"
        d="M0 60 25 0H43L68 60H48L43 47H23L18 60ZM28 33H38L33 18Z"
      />
      <path
        transform="translate(284 22)"
        d="M0 0H21L34 21 47 0H68L43 37V60H25V37Z"
      />
      <path
        transform="translate(416 22)"
        d="M0 0H32Q53 0 53 18Q53 30 40 34L59 60H37L18 35V60H0V25H29Q35 25 35 18T29 11H0Z"
      />
      <path
        transform="translate(475 22)"
        d="M0 60 25 0H43L68 60H48L43 47H23L18 60ZM28 33H38L33 18Z"
      />
    </g>
    <g className="brand-mint" fill="#b4e8cb">
      <path
        className="brand-p"
        d="M12 4H45C65 4 76 17 76 35S64 65 45 65H39V43L55 32 30 18V33L4 51V18Q4 4 12 4Z"
      />
      <path className="brand-shard" d="M4 62 29 44V80L4 97Z" />
      <g transform="translate(351 20)">
        <path
          className="brand-arc-a"
          d="M43 4A30 30 0 0 0 7 51L19 39A14 14 0 0 1 34 18Z"
        />
        <path
          className="brand-arc-b"
          d="M51 10 39 22A14 14 0 0 1 23 44L11 56A30 30 0 0 0 51 10Z"
        />
      </g>
    </g>
  </svg>
);

/**
 * Sign-in (register R-010, amended by the owner on 4 December 2026): below
 * 64rem, one card of about 400 px on the ground colour, centred and
 * top-aligned. From 64rem (a container query, so large text or zoom
 * collapses it) the page splits into halves: the PLAYORA wordmark on the
 * sunken ground at the inline start, assembling once when the card first
 * appears, and the card at the inline end. The brand mark only: no game art.
 * The card comes first in the DOM; the stage is aria-hidden. The card's
 * order is wordmark, h1, the staff portal label, email, the terms checkbox
 * above the primary, the primary, then "Lost access to your email?". Top
 * alignment lets an error line grow downward without moving anything above.
 */
export function SignInLayout({
  enabled,
  ready = false,
  portal,
  children,
}: {
  enabled: boolean;
  /** The card has replaced its session-check loader. */
  ready?: boolean;
  portal: Portal;
  children: ReactNode;
}) {
  const [brand, setBrand] = useState<Brand>(() =>
    brandDecided ? "still" : "wait",
  );
  const logo = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (brand === "play") {
      const settle = window.setTimeout(() => {
        setBrand("still");
      }, playMs);
      return () => {
        window.clearTimeout(settle);
      };
    }
    if (!ready || brand !== "wait") return;
    const play = !brandDecided && !motionReduced() && !revealed(logo.current);
    brandDecided = true;
    setBrand(play ? "play" : "still");
  }, [ready, brand]);
  if (!enabled) return children;
  return (
    <div className="sign-in-layout" data-layout="split" data-portal={portal}>
      <div className="sign-in-split">
        <div className="sign-in-panel" data-register="ledger">
          <p className="sign-in-mark">
            <img
              src="/brand/playora-symbol.svg"
              alt=""
              width="32"
              height="32"
            />
            <span>PLAYORA</span>
          </p>
          {children}
        </div>
        <div className="sign-in-brand" aria-hidden="true" data-brand={brand}>
          <div className="sign-in-brand-frame" ref={logo}>
            {brandLogo}
          </div>
        </div>
      </div>
    </div>
  );
}
