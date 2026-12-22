import {
  Suspense,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { Portal } from "./portal";
import { SignInSceneContext } from "./sign-in-scene";
import { brandLight } from "./sign-in-light";
import { motionReduced, useMotionReduced } from "../ui/reduced-motion";
import { BrandLogo } from "../brand/brand";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import "../ui/nav-link.css";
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

// The reflection in the plate: one band across the whole wordmark (user
// space), with a hard horizon at .47 to .58. Steel, and the mint lacquer.
const steel = [
  ["0", "#5f6a6a"],
  [".16", "#858f8e"],
  [".3", "#c2cac8"],
  [".345", "#f4f5f0"],
  [".43", "#fafaf5"],
  [".47", "#cfd6d3"],
  [".5", "#727d7c"],
  [".58", "#3f4948"],
  [".7", "#5d6867"],
  [".86", "#a7b0af"],
  ["1", "#5f6a6a"],
] as const;
const mint = [
  ["0", "#74ad90"],
  [".16", "#90c8aa"],
  [".3", "#bfeed6"],
  [".345", "#cff4e0"],
  [".43", "#d9f8e7"],
  [".47", "#b4e8cb"],
  [".5", "#7fbd9d"],
  [".58", "#528c70"],
  [".7", "#6ea88b"],
  [".86", "#a2d9bc"],
  ["1", "#74ad90"],
] as const;

function Reflection({
  id,
  stops,
}: {
  id: string;
  stops: readonly (readonly [string, string])[];
}) {
  return (
    <linearGradient
      id={id}
      gradientUnits="userSpaceOnUse"
      x1="0"
      y1="0"
      x2="300"
      y2="0"
      spreadMethod="repeat"
      gradientTransform="translate(30 0) skewX(-30)"
    >
      {stops.map(([offset, color]) => (
        <stop key={offset} offset={offset} stopColor={color} />
      ))}
    </linearGradient>
  );
}

// playora-dark.svg as one brushed steel plate (owner, 5 December 2026;
// docs/redesign/review-2026-11-15/signin-metal-2026-12-05/PROPOSAL.md). The
// translates are baked into the paths so the reflection is one band, and the
// P and the O ring are split into parts CSS can move. All SVG attributes: the
// style-src policy is not involved. sign-in-light.ts moves the lights.
const brandLogo = (
  <svg
    className="sign-in-brand-logo"
    viewBox="0 0 551 104"
    focusable="false"
    fillRule="evenodd"
  >
    <defs>
      <Reflection id="brand-env" stops={steel} />
      <Reflection id="brand-env-mint" stops={mint} />
      <filter
        id="brand-steel"
        filterUnits="userSpaceOnUse"
        x="-20"
        y="-24"
        width="591"
        height="152"
        colorInterpolationFilters="sRGB"
      >
        {/* Height map: a 2.2-unit chamfer inside the silhouette. */}
        <feGaussianBlur in="SourceAlpha" stdDeviation="1.5" result="soft" />
        <feComponentTransfer in="soft" result="ramp">
          <feFuncA type="table" tableValues="0 0 0 0 0 0 .17 .35 .56 .85 1" />
        </feComponentTransfer>
        <feGaussianBlur in="ramp" stdDeviation=".35" result="bevel" />
        {/* Brushing: horizontal grooves cut 6% into the plateau. */}
        <feTurbulence
          type="fractalNoise"
          baseFrequency=".02 .8"
          numOctaves="2"
          seed="3"
          result="noise"
        />
        <feColorMatrix
          in="noise"
          type="matrix"
          values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0"
          result="grooves"
        />
        <feComposite
          in="bevel"
          in2="grooves"
          operator="arithmetic"
          k1=".06"
          k2=".94"
          k3="0"
          k4="0"
          result="height"
        />
        {/* Key light (the pointer): body falloff and the streaked highlight. */}
        <feDiffuseLighting
          in="height"
          surfaceScale="1.5"
          diffuseConstant="1.15"
          lightingColor="#ffffff"
          result="diff"
        >
          <fePointLight className="brand-key" x="190" y="-40" z="90" />
        </feDiffuseLighting>
        <feSpecularLighting
          in="height"
          surfaceScale="1.5"
          specularConstant=".8"
          specularExponent="60"
          lightingColor="#ffffff"
          result="spec"
        >
          <fePointLight className="brand-key" x="190" y="-40" z="46" />
        </feSpecularLighting>
        {/* Rim (the pointer's direction): the chamfers facing the light. */}
        <feSpecularLighting
          className="brand-rim"
          in="bevel"
          surfaceScale="1.5"
          specularConstant="1"
          specularExponent="7"
          lightingColor="#ffffff"
          result="rim0"
        >
          <feDistantLight
            className="brand-rim-light"
            azimuth="227.3"
            elevation="4"
          />
        </feSpecularLighting>
        <feComponentTransfer in="rim0" result="rim">
          <feFuncA type="linear" slope="1.35" intercept="-.2" />
        </feComponentTransfer>
        {/* Kicker (fixed, cool): keeps the far chamfers off the ground. */}
        <feSpecularLighting
          in="bevel"
          surfaceScale="1.5"
          specularConstant=".6"
          specularExponent="14"
          lightingColor="#8fa5a0"
          result="kick"
        >
          <feDistantLight azimuth="40" elevation="20" />
        </feSpecularLighting>
        {/* Face: reflection x grain x body light, plus the three lights. */}
        <feColorMatrix
          in="noise"
          type="matrix"
          values=".16 0 0 0 .86  .16 0 0 0 .86  .16 0 0 0 .86  0 0 0 0 1"
          result="grain"
        />
        <feComposite
          in="SourceGraphic"
          in2="grain"
          operator="arithmetic"
          k1="1.06"
          k2="0"
          k3="0"
          k4="0"
          result="tex"
        />
        <feComposite
          in="tex"
          in2="diff"
          operator="arithmetic"
          k1=".56"
          k2=".36"
          k3="0"
          k4="0"
          result="lit"
        />
        <feComposite
          in="kick"
          in2="lit"
          operator="arithmetic"
          k1="0"
          k2="1"
          k3="1"
          k4="0"
          result="lit2"
        />
        <feComposite
          in="rim"
          in2="lit2"
          operator="arithmetic"
          k1="0"
          k2="1"
          k3="1"
          k4="0"
          result="lit3"
        />
        <feComposite
          in="spec"
          in2="lit3"
          operator="arithmetic"
          k1="0"
          k2="1"
          k3="1"
          k4="0"
          result="shine"
        />
        <feComposite in="shine" in2="SourceAlpha" operator="in" result="face" />
        {/* The plate's thickness: a dark side wall under the face. */}
        <feOffset
          className="brand-side"
          in="SourceAlpha"
          dx="0"
          dy="2.4"
          result="drop"
        />
        <feFlood floodColor="#1c2624" result="wall" />
        <feComposite in="wall" in2="drop" operator="in" result="side" />
        <feMerge>
          <feMergeNode in="side" />
          <feMergeNode in="face" />
        </feMerge>
      </filter>
    </defs>
    <g className="brand-metal" filter="url(#brand-steel)">
      <g className="brand-letters" fill="url(#brand-env)">
        <path d="M105 22H138Q158 22 158 40T138 58H123V82H105V47H136Q141 47 141 40T136 33H105Z" />
        <path d="M164 22H182V66H210V82H164Z" />
        <path d="M216 82 241 22H259L284 82H264L259 69H239L234 82ZM244 55H254L249 40Z" />
        <path d="M284 22H305L318 43 331 22H352L327 59V82H309V59Z" />
        <path d="M416 22H448Q469 22 469 40Q469 52 456 56L475 82H453L434 57V82H416V47H445Q451 47 451 40T445 33H416Z" />
        <path d="M475 82 500 22H518L543 82H523L518 69H498L493 82ZM503 55H513L508 40Z" />
      </g>
      <g className="brand-mint" fill="url(#brand-env-mint)">
        <path
          className="brand-p"
          d="M12 4H45C65 4 76 17 76 35S64 65 45 65H39V43L55 32 30 18V33L4 51V18Q4 4 12 4Z"
        />
        <path className="brand-shard" d="M4 62 29 44V80L4 97Z" />
        <path
          className="brand-arc-a"
          d="M394 24A30 30 0 0 0 358 71L370 59A14 14 0 0 1 385 38Z"
        />
        <path
          className="brand-arc-b"
          d="M402 30 390 42A14 14 0 0 1 374 64L362 76A30 30 0 0 0 402 30Z"
        />
      </g>
    </g>
  </svg>
);

const noSubscription = () => () => undefined;
const notStill = () => false;

/**
 * Sign-in (canvas SignIn, AdmLogin and ProLogin boards; DESIGN §7.1).
 * Customers: game pictures cross-fade behind the page (42 s, with a Pause
 * control), the PLAYORA steel plate on the stage at the inline start, lit by
 * the pointer (owner, 5 December 2026), and the card at the inline end; below
 * 1024 the plate sits above the card, as on the canvas 768 board. Staff (admin, pro): a centred column,
 * the logo and portal pill above a 480 px card, no art. The stage is
 * aria-hidden; the card's own order is unchanged. Top alignment lets an
 * error line grow downward without moving anything above.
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
  const { t, i18n } = useI18n("ui");
  const [brand, setBrand] = useState<Brand>(() =>
    brandDecided ? "still" : "wait",
  );
  const [paused, setPaused] = useState(false);
  const scene = useContext(SignInSceneContext);
  // Read with the layout, not the lazy art, so Pause is there on the first
  // paint and nothing moves when the art arrives.
  const still = useSyncExternalStore(
    noSubscription,
    scene?.still ?? notStill,
    notStill,
  );
  const logo = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  // Pause sits at the viewport's foot (the language is in the card's footer
  // row). The card's column keeps its measured height free, so larger text
  // never puts it over the card (WCAG 1.4.4).
  useEffect(() => {
    const row = controls.current;
    const stage = row?.parentElement;
    if (!row || !stage || typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(() => {
      stage.style.setProperty(
        "--sign-in-controls-h",
        `${String(Math.ceil(row.getBoundingClientRect().height))}px`,
      );
    });
    observer.observe(row);
    return () => {
      observer.disconnect();
    };
  }, [enabled]);
  // The light pass goes with the assembly, once.
  const pass = useRef(false);
  const reduced = useMotionReduced();
  const lit = brand !== "wait";
  // Before paint, so the pass never starts from a flash of the rest pose.
  useLayoutEffect(() => {
    const stage = logo.current?.parentElement;
    if (!lit || reduced || !stage) return;
    if (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(forced-colors: active)").matches
    )
      return;
    const withPass = pass.current;
    pass.current = false;
    return brandLight(stage, { pass: withPass });
  }, [lit, reduced]);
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
    pass.current = play;
    setBrand(play ? "play" : "still");
  }, [ready, brand]);
  if (!enabled) return children;
  if (portal !== "customer")
    return (
      <div className="sign-in-layout" data-layout="column" data-portal={portal}>
        <p className="sign-in-mark">
          <BrandLogo />
          <span className="staff-pill">
            {portal === "admin"
              ? t("staffShell.admin", { defaultValue: "Admin" })
              : t("staffShell.pro", { defaultValue: "Pro" })}
          </span>
        </p>
        <div className="sign-in-panel" data-register="ledger">
          {children}
        </div>
      </div>
    );
  return (
    <div className="sign-in-layout" data-layout="scene" data-portal={portal}>
      {scene && (
        <Suspense fallback={<div className="sign-in-art" aria-hidden="true" />}>
          {scene.art({ paused, still })}
        </Suspense>
      )}
      <div className="sign-in-brand" aria-hidden="true" data-brand={brand}>
        <div className="sign-in-brand-frame" ref={logo}>
          {brandLogo}
        </div>
      </div>
      <div className="sign-in-form">
        <div className="sign-in-panel" data-register="ledger">
          {children}
        </div>
      </div>
      <div className="sign-in-controls" ref={controls}>
        {scene && (
          <button
            type="button"
            className="btn sign-in-pause"
            // "Animated scenes: Off": hidden (CSS), but its place is kept
            // from the first paint, before the setting is read.
            data-still={still || undefined}
            data-variant="secondary"
            data-size="sm"
            onClick={() => {
              setPaused(!paused);
            }}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" focusable="false">
              {paused ? (
                <path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 8 5.5z" />
              ) : (
                <>
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </>
              )}
            </svg>
            {paused ? (
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="signIn.play"
                defaults="Play <hidden>background motion</hidden>"
                components={{ hidden: <span className="visually-hidden" /> }}
              />
            ) : (
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="signIn.pause"
                defaults="Pause <hidden>background motion</hidden>"
                components={{ hidden: <span className="visually-hidden" /> }}
              />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
