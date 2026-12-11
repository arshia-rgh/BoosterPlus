import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from "react";
import { Trans } from "react-i18next";
import { Link } from "../../portal-router";
import { useI18n } from "../../i18n/provider";
import { Icon } from "../../ui/icon";
import { useMotionReduced } from "../../ui/reduced-motion";
import { onSceneState, readPreference } from "../../scenes/gate";
import { customBoostPath } from "../../catalog/boost-urls";
import { allowed } from "../../catalog/climb-choice";
import { isWinRateField } from "../../catalog/win-rate";
import {
  matches,
  optionsFor,
  visibleAnswers,
  type Answers,
  type Field,
  type Service,
} from "../../catalog/model";
import { ToolField } from "../field-renderer";
import type { ClimbChoice } from "../hero-climb";
import { BoostLink, type GreyedProps, type ToolProps } from "../slot";
import type { ToolView } from "../tool-view";
import "./tool-world-of-warcraft.css";

/**
 * World of Warcraft's homepage tool, "the content board" (card #465,
 * FINAL-r2 §2.2): radio cards, one per published boost service (an
 * activity) with its description line, then the chosen service's
 * estimate-stage fields in place through the shared renderer, a recap and
 * "Build this boost". The panel swaps instantly; no estimate in v1. Rating
 * and level ranges (progression pairs) are left out until a later card.
 */
