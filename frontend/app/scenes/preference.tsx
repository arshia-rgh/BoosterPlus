import { useSyncExternalStore } from "react";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { useI18n } from "../i18n/provider";
import "./preference.css";
import {
  onSceneState,
  scenesEnabled,
  readPreference,
  setPreference,
  type ScenePreference,
} from "./gate";

const optionKeys = {
  auto: ["scenes.preferenceAuto", "Auto"],
  on: ["scenes.preferenceOn", "On"],
  off: ["scenes.preferenceOff", "Off"],
} as const;

/**
 * Footer preference (threejs-experience-spec §4.4): Auto follows the device's
 * reduced-motion setting; On allows scenes in a minimal-motion mode; Off keeps
 * the still posters. Stored in localStorage as a per-viewer convenience.
 */
export function ScenePreferenceControl() {
  const { t } = useI18n("ui");
  const value = useSyncExternalStore<ScenePreference>(
    onSceneState,
    readPreference,
    () => "auto",
  );
  // Absent during SSR and the first render, so hydration matches.
  const enabled = useSyncExternalStore(
    onSceneState,
    scenesEnabled,
    () => false,
  );
  if (!enabled) return null;
  const options = (["auto", "on", "off"] as const).map((key) => {
    // eslint-disable-next-line security/detect-object-injection -- key is the closed preference union.
    const [k, defaultValue] = optionKeys[key];
    return { value: key, label: t(k, { defaultValue }) };
  });
  const label = t("scenes.animatedScenes", { defaultValue: "Animated scenes" });
  return (
    <li className="footer-scenes scene-preference">
      <span className="scene-preference-label" aria-hidden="true">
        {label}
      </span>
      <SegmentedControl
        label={label}
        options={options}
        value={value}
        onChange={setPreference}
      />
    </li>
  );
}
