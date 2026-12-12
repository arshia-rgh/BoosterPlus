import { useEffect, useId, useRef, useState } from "react";
import { Link } from "../../portal-router";
import { useI18n } from "../../i18n/provider";
import {
  RankEmblem,
  rankArtwork,
  rankFamilyGroups,
} from "../../catalog/rank-emblem";
import { ladderCheck, starRange } from "../../catalog/rank-ladder";
import { boostingPath, customBoostPath } from "../../catalog/boost-urls";
import {
  optionsFor,
  type Configuration,
  type Option,
  type Rule,
  type Service,
} from "../../catalog/model";
import { ToolField } from "../field-renderer";
import type { ClimbChoice } from "../hero-climb";
import { BoostLink, type GreyedProps, type ToolProps } from "../slot";
import { useMotionReduced } from "../../ui/reduced-motion";
import "./tool-valorant.css";

type References = Pick<Configuration, "references">;

/**
 * VALORANT's homepage tool (card #463, FINAL-r2 §2.2 "Rank and RR"): a
 * scoreboard readout beside the h1 (Now badge, RR bar, Goal badge), then
 * one row of controls: the boost service as radio cards when staff publish
 * more than one, the current rank (a select of tier optgroups), the goal
 * rank, the current RR (a range with a synced number field) and any other
 * estimate field through the shared renderer. "Build this boost" (§8.4)
 * hands the choices to the configurator. No estimate (D5).
 */
export default function ValorantTool({ game, climb, view }: ToolProps) {
  const { t } = useI18n("home");
  const { t: catalogT } = useI18n("catalog");
  const id = useId();
  // The price-free view lists every boost service; the priced climb (sent
  // while boosting is active) carries only its first progression.
  const services = view?.services ?? (climb ? [climb.service] : []);
  const config: References = view?.config ??
    climb?.config ?? {
      references: [],
    };
  const [key, setKey] = useState(() => services.find(progression)?.key);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  // Each press of the primary on an incomplete climb: say why, then move
  // focus to the reason once it is on screen.
  const [asked, setAsked] = useState(0);
  const messageId = `${id}-message`;
  useEffect(() => {
    if (asked) document.getElementById(messageId)?.focus();
  }, [asked, messageId]);
  const service = services.find((item) => item.key === key);
  // No rank climb published: the primary is the boosting page (§6).
  if (!service) return <BoostLink slug={game.slug} />;
  // A service without a climb (placements, say) shows its own fields only.
  const rule = progression(service);
  const ranks = rule ? rankOptions(service, rule, config) : [];
  const from =
    rule && ranks.find((option) => option.key === answers[rule.from]);
  const to = rule && ranks.find((option) => option.key === answers[rule.to]);
  const range = starRange(from);
  const unitsKey = rule && rrField(service, rule);
  const units = unitsKey && answers[rule.from_units];
  const rr = typeof units === "string" ? units : "";
  const check = rule
    ? ladderCheck(
        ranks,
        { key: from?.key, stars: undefined },
        { key: to?.key, stars: undefined },
        false,
        "RR",
        catalogT,
      )
    : { state: "valid", message: "" };
  const blocked = check.state !== "valid";
  const set = (field: string, value: string | string[] | undefined) => {
    setAnswers((previous) => ({
      ...Object.fromEntries(
        Object.entries(previous).filter(([item]) => item !== field),
      ),
      ...(value?.length ? { [field]: value } : {}),
    }));
  };
  const choice: ClimbChoice = {
    service: service.key,
    answers,
    example: false,
  };
  return (
    <div className="home-val">
      <Readout
        slug={game.slug}
        now={from?.label ?? ""}
        goal={to?.label ?? ""}
        valid={!!(from && to) && !blocked}
        // Progress through the whole climb: RR moves the fill across the
        // current division only, one share of the divisions to the goal. No
        // goal yet, or a climb that cannot be built: no fill.
        fill={
          range && rr && to && check.state !== "invalid"
            ? (Number(rr) - range.low) /
              (range.high - range.low || 1) /
              Math.max(1, ranks.indexOf(to) - (from ? ranks.indexOf(from) : 0))
            : 0
        }
      />
      <div className="home-val-controls">
        {services.length > 1 && (
          <Modes
            services={services}
            chosen={service.key}
            choose={(next) => {
              setKey(next);
              setAnswers({});
              setAsked(0);
            }}
          />
        )}
        {rule && (
          <>
            <RankSelect
              label={catalogT("rankGoalFields.currentRank", {
                defaultValue: "Current rank",
              })}
              options={ranks}
              value={from?.key ?? ""}
              change={(value) => {
                set(rule.from, value);
                if (!unitsKey) return;
                // RR stays inside the new rank's own range.
                const next = starRange(
                  ranks.find((item) => item.key === value),
                );
                set(
                  unitsKey,
                  next && rr
                    ? String(
                        Math.min(next.high, Math.max(next.low, Number(rr))),
                      )
                    : undefined,
                );
              }}
            />
            <RankSelect
              label={catalogT("rankGoalFields.goalRank", {
                defaultValue: "Goal rank",
              })}
              options={ranks}
              value={to?.key ?? ""}
              change={(value) => {
                set(rule.to, value);
              }}
            />
            {unitsKey && (
              <RR
                label={t("tool.currentRR", { defaultValue: "Current RR" })}
                range={range}
                value={rr}
                change={(value) => {
                  set(unitsKey, value);
                }}
              />
            )}
          </>
        )}
        {others(service).map((field) => (
          <ToolField
            key={field.key}
            field={field}
            config={config}
            value={answers[field.key]}
            change={(value) => {
              set(
                field.key,
                typeof value === "string" || Array.isArray(value)
                  ? value
                  : undefined,
              );
            }}
          />
        ))}
      </div>
      <div className="home-hero-actions">
        <Link
          className="btn"
          data-variant="primary"
          data-size="lg"
          // The priced climb alone does not say how many services the game
          // has, so it links by key: a single-service game's 301 to /custom
          // then drops the hand-off. shortcut: until #461 sends `view` here.
          to={
            view
              ? customBoostPath(game.slug, service.key, services)
              : `${boostingPath(game.slug)}/${encodeURIComponent(service.key)}`
          }
          state={{ climbChoice: choice }}
          aria-describedby={messageId}
          // Looks unavailable only once the climb is wrong; before a choice
          // it reads as the action, and a press names what is missing.
          aria-disabled={check.state === "invalid" || undefined}
          onClick={(event) => {
            if (!blocked) return;
            // D1, as on MLBB: the reason is named in the message line.
            event.preventDefault();
            setAsked((count) => count + 1);
          }}
        >
          {t("tool.buildThisBoost", { defaultValue: "Build this boost" })}
        </Link>
        {/* After the button, so a reason never pushes it from under the
            pointer: beside it where there is room, under it on a phone. */}
        <p
          className="home-val-message"
          id={messageId}
          tabIndex={-1}
          aria-live="polite"
        >
          {asked || check.state === "invalid" ? check.message : ""}
        </p>
      </div>
    </div>
  );
}

