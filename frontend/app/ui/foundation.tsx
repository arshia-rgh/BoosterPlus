import { useEffect } from "react";
import { motionReduced, onMotionReduced } from "./reduced-motion";
import sansFont from "./fonts/playora-sans-latin.woff2?url";
import localeScripts from "../i18n/locale-scripts.css?url";

/** Preloads the one upright UI face (DESIGN §2.1, §11.3); other languages
 * also get their script fallbacks and right-to-left rules. */
export function FoundationHead({ locale = "en" }: { locale?: string }) {
  return (
    <>
      {locale !== "en" && <link rel="stylesheet" href={localeScripts} />}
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
 * before hydration (DESIGN §10.2 rule 4). After hydration motion is reduced
 * when the device asks for it or the motion setting is "Reduce motion"
 * (I-4, P-7: the setting only ever reduces), and changes to either apply
 * live.
 */
export function MotionRoot({
  scenesOff,
}: {
  /** The storefront's saved "Animated scenes: Off"; staff sites have none. */
  scenesOff?: () => boolean;
}) {
  useEffect(() => {
    const root = document.documentElement;
    // Hydration gate for progressive enhancements (e.g. footer disclosures
    // stay open in server HTML and before JavaScript runs).
    root.dataset.hydrated = "";
    const apply = () => {
      if (motionReduced()) root.dataset.motion = "reduce";
      else delete root.dataset.motion;
    };
    apply();
    // For CSS: the loading sweep rests with it too (#963).
    if (scenesOff?.()) root.dataset.scenes = "off";
    return onMotionReduced(apply);
  }, [scenesOff]);
  return null;
}
