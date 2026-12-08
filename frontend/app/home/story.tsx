import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "../portal-router";
import { useI18n } from "../i18n/provider";
import { useResource } from "../orders/resource";
import { releaseSchema } from "../catalog/model";
import type { ServiceKind } from "../catalog/public-discovery";
import { serviceHref } from "../experience/navigation";
import { boostingPath } from "../catalog/boost-urls";
import {
  RankEmblem,
  rankSprite,
  rankSpriteOrder,
} from "../catalog/rank-emblem";
// The climb poster below uses the CSS rank stage's plates.
import "../catalog/rank-stage.css";
import { Stage } from "../scenes/stage";
import { currentSceneState, useSceneState } from "../scenes/gate";
import { platesFor, sceneAssets, tokenAtlas } from "../scenes/assets";
import { along, climbPath, emblemDiameter, stretch } from "./climb-path";
import type { RankFamily, ServiceView, StoryModel } from "../scenes/types";
import {
  catalogFamilies,
  climbSentence,
  defaultClimb,
  familyName,
  moveCurrent,
} from "./climb-families";
import {
  hasPoster,
  previewPosters,
  ScenePoster,
  type PosterName,
} from "../scenes/poster";
import "./story.css";

/**
 * The home story (threejs-experience-spec §6.2–§6.8): Paths, Climb and How
 * buying works share one sticky stage at ≥ 1024; below 1024 each chapter
 * shows its poster and only the Climb host can be live. Text, headings and
 * links never move with scroll; only the scene does.
 */

type Chapter = "boost" | "shop" | "accounts" | "news" | "climb" | "handoff";

const copy: Record<ServiceView, { title: string; body: string; link: string }> =
  {
    boost: {
      title: "Boosting",
      body: "Pick a fixed package, or build a custom climb from your current rank to the one you want. You see the estimate before anything is charged.",
      link: "Build a custom boost",
    },
    shop: {
      title: "Shop",
      body: "Diamonds, passes and other items for your account. Each item says how it is delivered.",
      link: "Open the shop",
    },
    accounts: {
      title: "Accounts",
      body: "Each account is listed with its own screenshots and video.",
      link: "Browse accounts",
    },
    news: {
      title: "News",
      body: "Patch notes and guides from the PLAYORA team.",
      link: "Read the news",
    },
  };

/** 16:9 chapter posters below 1024 (§6.3), by chapter. */
const chapterNames: Record<Chapter, PosterName> = {
  boost: "chapter-boost",
  shop: "chapter-shop",
  accounts: "chapter-accounts",
  news: "chapter-news",
  climb: "chapter-climb",
  handoff: "chapter-buying",
};

/** Keyframe posters at the ≥ 1024 story stage's aspect (§16.3). */
/** The hero's still: the story's first (arrival) picture. */
const arrivalPoster = "hero-mlbb";

const posterNames: Record<Chapter, PosterName> = {
  boost: "story-boost",
  shop: "story-shop",
  accounts: "story-accounts",
  news: "story-news",
  climb: "story-climb",
  handoff: "story-buying",
};

/**
 * True once the page has loaded and the browser is idle: below-the-fold
 * story bytes (chapter posters, the catalog read for the Climb and its rank
 * emblems) wait until then, so they never compete with the page's largest
 * image (§15.2: deferred bytes are not free).
 */
function useAfterLoad() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let timer = 0;
    // A short pause after load lets the largest image finish decoding
    // (requestIdleCallback is missing in some Safari versions).
    const settle = () => {
      timer = window.setTimeout(() => {
        setReady(true);
      }, 300);
    };
    if (document.readyState === "complete") settle();
    else window.addEventListener("load", settle, { once: true });
    return () => {
      window.removeEventListener("load", settle);
      window.clearTimeout(timer);
    };
  }, []);
  return ready;
}

