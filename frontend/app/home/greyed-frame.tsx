import { useId } from "react";
import { Link } from "../portal-router";
import { useI18n } from "../i18n/provider";
import { ToolField } from "./field-renderer";
import type { GreyedProps } from "./slot";
import type { ToolView } from "./tool-view";

/**
 * The shared greyed hero tool (card #456, FINAL-r2 §2.1): shown when the
 * game's boosting is paused or off and its tool has no greyed form of its
 * own. A real, disabled fieldset described by the state line, with one
 * greyed region inside (.45 and grayscale, home.css). With published data
 * it shows the boost services' names and the climb's rank lists, nothing
 * selected and no price; without, the labels and "—". The primary is a
 * live link to another open service, after the fieldset, or else a real
 * disabled button inside it. No motion, no skeleton, no spinner.
 */
export default function GreyedFrame({
  game,
  view,
  describedBy,
  primary,
}: GreyedProps) {
  const { t } = useI18n("home");
  return (
    <>
      <fieldset
        className="tool-fieldset"
        disabled
        aria-describedby={describedBy}
      >
        <legend className="visually-hidden">
          {t("tool.legend", {
            defaultValue: "Boosting for {{game}}",
            game: game.name,
          })}
        </legend>
        <div className="tool-greyed home-frame" data-greyed>
          {view?.services.length ? <Published view={view} /> : <Blank />}
          {!primary && (
            <div className="home-hero-actions">
              <button
                type="button"
                className="btn"
                data-variant="primary"
                data-size="lg"
                disabled
              >
                {t("tool.buildThisBoost", {
                  defaultValue: "Build this boost",
                })}
              </button>
            </div>
          )}
        </div>
      </fieldset>
      {primary && (
        <div className="home-hero-actions">
          <Link
            className="btn"
            data-variant="primary"
            data-size="lg"
            to={primary.to}
          >
            {primary.label}
          </Link>
        </div>
      )}
    </>
  );
}

/** Staff published names (O3): the services, then the first climb's ranks. */
function Published({ view }: { view: ToolView }) {
  const [first] = view.services;
  const rule = first?.rules.find((item) => item.kind === "progression");
  const pair = rule
    ? (first?.fields ?? []).filter(
        (field) => field.key === rule.from || field.key === rule.to,
      )
    : [];
  return (
    <>
      <ul className="home-frame-services">
        {view.services.map((service) => (
          <li key={service.key} dir="auto" lang="en">
            {service.name}
          </li>
        ))}
      </ul>
      {pair.length > 0 && (
        <div className="home-frame-pair">
          {pair.map((field) => (
            <ToolField key={field.key} field={field} config={view.config} />
          ))}
        </div>
      )}
    </>
  );
}

/** Nothing published: the tool's own labels, each list one "—". */
function Blank() {
  const { t } = useI18n("catalog");
  const id = useId();
  return (
    <div className="home-frame-pair">
      {[
        t("rankLadder.now", { defaultValue: "Now" }),
        t("rankLadder.goal", { defaultValue: "Goal" }),
      ].map((label, index) => (
        <div className="catalog-input" key={label}>
          <label htmlFor={`${id}-${String(index)}`}>{label}</label>
          <select id={`${id}-${String(index)}`}>
            <option>—</option>
          </select>
        </div>
      ))}
    </div>
  );
}