/**
 * The greyed tool (FINAL-r2 §2.1, §2.2): the readout as its own greyed,
 * decorative region before the fieldset, showing the ladder's two ends
 * (#548), then the controls with nothing chosen: published names, or one
 * "—" per list. An empty RR track with no thumb and an empty number field.
 * With another service open, its live link takes the actions' place after
 * the fieldset.
 */
export function Greyed({ game, view, describedBy, primary }: GreyedProps) {
  const { t } = useI18n("home");
  const { t: catalogT } = useI18n("catalog");
  const services = view?.services ?? [];
  const config: References = view?.config ?? { references: [] };
  // As the live tool: with no rank climb published, the frame with "—".
  const service = services.find(progression);
  const rule = service && progression(service);
  const ranks = service && rule ? rankOptions(service, rule, config) : [];
  return (
    <div className="home-val" data-greyed-tool>
      {/* The ladder's two ends, so its emblems show greyed (#548). */}
      <Readout
        slug={game.slug}
        now={ranks[0]?.label ?? ""}
        goal={ranks.at(-1)?.label ?? ""}
        fill={0}
        greyed
      />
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
        <div className="tool-greyed home-val-controls" data-greyed>
          {services.length > 1 && service && (
            <Modes services={services} chosen="" choose={() => undefined} />
          )}
          <RankSelect
            label={catalogT("rankGoalFields.currentRank", {
              defaultValue: "Current rank",
            })}
            options={ranks}
            value=""
            change={() => undefined}
            blank
          />
          <RankSelect
            label={catalogT("rankGoalFields.goalRank", {
              defaultValue: "Goal rank",
            })}
            options={ranks}
            value=""
            change={() => undefined}
            blank
          />
          {(!service || !rule || rrField(service, rule)) && (
            <RR
              label={t("tool.currentRR", { defaultValue: "Current RR" })}
              range={undefined}
              value=""
              change={() => undefined}
            />
          )}
          {service &&
            others(service).map((field) => (
              <ToolField key={field.key} field={field} config={config} />
            ))}
        </div>
        {!primary && (
          <div className="tool-greyed home-hero-actions" data-greyed>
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
    </div>
  );
}

/** A service's rank-to-rank progression, both ranks asked at estimate. */
function progression(service: Service): Rule | undefined {
  const rule = service.rules.find((item) => item.kind === "progression");
  const asked = (key: string | undefined) => {
    const rank = service.fields.find((field) => field.key === key);
    return rank?.type === "rank" && rank.stage === "estimate";
  };
  return rule && asked(rule.from) && asked(rule.to) ? rule : undefined;
}

/** The climb's RR field, only when the visitor is asked it at estimate. */
function rrField(service: Service, rule: Rule) {
  const field = service.fields.find((item) => item.key === rule.from_units);
  return field?.stage === "estimate" ? field.key : undefined;
}

function rankOptions(service: Service, rule: Rule, config: References) {
  const rank = service.fields.find((field) => field.key === rule.from);
  return rank ? optionsFor(rank, config) : [];
}

/** The service's other estimate fields, in catalog order: never a field of
 * its progression, even one the tool does not ask. */
function others(service: Service) {
  const rule = service.rules.find((item) => item.kind === "progression");
  const own = new Set(
    rule ? [rule.from, rule.to, rule.from_units, rule.to_units] : [],
  );
  return service.fields.filter(
    (field) => field.stage === "estimate" && !own.has(field.key),
  );
}

/**
 * The scoreboard (decorative; the controls speak the state): Now and Goal
 * badges and the RR bar between them. "Hold the angle" (#463 item 9.3,
 * MOTION-SPEC): the fill runs the page's way, a chosen badge steps in, a
 * mouse over the band pans its picture flat, and a valid climb steps it
 * closer. Nothing moves without input, reduced or greyed.
 */
function Readout({
  slug,
  now,
  goal,
  fill,
  valid = false,
  greyed = false,
}: {
  slug: string;
  now: string;
  goal: string;
  fill: number;
  valid?: boolean;
  greyed?: boolean;
}) {
  const { t } = useI18n("catalog");
  const scale = Math.min(1, Math.max(0, fill));
  // Nothing chosen: the badge names its end in muted type, not an empty ring.
  const nowName = now || t("rankLadder.now", { defaultValue: "Now" });
  const goalName = goal || t("rankLadder.goal", { defaultValue: "Goal" });
  // CSSOM after hydration: no inline style in the server HTML (CSP).
  const fillRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    fillRef.current?.style.setProperty("transform", `scaleX(${String(scale)})`);
  }, [scale]);
  const reduced = useMotionReduced();
  useEffect(() => {
    const band = fillRef.current
      ?.closest(".home-tool")
      ?.querySelector<HTMLElement>(".home-aperture");
    if (!band || greyed || reduced) return;
    let frame = 0;
    let x = 0;
    const write = () => {
      frame = 0;
      const box = band.getBoundingClientRect();
      const v = ((x - box.left) / box.width) * 2 - 1;
      band.style.setProperty(
        "--val-x",
        Math.min(1, Math.max(-1, v)).toFixed(3),
      );
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return; // a touch is a scroll
      x = event.clientX;
      frame ||= requestAnimationFrame(write);
    };
    const rest = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      band.style.removeProperty("--val-x");
    };
    band.addEventListener("pointermove", move, { passive: true });
    band.addEventListener("pointerleave", rest);
    // The node may serve the next game's aperture: leave it clean.
    return () => {
      band.removeEventListener("pointermove", move);
      band.removeEventListener("pointerleave", rest);
      rest();
    };
  }, [greyed, reduced]);
  // Close in follows the climb alone, so a rank change keeps the pan.
  useEffect(() => {
    const band = fillRef.current
      ?.closest(".home-tool")
      ?.querySelector<HTMLElement>(".home-aperture");
    if (!band || greyed || reduced) return;
    band.toggleAttribute("data-climb", valid);
    return () => {
      band.removeAttribute("data-climb");
    };
  }, [greyed, reduced, valid]);
  return (
    <div
      className={greyed ? "tool-greyed home-val-readout" : "home-val-readout"}
      data-greyed={greyed || undefined}
      aria-hidden="true"
    >
      <span
        className="home-val-badge"
        data-end="now"
        data-step={now && !greyed ? "" : undefined}
      >
        <RankEmblem
          key={now}
          slug={slug}
          source={rankArtwork(slug, now)}
          name={nowName}
          fit={[goalName]}
        />
        {/* The stop names the tier; the caption keeps the division, so a
            climb inside one tier reads "Gold 2 → Gold 3". */}
        <span className="home-val-caption" lang="en" dir="auto">
          {now || "\u00a0"}
        </span>
      </span>
      <span className="home-val-bar">
        <span className="home-val-fill" ref={fillRef} />
      </span>
      <span
        className="home-val-badge"
        data-end="goal"
        data-step={goal && !greyed ? "" : undefined}
      >
        <RankEmblem
          key={goal}
          slug={slug}
          source={rankArtwork(slug, goal)}
          name={goalName}
          fit={[nowName]}
        />
        <span className="home-val-caption" lang="en" dir="auto">
          {goal || "\u00a0"}
        </span>
      </span>
    </div>
  );
}