/** Chapter posters' sources are assigned within a viewport of the screen. */
function useNearPosters(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const nodes = document.querySelectorAll<HTMLElement>(
      ".story-chapter-poster",
    );
    const reveal = (poster: Element) => {
      poster
        .querySelectorAll<HTMLElement>("[data-srcset], [data-src]")
        .forEach((node) => {
          if (node.dataset.srcset !== undefined)
            node.setAttribute("srcset", node.dataset.srcset);
          if (node.dataset.src !== undefined)
            node.setAttribute("src", node.dataset.src);
          delete node.dataset.srcset;
          delete node.dataset.src;
        });
    };
    if (!("IntersectionObserver" in window)) {
      nodes.forEach(reveal);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            reveal(entry.target);
            observer.unobserve(entry.target);
          }
      },
      { rootMargin: "100% 0px" },
    );
    nodes.forEach((node) => {
      observer.observe(node);
    });
    return () => {
      observer.disconnect();
    };
  }, [enabled]);
}

/**
 * The Climb as a poster (phones, and the Static tier): the stairway picture
 * with the current and target emblems and the trail drawn on the same
 * painted points the live scene uses. One SVG, so nothing needs an inline
 * style (CSP): each emblem is its rank-sprite cell, cropped by a viewBox.
 * The selects stay the source of truth; this follows them.
 */
function ClimbPoster({
  families,
  from,
  to,
}: {
  families: RankFamily[];
  from: RankFamily;
  to: RankFamily;
}) {
  // R-030: a failed backdrop is hidden inside its frame, never a broken-image
  // glyph; a picture that failed before hydration counts as failed on mount.
  const [failed, setFailed] = useState(false);
  const settled = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete && image.currentSrc && !image.naturalWidth)
      setFailed(true);
  }, []);
  // The two rank emblems are SVG <image>s, which show the broken-image icon
  // and report no failure; they are drawn only once the sprite has loaded.
  const [spriteReady, setSpriteReady] = useState(false);
  useEffect(() => {
    const probe = new Image();
    let active = true;
    probe.onload = () => {
      if (active && probe.naturalWidth > 0) setSpriteReady(true);
    };
    // A cached sprite still fires "load".
    probe.src = rankSprite;
    return () => {
      active = false;
    };
  }, []);
  const slot = (family: RankFamily) =>
    families.length > 1 ? families.indexOf(family) / (families.length - 1) : 0;
  const start = slot(from);
  const end = slot(to);
  const trail = stretch(climbPath, start, end)
    .map(
      ([u, v], index) =>
        `${index ? "L" : "M"}${(u * 100).toFixed(2)} ${(v * 100).toFixed(2)}`,
    )
    .join(" ");
  const emblem = (family: RankFamily, side: "current" | "target") => {
    const [u, v] = along(climbPath, slot(family));
    // The live scene's rule (tested): never wider than 85% of the gap to
    // the next rank stop, so the two emblems never overlap.
    const size =
      emblemDiameter(
        climbPath,
        slot(family),
        families.length > 1 ? 1 / (families.length - 1) : 0,
        1,
      ) * 100;
    const cell = rankSpriteOrder.indexOf(family);
    return (
      <svg
        key={side}
        className="story-climb-mark"
        data-side={side}
        x={u * 100 - size / 2}
        y={v * 100 - size / 2}
        width={size}
        height={size}
        viewBox={`${String(cell * 176)} 0 176 176`}
      >
        <image href={rankSprite} width={1760} height={176} />
      </svg>
    );
  };
  return (
    <div className="story-climb-picture" aria-hidden="true">
      <picture>
        {/* Phones keep the 640 w picture; wider screens also get 1280 w. */}
        <source
          media="(min-width: 768px)"
          type="image/avif"
          sizes="(min-width: 768px) 70vw, 100vw"
          srcSet={`${sceneAssets["backdrop-climb-640"].path} 640w, ${sceneAssets["backdrop-climb"].path} 1280w`}
        />
        <img
          src={sceneAssets["backdrop-climb-640"].path}
          alt=""
          width={640}
          height={640}
          loading="lazy"
          decoding="async"
          ref={settled}
          data-failed={failed || undefined}
          onError={() => {
            setFailed(true);
          }}
        />
      </picture>
      <svg viewBox="0 0 100 100" className="story-climb-overlay">
        {families.map((family) => {
          if (family === from || family === to) return null;
          const [u, v] = along(climbPath, slot(family));
          return (
            <circle
              key={family}
              className="story-climb-tick"
              cx={u * 100}
              cy={v * 100}
              r={0.9}
            />
          );
        })}
        <path className="story-climb-trail" d={trail} />
        {spriteReady && emblem(from, "current")}
        {spriteReady && emblem(to, "target")}
      </svg>
    </div>
  );
}

