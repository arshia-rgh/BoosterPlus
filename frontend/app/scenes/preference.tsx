import { useSyncExternalStore } from "react";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import "./preference.css";
import {
  onSceneState,
  scenesEnabled,
  readPreference,
  setPreference,
  type ScenePreference,
} from "./gate";

const options = [
  { value: "auto", label: "Auto" },
  { value: "on", label: "On" },
  { value: "off", label: "Off" },
] as const;

/**
 * Footer preference (threejs-experience-spec §4.4): Auto follows the device's
 * reduced-motion setting; On allows scenes in a minimal-motion mode; Off keeps
 * the still posters. Stored in localStorage as a per-viewer convenience.
 */
export function ScenePreferenceControl() {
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
  return (
    <li className="footer-scenes scene-preference">
      <span className="scene-preference-label" aria-hidden="true">
        Animated scenes
      </span>
      <SegmentedControl
        label="Animated scenes"
        options={options}
        value={value}
        onChange={setPreference}
      />
    </li>
  );
}