/** Radio cards, one per published boost service (catalog names). */
function Modes({
  services,
  chosen,
  choose,
}: {
  services: readonly Service[];
  chosen: string;
  choose: (key: string) => void;
}) {
  const { t } = useI18n("home");
  const name = useId();
  return (
    <fieldset className="home-val-modes">
      <legend>{t("tool.boostType", { defaultValue: "Boost type" })}</legend>
      <div className="choice-cards">
        {services.map((service) => (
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
              onChange={() => {
                choose(service.key);
              }}
            />
            {/* The card follows the page's direction; only the name is
                isolated, so wrapped English names align with the page. */}
            <span>
              <bdi lang="en">{service.name}</bdi>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A rank list: one optgroup per tier of numbered divisions (card 02's
 * `rankFamilyGroups`), a tier without divisions as a plain option. */
function RankSelect({
  label,
  options,
  value,
  change,
  blank = false,
}: {
  label: string;
  options: readonly Option[];
  value: string;
  change: (value: string | undefined) => void;
  /** Greyed: the empty choice reads "—", never an instruction. */
  blank?: boolean;
}) {
  const { t } = useI18n("catalog");
  const id = useId();
  const option = (item: Option) => (
    <option key={item.key} value={item.key} lang="en" dir="auto">
      {item.label}
    </option>
  );
  return (
    <div className="catalog-input home-val-rank">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        onChange={(event) => {
          change(event.target.value || undefined);
        }}
      >
        {options.length ? (
          <>
            <option value="">
              {blank
                ? "—"
                : t("dynamicForm.choose", { defaultValue: "Choose…" })}
            </option>
            {rankFamilyGroups(options).map((group) =>
              group.entries.length > 1 || group.entries[0]?.division ? (
                <optgroup key={group.name} label={group.name} lang="en">
                  {group.entries.map((entry) => option(entry.option))}
                </optgroup>
              ) : (
                group.entries.map((entry) => option(entry.option))
              ),
            )}
          </>
        ) : (
          <option value="">—</option>
        )}
      </select>
    </div>
  );
}

const steps = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
  "PageUp",
  "PageDown",
]);
// A modified press opens a menu or a shortcut (Ctrl+click on a Mac), not a step.
const plain = (event: {
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}) => !(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey);

/**
 * Current RR: a native range (keyboard steps; never drag-only, WCAG 2.5.7)
 * and a number field beside it, one value. Without a chosen rank that has
 * an RR range, both are disabled and empty: a track with no thumb.
 */
function RR({
  label,
  range,
  value,
  change,
}: {
  label: string;
  range: { low: number; high: number } | undefined;
  value: string;
  change: (value: string | undefined) => void;
}) {
  const { t } = useI18n("home");
  const id = useId();
  const off = !range;
  return (
    <div className="catalog-input home-val-rr">
      <label htmlFor={id}>{label}</label>
      <div className="home-val-rr-pair">
        <input
          type="range"
          className="home-val-range"
          min={range?.low ?? 0}
          max={range?.high ?? 100}
          step={1}
          value={value || String(range?.low ?? 0)}
          disabled={off}
          // No RR set yet: an empty track, no thumb at the minimum.
          data-empty={!value || undefined}
          aria-label={label}
          onChange={(event) => {
            change(event.target.value);
          }}
          aria-valuetext={
            value ? undefined : t("tool.rrNotSet", { defaultValue: "Not set" })
          }
          // Empty sits at the minimum, so Home, a step down or a press at
          // the start changes nothing: take the value the slider shows.
          onPointerUp={(event) => {
            if (!value && !off && event.button === 0 && plain(event))
              change(event.currentTarget.value);
          }}
          onKeyUp={(event) => {
            if (!value && !off && steps.has(event.key) && plain(event))
              change(event.currentTarget.value);
          }}
        />
        <input
          type="number"
          className="home-val-number"
          id={id}
          inputMode="numeric"
          min={range?.low}
          max={range?.high}
          step={1}
          value={value}
          disabled={off}
          onChange={(event) => {
            const text = event.target.value;
            if (!text || !range) {
              change(undefined);
              return;
            }
            const number = Math.round(Number(text));
            if (Number.isFinite(number))
              change(String(Math.min(range.high, Math.max(range.low, number))));
          }}
        />
      </div>
    </div>
  );
}