/**
 * A chapter poster below 1024: phones 480 w and 768 w only (§6.3); tablets
 * and narrow windows (768–1023 px) also 1200 w, so the picture is not
 * upscaled on high-density screens (owner, 14 November 2026).
 */
function ChapterPoster({ chapter }: { chapter: Chapter }) {
  // Scene posters ship with the 3D experience in every build (released
  // 15 November 2026); only the unit test runner has none.
  if (!previewPosters) return null;
  return (
    <div className="story-chapter-poster" aria-hidden="true">
      <ScenePoster
        // eslint-disable-next-line security/detect-object-injection -- Typed key or numeric index from scene code, never user input.
        name={chapterNames[chapter]}
        sizes="(min-width: 768px) 90vw, 100vw"
        max={1200}
        phoneMax={768}
        height={675}
        lazy
        // Sources are assigned after load, near the viewport (useNearPosters).
        deferred
      />
    </div>
  );
}

/** Active chapter = the last whose heading crossed 60% (8% hysteresis), §6.4. */
function useStoryProbe(chapters: Chapter[]) {
  const refs = useRef(new Map<Chapter, HTMLElement>());
  const active = useRef(0);
  const register = useCallback(
    (chapter: Chapter) => (element: HTMLElement | null) => {
      if (element) refs.current.set(chapter, element);
      else refs.current.delete(chapter);
    },
    [],
  );
  const probe = useCallback(() => {
    const height = window.innerHeight;
    // A chapter commits when its heading crosses 60% of the screen, so
    // the picture changes with the reading position, not after it. With
    // 60svh chapters (07 design review) the previous heading has just left
    // the top at that moment, so text and picture change together.
    const line = height * 0.6;
    const tops = chapters.map(
      (chapter) =>
        // The chapter's heading, not its block: chapters are one screen with
        // the heading near the middle, and the picture should change as the
        // heading is read (skill decisions: 40–60% of the viewport).
        (
          refs.current.get(chapter)?.querySelector("h2, h3") ??
          refs.current.get(chapter)
        )?.getBoundingClientRect().top ?? Infinity,
    );
    let next = 0;
    tops.forEach((top, index) => {
      if (top <= line) next = index;
    });
    // Hysteresis: stepping back needs the active top 8% below the line.
    if (
      next < active.current &&
      (tops.at(active.current) ?? Infinity) <= line + height * 0.08
    )
      next = active.current;
    active.current = next;
    const top = tops.at(next) ?? 0;
    const following = tops.at(next + 1);
    const element = refs.current.get(chapters.at(next) ?? "handoff");
    const span =
      following !== undefined && Number.isFinite(following)
        ? following - top
        : (element?.getBoundingClientRect().height ?? height);
    const progress = Math.min(1, Math.max(0, (line - top) / Math.max(1, span)));
    // The settle into the Handoff runs over 30% of a screen and is complete
    // while the payment text is still 10% of a screen below the fold, so
    // nothing moves once it can be seen. The short window keeps the Climb's
    // picture while its controls are still on screen.
    const payment = document
      .querySelector(".home-story .home-payment")
      ?.getBoundingClientRect().top;
    const settle =
      payment === undefined
        ? undefined
        : Math.min(1, Math.max(0, (height * 1.4 - payment) / (height * 0.3)));
    // The flight into a chapter follows its heading from 85% up to 45% of
    // the screen: about 40% of a screen of scrolling per flight, so the
    // camera moves with the scroll instead of lurching on one wheel notch
    // (owner, 14 November 2026). The heading is read, and the picture is
    // at rest, from 45% upward.
    let leg = 0;
    tops.forEach((value, index) => {
      if (value < height * 0.85) leg = index;
    });
    const travel = Math.min(
      1,
      Math.max(
        0,
        (height * 0.85 - (tops.at(leg) ?? Infinity)) / (height * 0.4),
      ),
    );
    return { chapter: next, progress, settle, leg, travel };
  }, [chapters]);
  return { register, probe };
}

