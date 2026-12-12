import { use, type ComponentType } from "react";
import { Link } from "../portal-router";
import { useI18n } from "../i18n/provider";
import { serviceHref } from "../experience/navigation";
import type { Game } from "../catalog/game-state";
import type { HeroClimb } from "./hero-climb";
import type { Stage } from "./stage";
import { ladderView, type ToolView } from "./tool-view";

/** What every homepage tool receives (card #456). */
export type ToolProps = {
  game: Game;
  stage: Stage;
  /** MLBB's priced climb (the existing path), only while boost is active. */
  climb: HeroClimb | null;
  /** The price-free tool view, when the climb is not sent. */
  view: ToolView | null;
};

/** The props of a tool's greyed form and of the shared greyed frame. */
export type GreyedProps = ToolProps & {
  /** The state line's id: the fieldset is described by it. */
  describedBy: string;
  /** Another active service's link, placed after the fieldset (§4). */
  primary: { label: string; to: string } | null;
};

export type ToolModule = {
  /** The live tool. It returns null when its data is missing. */
  default: ComponentType<ToolProps>;
  /** The tool's own greyed form; without it the shared frame is used. */
  Greyed?: ComponentType<GreyedProps>;
  /** The live tool draws the game's aperture itself (MLBB's plate). */
  ownsAperture?: boolean;
  /** The live tool reads MLBB's priced `climb`; every other tool reads the
   * tool view, which keeps the service's other estimate-stage fields. */
  readsClimb?: boolean;
  /** Its Greyed never falls back to the shared frame (the loader skips it). */
  ownsGreyed?: boolean;
};

type FrameModule = { default: ComponentType<GreyedProps> };

// Each game card adds only its own file; Vite names the chunk tool-<slug>-*.
const tools = import.meta.glob<ToolModule>("./tools/tool-*.tsx");
const loaders: Record<string, () => Promise<ToolModule | FrameModule>> = {
  ...tools,
  frame: () => import("./greyed-frame"),
};

const loaded = new Map<string, ToolModule | FrameModule | null>();
const pending = new Map<string, Promise<ToolModule | FrameModule | null>>();

const toolKey = (slug: string) => `./tools/tool-${slug}.tsx`;

export function hasTool(slug: string) {
  return toolKey(slug) in tools;
}

/**
 * Starts loading a tool (or "frame", the shared greyed frame) once. The home
 * loader awaits it on the server, so the selected tool renders in the first
 * HTML without suspending; a key press starts it in the browser. A chunk that
 * fails to load counts as no tool.
 */
export function preloadModule(key: string) {
  // eslint-disable-next-line security/detect-object-injection -- key is a glob path or "frame".
  const load = loaders[key];
  if (!load) return Promise.resolve(null);
  let promise = pending.get(key);
  if (!promise) {
    promise = load().then(
      (module) => {
        loaded.set(key, module);
        return module;
      },
      () => {
        // Remembered as missing: later renders show the fallback instead of
        // suspending on a fresh import each time.
        loaded.set(key, null);
        pending.delete(key);
        return null;
      },
    );
    pending.set(key, promise);
  }
  return promise;
}

export const preloadTool = (slug: string) =>
  hasTool(slug) ? preloadModule(toolKey(slug)) : Promise.resolve(null);

/** The module, suspending (inside the stage's Suspense) until it loads. */
function useModule(key: string) {
  if (!(key in loaders)) return null;
  return (loaded.has(key) ? loaded.get(key) : use(preloadModule(key))) ?? null;
}

export function useTool(slug: string) {
  return useModule(hasTool(slug) ? toolKey(slug) : "none") as ToolModule | null;
}

export function GreyedTool(props: GreyedProps & { module: ToolModule | null }) {
  const { module, ...rest } = props;
  const frame = useModule(
    module?.Greyed ? "none" : "frame",
  ) as FrameModule | null;
  const Greyed = module?.Greyed ?? frame?.default;
  // No service published (or no release read): a tool's own greyed form
  // shows the game's ranks from its art (#548); the shared frame keeps its
  // labelled "—" fields.
  const view =
    rest.view?.services.length || !module?.Greyed
      ? rest.view
      : (ladderView(rest.game.slug) ?? rest.view);
  return Greyed ? <Greyed {...rest} view={view} /> : null;
}

/** §6: boosting is active but the game has no tool (yet), or its release
 * could not be read: the primary is the game's boosting page. */
export function BoostLink({ slug }: { slug: string }) {
  const { t } = useI18n("home");
  return (
    <div className="home-hero-actions">
      <Link
        className="btn"
        data-variant="primary"
        data-size="lg"
        to={serviceHref(slug, "boost")}
      >
        {t("tool.buildThisBoost", { defaultValue: "Build this boost" })}
      </Link>
    </div>
  );
}
