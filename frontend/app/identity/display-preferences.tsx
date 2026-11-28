import { setMotionSetting, useMotionSetting } from "../ui/reduced-motion";
import "./display-preferences.css";

/**
 * Display preferences, on the customer and booster preferences pages. The
 * motion setting (P-7; BT-10a): follow the device, or reduce motion here
 * too. It applies at once, and a device that asks for reduced motion is
 * never overridden. The labels go to the copy review.
 */
export function DisplayPreferences() {
  const motion = useMotionSetting();
  return (
    <section
      className="account-panel"
      aria-labelledby="display-preferences-title"
    >
      <h2 id="display-preferences-title">Language and times</h2>
      <p>Dates and times use your device’s time zone unless labeled UTC.</p>
      <fieldset className="display-motion">
        <legend>Motion</legend>
        {/* uxpro N-4 (round 9): unlike the rest of the form, it needs no
            Save. */}
        <p className="display-motion-help">Applies at once.</p>
        <label>
          <input
            type="radio"
            name="motion-setting"
            value="device"
            checked={motion === "device"}
            onChange={() => {
              setMotionSetting("device");
            }}
          />
          Follow device
        </label>
        <label>
          <input
            type="radio"
            name="motion-setting"
            value="reduce"
            checked={motion === "reduce"}
            onChange={() => {
              setMotionSetting("reduce");
            }}
          />
          Reduce motion
        </label>
      </fieldset>
    </section>
  );
}