/** Static tier ≥ 1024: swap keyframe posters without Three.js (§6.3). */
function useStaticPosters(
  enabled: boolean,
  stage: React.RefObject<HTMLElement | null>,
  probe: () => { chapter: number },
) {
  useEffect(() => {
    const element = stage.current;
    // The hydration render reports Static before the client tier is known;
    // only a real Static tier may load the other keyframe posters.
    if (!enabled || !element || currentSceneState().tier === "full") return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const { chapter } = probe();
      element
        .querySelectorAll<HTMLElement>("[data-keyframe]")
        .forEach((poster, index) => {
          // Sources are assigned when a chapter comes within one viewport.
          if (Math.abs(index - chapter) <= 1) {
            poster
              .querySelectorAll<HTMLElement>("[data-srcset], [data-src]")
              .forEach((node) => {
                if (node.dataset.srcset !== undefined)
                  node.setAttribute("srcset", node.dataset.srcset);
                if (node.dataset.src !== undefined)
                  node.setAttribute("src", node.dataset.src);
                delete node.dataset.srcset;
                delete node.dataset.src;
              });
          }
          poster.toggleAttribute("data-active", index === chapter);
        });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
    };
  }, [enabled, stage, probe]);
}

/** Reads the published boosting catalog after hydration (§6.6 controls). */
function ClimbFamilies({
  slug,
  report,
}: {
  slug: string;
  report: (families: RankFamily[]) => void;
}) {
  const release = useResource(
    `/catalog/games/${encodeURIComponent(slug)}`,
    releaseSchema,
  );
  const families = useMemo(
    () => (release.data ? catalogFamilies(release.data) : []),
    [release.data],
  );
  const key = families.join(",");
  useEffect(() => {
    report(key ? (key.split(",") as RankFamily[]) : []);
  }, [key, report]);
  return null;
}

/** True from 1024 px (the sticky story stage's breakpoint), after mount. */
function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(min-width: 1024px)");
    const update = () => {
      setWide(media.matches);
    };
    update();
    // Test doubles may lack listeners: the first reading still applies.
    if (typeof media.addEventListener !== "function") return;
    media.addEventListener("change", update);
    return () => {
      media.removeEventListener("change", update);
    };
  }, []);
  return wide;
}

/** The chapter being read, for the progress indicator (rAF-throttled). */
function useReadingChapter(probe: () => { chapter: number }) {
  const [chapter, setChapter] = useState(0);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setChapter(probe().chapter);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
    };
  }, [probe]);
  return chapter;
}

const chapterLabels: Record<Chapter, string> = {
  boost: "Boosting",
  shop: "Shop",
  accounts: "Accounts",
  news: "News",
  climb: "Climb",
  handoff: "Buying",
};
// eslint-disable-next-line security/detect-object-injection -- Closed chapter union.
const chapterLabel = (chapter: Chapter) => chapterLabels[chapter];
const chapterAnchor = (chapter: Chapter) =>
  chapter === "climb"
    ? "home-climb"
    : chapter === "handoff"
      ? "home-buying"
      : `story-${chapter}`;