export default function WorldOfWarcraftTool({ game, view, climb }: ToolProps) {
  const { t } = useI18n("home");
  // shortcut: until #461, the loader may send the climb instead of the view
  // (a rank progression); the board then offers the climb's one service.
  const board: ToolView | null =
    view ??
    (climb && {
      slug: climb.slug,
      config: climb.config,
      services: [
        {
          ...climb.service,
          description: "",
          fields: climb.service.fields.filter(
            (field) => field.stage === "estimate",
          ),
        },
      ],
    });
  const services = board?.services ?? [];
  const [chosen, setChosen] = useState(services[0]?.key);
  const [answers, setAnswers] = useState<Record<string, Answers>>({});
  const service = services.find((item) => item.key === chosen) ?? services[0];
  const flight = useRef<HTMLDivElement>(null);
  useFlight(flight, service ? services.indexOf(service) : 0, services.length);
  if (!board || !service) return <BoostLink slug={game.slug} />;
  // Catalog defaults show from the start, as the configurator's form does.
  const own = visibleAnswers(service, answers[service.key] ?? {}, "estimate");
  const fields = panelFields(service, own);
  // Only values the configurator's hand-off accepts: one it rejects (a
  // keystone level out of range) would empty the whole hand-off.
  const handed = Object.fromEntries(
    fields.flatMap((field) => {
      const value = own[field.key];
      return (typeof value === "string" || Array.isArray(value)) &&
        value.length > 0 &&
        allowed(field, value, board.config)
        ? [[field.key, value]]
        : [];
    }),
  ) as ClimbChoice["answers"];
  const choice: ClimbChoice = {
    service: service.key,
    answers: handed,
    example: false,
  };
  return (
    <div className="wow-tool">
      <div className="wow-board" ref={flight}>
        <Cards services={services} chosen={service.key} choose={setChosen} />
        <div className="wow-panel">
          <div className="wow-fields">
            {fields.map((field) => (
              <ToolField
                key={`${service.key}:${field.key}`}
                field={field}
                config={board.config}
                value={own[field.key]}
                change={(value) => {
                  setAnswers((previous) => ({
                    ...previous,
                    // Answers a condition now hides are dropped, as in
                    // the configurator's form.
                    [service.key]: visibleAnswers(
                      service,
                      { ...own, [field.key]: value ?? "" },
                      "estimate",
                    ),
                  }));
                }}
              />
            ))}
          </div>
          <Recap>
            <Answered service={service} view={board} answers={handed} />
          </Recap>
          <div className="home-hero-actions">
            <Link
              className="btn"
              data-variant="primary"
              data-size="lg"
              to={customBoostPath(game.slug, service.key, services)}
              state={{ climbChoice: choice }}
            >
              {t("tool.buildThisBoost", { defaultValue: "Build this boost" })}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * The greyed board (FINAL-r2 §2.2): boosting is paused or off. Two greyed
 * regions, each a real box: (a) the cards, with the published service names
 * or one "—" card, nothing chosen; (b) the panel, its labels with "—", then
 * the recap and a disabled "Build this boost". When another service is open,
 * the recap and the button are not rendered and its live link follows the
 * fieldset in their place; a panel with nothing left in it is left out.
 */
export function Greyed({ game, view, describedBy, primary }: GreyedProps) {
  const { t } = useI18n("home");
  const id = useId();
  const services = view?.services ?? [];
  const first = services[0];
  const labels = first ? panelFields(first, {}) : [];
  return (
    <div className="wow-tool">
      <div className="wow-board">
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
          <Cards services={services} greyed />
          {(labels.length > 0 || !primary) && (
            <div className="tool-greyed wow-panel" data-greyed>
              {labels.length > 0 && (
                <div className="wow-fields">
                  {labels.map((field) => (
                    <div className="catalog-input" key={field.key}>
                      <label
                        htmlFor={`${id}-${field.key}`}
                        lang="en"
                        dir="auto"
                      >
                        {field.label}
                      </label>
                      {/* A number field is a box, a choice a select: each
                          as it looks live, with "—" for its value. */}
                      {field.type === "integer" || isWinRateField(field) ? (
                        <input id={`${id}-${field.key}`} value="—" readOnly />
                      ) : (
                        <select id={`${id}-${field.key}`}>
                          <option>—</option>
                        </select>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {!primary && (
                <>
                  <Recap>—</Recap>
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
                </>
              )}
            </div>
          )}
        </fieldset>
        {primary && (
          <div className="home-hero-actions wow-live">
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
      </div>
    </div>
  );
}

/** "What do you want to run?": native radio cards (DESIGN §6.3), never
 * tabs or a segmented control. Greyed, none is chosen; with nothing
 * published, one "—" card. */
function Cards({
  services,
  chosen,
  choose,
  greyed = false,
}: {
  services: readonly Service[];
  chosen?: string;
  choose?: (key: string) => void;
  greyed?: boolean;
}) {
  const { t } = useI18n("home");
  const name = useId();
  const cards = services.length
    ? services
    : [{ key: "", name: "—", description: "" }];
  return (
    <fieldset
      className={greyed ? "tool-greyed wow-cards" : "wow-cards"}
      data-greyed={greyed || undefined}
    >
      <legend className="wow-question">
        {t("tool.worldOfWarcraft.question", {
          defaultValue: "What do you want to run?",
        })}
      </legend>
      <div className="choice-cards">
        {cards.map((service) => (
          <label
            key={service.key}
            className="choice-card"
            data-checked={service.key === chosen || undefined}
          >
            <input
              type="radio"
              name={name}
              value={service.key}
              checked={service.key === chosen}
              onChange={() => choose?.(service.key)}
              aria-labelledby={`${name}-${service.key}-name`}
              aria-describedby={
                service.description ? `${name}-${service.key}` : undefined
              }
            />
            {/* Catalog text in English, isolated, so in Arabic every card's
                text starts at the same (right) edge. */}
            <span className="wow-card-text">
              <span id={`${name}-${service.key}-name`}>
                <bdi lang="en">{service.name}</bdi>
              </span>
              {/* On every card that can be chosen, with or without a
                  description, so the check never adds a line when a card is
                  chosen; a greyed card without one has none. */}
              {(service.description || !greyed) && (
                <span className="wow-card-line" id={`${name}-${service.key}`}>
                  {/* Its own direction, so a clamped line ends in "…" after
                      the English text, in an Arabic page too. */}
                  {service.description && (
                    <span className="wow-card-clamp" lang="en" dir="auto">
                      {service.description}
                    </span>
                  )}
                  {/* Out of the flow, at the line's end, so choosing a card
                      never re-wraps its name or moves the panel. */}
                  {service.key === chosen && (
                    <Icon name="check" size="sm" className="wow-check" />
                  )}
                </span>
              )}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Recap({ children }: { children: ReactNode }) {
  const { t } = useI18n("home");
  return (
    <p className="wow-recap">
      <span className="wow-recap-label">
        {t("tool.worldOfWarcraft.recap", { defaultValue: "Your boost" })}
      </span>{" "}
      {children}
    </p>
  );
}

/** The recap: the service, then each answered field as "Label: value".
 * Catalog names and option labels are English (`lang="en"`); numbers and
 * yes/no are the visitor's language. */
function Answered({
  service,
  view,
  answers,
}: {
  service: Service;
  view: ToolView;
  answers: ClimbChoice["answers"];
}) {
  const { t, i18n } = useI18n("home");
  const { t: catalogT, locale, formatNumber } = useI18n("catalog");
  const list = new Intl.ListFormat(locale, { type: "conjunction" });
  const parts = service.fields.flatMap((field) => {
    const value = answers[field.key];
    if (value === undefined) return [];
    const options = optionsFor(field, view.config);
    const label = (key: string) =>
      options.find((option) => option.key === key)?.label ?? key;
    const own = field.type === "integer" || field.type === "boolean";
    const text = Array.isArray(value)
      ? list.format(value.map(label))
      : field.type === "integer"
        ? formatNumber(Number(value))
        : field.type === "boolean"
          ? value === "true"
            ? catalogT("dynamicForm.yes", { defaultValue: "Yes" })
            : catalogT("dynamicForm.no", { defaultValue: "No" })
          : label(value);
    return [
      <span key={field.key}>
        {" · "}
        <Trans
          i18n={i18n}
          t={t}
          i18nKey="tool.worldOfWarcraft.recapPart"
          defaults="<label>{{label}}</label>: <value>{{value}}</value>"
          values={{ label: field.label, value: text }}
          components={{
            label: <bdi lang="en" dir="auto" />,
            value: own ? <bdi /> : <bdi lang="en" dir="auto" />,
          }}
        />
      </span>,
    ];
  });
  return (
    <>
      <bdi lang="en" dir="auto">
        {service.name}
      </bdi>
      {parts}
    </>
  );
}

/** The types the shared renderer draws (home/field-renderer.tsx ToolField);
 * any other field is absent from the live and the greyed panel alike. */
const drawn = new Set([
  "radio",
  "multiselect",
  "integer",
  "select",
  "rank",
  "boolean",
]);

/** The panel's fields: the service's estimate-stage fields that are shown
 * for these answers, without any progression pair (rating and level ranges
 * come with a later card; until then they are absent, not greyed). */
function panelFields(service: Service, answers: Answers): Field[] {
  const ranged = new Set(
    service.rules.flatMap((rule) =>
      rule.kind === "progression" || rule.kind === "numeric_progression"
        ? [rule.from, rule.to, rule.from_units, rule.to_units]
        : [],
    ),
  );
  return service.fields.filter(
    (field) =>
      !ranged.has(field.key) &&
      (drawn.has(field.type) || isWinRateField(field)) &&
      matches(field.visible_when, answers, service.fields),
  );
}

// The establishing shot is tried once per page view (MOTION-SPEC §2 A):
// played, late, hidden or off screen, it never comes back on a later choice.
let landed = false;

// Wide enough for the flight; never where matchMedia is
// missing (test DOMs), as in ui/reduced-motion.ts.
const wideMedia = () =>
  typeof window.matchMedia === "function"
    ? window.matchMedia("(min-width: 1024px)")
    : undefined;
/** Live "at least 1024 px"; false on the server and before hydration. */
function useWide() {
  return useSyncExternalStore(
    (listener) => {
      const media = wideMedia();
      media?.addEventListener("change", listener);
      return () => {
        media?.removeEventListener("change", listener);
      };
    },
    () => wideMedia()?.matches ?? false,
    () => false,
  );
}

/** The aperture beside the board, while it shows approved art. */
function apertureOf(board: HTMLElement | null) {
  return board
    ?.closest(".home-tool")
    ?.querySelector<HTMLElement>(":scope > .home-aperture[data-art]");
}

/**
 * "The flight path" (card #465, MOTION-SPEC): the aperture's panorama flies
 * to the chosen card's stop, and a mouse resting on another card turns it
 * part way. It writes --wow-pan (0 to 1) and data-flight on the aperture
 * through the CSSOM (no server style attribute); the CSS transition, set
 * only under data-flight, does the easing. Still under reduced motion
 * (device or account), "Animated scenes: Off", below 1024 and without
 * approved art; the greyed tool never calls it.
 */
function useFlight(
  board: RefObject<HTMLDivElement | null>,
  index: number,
  count: number,
) {
  const reduced = useMotionReduced();
  const off = useSyncExternalStore(
    onSceneState,
    () => readPreference() === "off",
    () => true,
  );
  const wide = useWide();
  const moving = wide && !reduced && !off;
  // The shot's 1.5 s window counts from mount, not from when motion turns on.
  const born = useRef(0);
  useEffect(() => {
    const root = board.current;
    const aperture = apertureOf(root);
    if (!root || !aperture || !moving) return;
    const at = (i: number) => (count > 1 ? i / (count - 1) : 0);
    const aim = (value: number) => {
      aperture.style.setProperty("--wow-pan", value.toFixed(3));
    };
    aperture.setAttribute("data-flight", "");
    aim(at(index));
    let timer = 0;
    const cards = [
      ...root.querySelectorAll<HTMLElement>(".wow-cards .choice-card"),
    ];
    const enter = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const i = cards.indexOf(event.currentTarget as HTMLElement);
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        aim(at(index) + 0.4 * (at(i) - at(index)));
      }, 80);
    };
    const leave = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        aim(at(index));
      }, 120);
    };
    for (const card of cards) {
      card.addEventListener("pointerenter", enter);
      card.addEventListener("pointerleave", leave);
    }
    return () => {
      clearTimeout(timer);
      for (const card of cards) {
        card.removeEventListener("pointerenter", enter);
        card.removeEventListener("pointerleave", leave);
      }
      // Both go together: with no transition left, turning motion off (or
      // leaving the game) puts the picture back at rest at once, and the
      // page may reuse this aperture for another game.
      aperture.removeAttribute("data-flight");
      aperture.style.removeProperty("--wow-pan");
    };
  }, [board, index, count, moving]);
  // The establishing shot, on its own: a choice never cancels it, and it is
  // tried once, within 1.5 s of mounting, at least half in view.
  useEffect(() => {
    const aperture = apertureOf(board.current);
    born.current ||= performance.now();
    const img = aperture?.querySelector("img");
    if (!aperture || !img || !moving || landed) return;
    let shot: Animation | undefined;
    let gone = false;
    const started = born.current;
    img.decode().then(
      () => {
        if (gone || landed) return;
        landed = true;
        const box = aperture.getBoundingClientRect();
        const seen = Math.min(box.bottom, innerHeight) - Math.max(box.top, 0);
        if (
          document.hidden ||
          aperture.hasAttribute("data-failed") ||
          performance.now() - started > 1500 ||
          seen < box.height / 2
        )
          return;
        shot = aperture.querySelector("picture")?.animate(
          { scale: [1.06, 1] },
          {
            duration: 1800,
            easing:
              getComputedStyle(aperture)
                .getPropertyValue("--ease-out")
                .trim() || "ease-out",
          },
        );
      },
      () => {
        landed = true;
      },
    );
    return () => {
      gone = true;
      shot?.cancel();
    };
  }, [board, moving]);
}
