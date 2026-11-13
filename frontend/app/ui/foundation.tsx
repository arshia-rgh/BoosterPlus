import { useEffect } from "react";
import sansFont from "./fonts/playora-sans-latin.woff2?url";

/** Preloads the one upright UI face (DESIGN §2.1, §11.3). */
export function FoundationHead() {
  return (
    <>
      <link
        rel="preload"
        href={sansFont}
        as="font"
        type="font/woff2"
        crossOrigin="anonymous"
      />
      <meta name="theme-color" content="#06110D" />
    </>
  );
}

/**
 * Server HTML renders with html[data-motion="reduce"] so nothing animates
 * before hydration (DESIGN §10.2 rule 4). After hydration the device
 * setting decides, and changes to it apply live.
 */
export function MotionRoot() {
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Hydration gate for progressive enhancements (e.g. footer disclosures
    // stay open in server HTML and before JavaScript runs).
    root.dataset.hydrated = "";
    const apply = () => {
      if (media.matches) root.dataset.motion = "reduce";
      else delete root.dataset.motion;
    };
    apply();
    media.addEventListener("change", apply);
    return () => {
      media.removeEventListener("change", apply);
    };
  }, []);
  return null;
}