export function HomeStory({
  slug,
  game,
  services,
  artGame,
  focus,
}: {
  slug: string;
  game: string;
  services: ServiceKind[];
  /** Built-in art id of the lead game (plates), or null. */
  artGame: string | null;
  focus: [number, number] | undefined;
}) {
  const { t } = useI18n("home");
  const { tier } = useSceneState();
  const boosting = services.includes("boost") && slug === "mobile-legends";
  const chapters = useMemo<Chapter[]>(
    () => [...services, ...(boosting ? (["climb"] as const) : []), "handoff"],
    [services, boosting],
  );
  const { register, probe } = useStoryProbe(chapters);
  const readingChapter = useReadingChapter(probe);
  const afterLoad = useAfterLoad();
  useNearPosters(afterLoad);
  const [families, setFamilies] = useState<RankFamily[]>([]);
  const initial = defaultClimb(families);
  const [choice, setChoice] = useState<{
    from: RankFamily;
    to: RankFamily;
  } | null>(null);
  const [note, setNote] = useState("");
  const climb =
    choice && families.includes(choice.from) && families.includes(choice.to)
      ? choice
      : initial;
  const setTarget = useCallback(
    (value: string) => {
      const target = families.find((family) => family === value);
      if (!climb || !target) return;
      if (families.indexOf(target) <= families.indexOf(climb.from)) return;
      setChoice({ from: climb.from, to: target });
      setNote("");
    },
    [climb, families],
  );
  const storyStage = useRef<HTMLDivElement>(null);
  // With the live story (Full tier, ≥ 1024) the text column's Climb poster
  // is hidden; rendering it anyway would fetch the rank sprite for nothing.
  const wide = useWide();
  const climbPosterShown = !wide || tier !== "full";
  // The live story runs on the Full tier only: next to the hero, its
  // pictures do not fit the Light tier's GPU budget (§15.1), so Light shows
  // the keyframe posters like Static.
  useStaticPosters(tier !== "full", storyStage, probe);

  const views = services as ServiceView[];
  const storyModel: StoryModel | null =
    tier === "full"
      ? {
          type: "story",
          plates: { ...platesFor(artGame, tier, views), focus },
          chapters,
          climb: {
            families,
            current: climb?.from ?? null,
            target: climb?.to ?? null,
          },
          atlas: tokenAtlas(),
        }
      : null;

  const keyframes = chapters;
  return (
    <div className="wrap home-story" data-tier={tier}>
      {boosting && afterLoad && (
        <ClimbFamilies slug={slug} report={setFamilies} />
      )}
      <div className="home-story-text">
        {/* Skill decisions: skip the story; see where you are in it. */}
        <a className="standalone-link story-skip" href="#story-end">
          {t("story.skip", { defaultValue: "Skip the story" })}
        </a>
        <nav
          className="story-progress"
          aria-label={t("story.chapters", { defaultValue: "Story chapters" })}
        >
          <ol>
            {chapters.map((chapter, index) => (
              <li key={chapter}>
                <a
                  href={`#${chapterAnchor(chapter)}`}
                  aria-current={index === readingChapter ? "step" : undefined}
                >
                  <span aria-hidden="true">{index + 1}</span>{" "}
                  <span className="story-progress-label">
                    {chapterLabel(chapter)}
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <section
          className="home-section story-paths"
          aria-labelledby="home-paths"
        >
          <h2 id="home-paths">
            {t("story.whatPlayoraDoes", {
              defaultValue: "What PLAYORA does for {{game}} players",
              game,
            })}
          </h2>
          {services.map((service) => {
            // eslint-disable-next-line security/detect-object-injection -- Typed key or numeric index from scene code, never user input.
            const text = copy[service];
            return (
              <section
                key={service}
                ref={register(service)}
                className="story-chapter"
                aria-labelledby={`story-${service}`}
              >
                <ChapterPoster chapter={service} />
                <h3 id={`story-${service}`}>{text.title}</h3>
                <p>{text.body}</p>
                <Link
                  className="standalone-link"
                  to={
                    service === "boost"
                      ? `${boostingPath(slug)}/custom`
                      : serviceHref(slug, service)
                  }
                >
                  {text.link}
                </Link>
              </section>
            );
          })}
        </section>
        {boosting && (
          <section
            ref={register("climb")}
            className="home-section story-chapter story-climb"
            aria-labelledby="home-climb"
          >
            <h2 id="home-climb">
              {t("story.climbTitle", {
                defaultValue: "See a climb before you build it",
              })}
            </h2>
            <p>
              {t("story.climbBody", {
                defaultValue:
                  "Pick where you are and where you want to be. The custom boost form gives the actual price.",
              })}
            </p>
            {/* No live WebGL here (skill decisions, 13 November 2026): the
                phone Climb is a poster; at ≥ 1024 the story stage shows it
                and this block appears only on the Static tier. */}
            <div className="story-climb-stage">
              {/* At ≥ 1024 the sticky stage already shows the stairway, so
                  the text column keeps only the compact emblem pair that
                  follows the selects (07-design-review R1). The stairway
                  picture is the phone poster. */}
              {!climbPosterShown ? null : climb && previewPosters && !wide ? (
                <ClimbPoster
                  families={families}
                  from={climb.from}
                  to={climb.to}
                />
              ) : climb ? (
                <div
                  className="rank-stage story-climb-poster"
                  aria-hidden="true"
                >
                  <span className="rank-stage-plate" data-side="current">
                    <RankEmblem
                      slug={slug}
                      source={climb.from}
                      name={familyName(climb.from)}
                      fit={[familyName(climb.to)]}
                    />
                    <span className="rank-stage-name">
                      {familyName(climb.from)}
                    </span>
                  </span>
                  <span className="rank-stage-plate" data-side="target">
                    <RankEmblem
                      slug={slug}
                      source={climb.to}
                      name={familyName(climb.to)}
                      fit={[familyName(climb.from)]}
                    />
                    <span className="rank-stage-name">
                      {familyName(climb.to)}
                    </span>
                  </span>
                </div>
              ) : (
                <ChapterPoster chapter="climb" />
              )}
            </div>
            {climb && families.length > 1 && (
              <div className="story-climb-controls">
                <label className="catalog-label">
                  {t("catalog:rankGoalFields.currentRank", {
                    defaultValue: "Current rank",
                  })}
                  <select
                    value={climb.from}
                    onChange={(event) => {
                      const next = families.find(
                        (family) => family === event.target.value,
                      );
                      if (!next) return;
                      const moved = moveCurrent(families, next, climb.to);
                      if (!moved) return;
                      setChoice({ from: moved.from, to: moved.to });
                      setNote(moved.note);
                    }}
                  >
                    {families.slice(0, -1).map((family) => (
                      <option key={family} value={family}>
                        {familyName(family)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="catalog-label">
                  {t("catalog:rankGoalFields.targetRank", {
                    defaultValue: "Target rank",
                  })}
                  <select
                    value={climb.to}
                    onChange={(event) => {
                      setTarget(event.target.value);
                    }}
                  >
                    {families.map((family) => {
                      const below =
                        families.indexOf(family) <=
                        families.indexOf(climb.from);
                      return (
                        <option key={family} value={family} disabled={below}>
                          {familyName(family)}
                          {below
                            ? t("story.belowCurrent", {
                                defaultValue: " (below current)",
                              })
                            : ""}
                        </option>
                      );
                    })}
                  </select>
                </label>
                <output aria-live="polite">
                  {note ? `${note} ` : ""}
                  {climbSentence(families, climb.from, climb.to)}
                </output>
              </div>
            )}
            <Link
              className="btn"
              data-variant="primary"
              to={`${boostingPath(slug)}/custom`}
              state={
                climb
                  ? { climbPreview: { from: climb.from, to: climb.to } }
                  : undefined
              }
            >
              {t("heroLadder.buildThisClimb", {
                defaultValue: "Build this climb",
              })}
            </Link>
          </section>
        )}
        <section
          ref={register("handoff")}
          className="home-section story-chapter story-handoff"
          aria-labelledby="home-buying"
        >
          <ChapterPoster chapter="handoff" />
          <h2 id="home-buying">
            {t("page.howBuyingWorks", { defaultValue: "How buying works" })}
          </h2>
          <ol className="home-steps">
            {[
              [
                "choose",
                t("page.choose", { defaultValue: "Choose" }),
                t("page.pickAPackageAnItemAnAccount", {
                  defaultValue:
                    "Pick a package, an item, an account or a custom climb.",
                }),
              ],
              [
                "details",
                t("page.details", { defaultValue: "Details" }),
                t("story.detailsBody", {
                  defaultValue:
                    "Add your game ID and the choices that shape the order.",
                }),
              ],
              [
                "review",
                t("page.review", { defaultValue: "Review" }),
                t("page.seeTheExactPriceAndTermsBefore", {
                  defaultValue:
                    "See the exact price and terms before anything is charged.",
                }),
              ],
              [
                "pay",
                t("page.pay", { defaultValue: "Pay" }),
                t("page.payFromYourPLAYORAWalletAndFollow", {
                  defaultValue:
                    "Pay from your PLAYORA wallet and follow the order live.",
                }),
              ],
            ].map(([key, title, body], index) => (
              <li key={key}>
                <span className="home-step-number" aria-hidden="true">
                  {index + 1}
                </span>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ol>
          <div className="home-payment" data-register="ledger">
            <p>
              {t("page.payFromYourPLAYORAWalletTopUp", {
                defaultValue:
                  "Pay from your PLAYORA wallet. Top up with crypto on NOWPayments’ secure page. Withdrawals are paid in USDT on BNB Smart Chain.",
              })}
            </p>
            <p className="home-payment-links">
              <Link className="standalone-link" to="/terms">
                {t("page.paymentTerms", { defaultValue: "Payment terms" })}
              </Link>
              <Link className="standalone-link" to="/how-it-works">
                {t("page.howPLAYORAWorks", {
                  defaultValue: "How PLAYORA works",
                })}
              </Link>
            </p>
          </div>
        </section>
      </div>
      {previewPosters && (
        <div className="home-story-stage">
          <Stage
            kind="story"
            className="story-stage"
            minWidth={1024}
            model={storyModel}
            probe={probe}
            select={setTarget}
            poster={
              <div ref={storyStage} className="story-keyframes">
                {/* Full: until the live story is drawn (and whenever it is
                    re-attached) the stage shows the hero's own still, the
                    story's first picture, already downloaded for the hero
                    (same sizes, so the same file): never an empty box. */}
                {tier === "full" && hasPoster(arrivalPoster) && (
                  <div className="story-arrival" aria-hidden="true">
                    <ScenePoster
                      name={arrivalPoster}
                      sizes="(min-width: 1024px) 46vw, 100vw"
                    />
                  </div>
                )}
                {keyframes.map((chapter, index) => (
                  <div
                    key={chapter}
                    className="story-keyframe"
                    data-keyframe={chapter}
                    data-active={index === 0 || undefined}
                  >
                    {/* Every keyframe poster gets its sources on the client (§6.3). */}
                    <ScenePoster
                      // eslint-disable-next-line security/detect-object-injection -- Typed key or numeric index from scene code, never user input.
                      name={posterNames[chapter]}
                      sizes="(min-width: 1440px) 680px, 50vw"
                      max={1200}
                      // Sources come from the client: Static and Light reveal
                      // the posters near the reading position; on Full the
                      // live scene covers them, so the first loads only as a
                      // fallback. The server cannot know the tier, so even
                      // the first is deferred in the HTML.
                      deferred
                      // The stage is hidden below 1024 and sits below the
                      // hero above it: lazy keeps phones from fetching it.
                      lazy
                    />
                  </div>
                ))}
              </div>
            }
          />
        </div>
      )}
    </div>
  );
}
