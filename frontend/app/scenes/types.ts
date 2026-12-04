/**
 * The contract between stages, the host and scenes (threejs-experience-spec
 * §4, §14.2). Types only: route code may import this file without pulling in
 * Three.js. View models are plain projections of state the page already
 * shows (§1 rule 2); scenes never receive prices, ids or personal data
 * (§14.6).
 */
import type { PerspectiveCamera, Scene, Texture, WebGLRenderer } from "three";

export type StageKind =
  | "hero"
  | "hub"
  | "story"
  | "ascent"
  | "preview"
  | "package"
  | "item"
  | "moment";

/** §4.3: moment > configurator/product > story/hero/hub > preview. */
export const stagePriority: Record<StageKind, number> = {
  moment: 4,
  ascent: 3,
  package: 3,
  item: 3,
  story: 2,
  hero: 2,
  hub: 2,
  preview: 1,
};

export type ServiceView = "boost" | "shop" | "accounts" | "news";

/** Rank families with art, lowest first (rank-goal-fields `rankFamilies`). */
export type RankFamily =
  | "warrior"
  | "elite"
  | "master"
  | "grandmaster"
  | "epic"
  | "legend"
  | "mythic"
  | "honor"
  | "glory"
  | "immortal";

export type Plates = {
  /** Game hero art plate for this tier (§15.1), or null: the opening stays dark. */
  art: string | null;
  /** The art's focal point (hero layout), 0–1 from the top-left. */
  focus?: [number, number] | undefined;
  /** Depth map, Full tier only, after its hash check (D-3D-1). */
  depth: string | null;
  /** Service backdrops shown on hover in the hero and hub. */
  views: Partial<Record<ServiceView, string>>;
  /** Story chapter backdrops (owner selection, preview only). */
  backdrops?: Partial<Record<ServiceView | "climb" | "handoff", string>>;
};

export type PortalModel = {
  type: "portal";
  plates: Plates;
  /** The service row or card the visitor points at or focuses. */
  view: ServiceView | null;
  /** Play the 900 ms entrance (once per session per surface, §12.1). */
  entrance: boolean;
  /** Placeholder game: an empty --surface-2 opening (§6.8, §7). */
  empty: boolean;
};

export type AscentSide = {
  family: RankFamily;
  /** Division position inside the family, 0 = lowest catalog division. */
  division: number;
  divisions: number;
  units?: number | undefined;
  unitsMax?: number | undefined;
};

/** §8.1, made concrete: families carry their division counts. */
export type AscentModel = {
  type: "ascent";
  mode: "configure" | "preview" | "fixed";
  families: { family: RankFamily; divisions: number; clickable: boolean }[];
  current?: AscentSide | undefined;
  target?: AscentSide | undefined;
  levels: number;
  valid: boolean;
  loadout: { heroes?: number | undefined; together?: boolean | undefined };
  step: "goal" | "details";
  atlas: string;
};

export type StoryChapter =
  | { key: "boost" | "shop" | "accounts" | "news" }
  | { key: "climb" }
  | { key: "handoff" };

export type StoryModel = {
  type: "story";
  plates: Plates;
  chapters: StoryChapter["key"][];
  climb: {
    families: RankFamily[];
    current: RankFamily | null;
    target: RankFamily | null;
  };
  atlas: string;
};

export type ItemModel = {
  type: "item";
  /** §9.3 cluster tier: 1, 3, 5 or 7 crystals. */
  crystals: 1 | 3 | 5 | 7;
  /** Turn in 15° steps, clamped to ±2 (±30°). */
  turn: number;
};

export type MomentKind = "request" | "payment" | "completed";

/** §14.6: kind, game, target family and diamond tier only. */
export type MomentModel = {
  type: "moment";
  kind: MomentKind;
  variant: "mlbb" | "neutral";
  /** What stands beyond the portal (§10.3). */
  object: "token" | "path" | "crystal" | "empty" | "frame" | "none";
  target?: RankFamily | undefined;
  crystals?: 1 | 3 | 5 | 7 | undefined;
  plate: string | null;
  atlas: string;
  /** Jump to the final frame (Skip, or static/minimal). */
  final: boolean;
};

export type SceneModel =
  PortalModel | AscentModel | StoryModel | ItemModel | MomentModel;

/** What a scroll-scrubbed stage reads each frame (§6.4). */
export type ScrollProbe = () => {
  chapter: number;
  progress: number;
  /**
   * 0–1: how far the settle into the Handoff should be. It reaches 1 just
   * before the payment text enters the screen, so nothing moves while it is
   * read (no motion near money).
   */
  settle?: number | undefined;
  /**
   * The chapter whose flight is under way or last completed (the flight
   * into chapter `leg` runs from its predecessor, or from the arrival).
   * It moves ahead of `chapter`, which commits at the reading line.
   */
  leg?: number | undefined;
  /**
   * 0–1: how far the flight into chapter `leg` is. It runs while the
   * chapter's heading rises through 40% of the screen, so the motion
   * follows the scroll instead of firing on one wheel notch.
   */
  travel?: number | undefined;
};

export type StageStatus = {
  live: boolean;
  ready: boolean;
  ambient: boolean;
  moment: "playing" | "done" | null;
};

export interface SceneContext {
  renderer: WebGLRenderer;
  tier: "light" | "full";
  minimal: boolean;
  cache: ResourceCache;
  /** Request a frame (demand rendering, §14.4). */
  invalidate: () => void;
  element: HTMLElement;
  /** §6.6 / §8.5 selection callbacks into existing handlers. */
  select?: ((value: string) => void) | undefined;
  hover?: ((value: string | null) => void) | undefined;
  probe?: ScrollProbe | undefined;
  /** A moment reached its final frame. */
  finished?: (() => void) | undefined;
  /**
   * The visitor's Pause preference, read live (the story has no ambient
   * loop of its own, but its bounded effects stop under Pause).
   */
  paused?: (() => boolean) | undefined;
}

export interface SceneInstance {
  scene: Scene;
  camera: PerspectiveCamera;
  /** Resolves when every texture the first frame needs has loaded. */
  ready: Promise<void>;
  update(model: SceneModel, first: boolean): void;
  /** Advance; true while non-ambient motion remains (§14.4). */
  frame(dt: number, now: number, ambient: boolean): boolean;
  resize(width: number, height: number): void;
  pointer?(event: PointerEvent, phase: "move" | "leave" | "down" | "up"): void;
  /** Scrubbed stages re-render on native scroll (§6.4). */
  scrolls?: boolean;
  /** Supports stage-bound ambient (hero, hub; §12.3). */
  ambient?: boolean;
  skip?(): void;
  /**
   * The stage stopped being the live one: release what can be reloaded
   * (pictures), keeping the instance, so stages that are not drawn do not
   * hold GPU memory (§15.1).
   */
  suspend?(): void;
  /**
   * The stage is about to be drawn again after `suspend`: reload what was
   * released. The host keeps the poster up until it resolves; a rejection
   * leaves the stage on its poster.
   */
  resume?(): Promise<void>;
  dispose(): void;
}

export type SceneFactory = (context: SceneContext) => SceneInstance;

export interface ResourceCache {
  texture(
    url: string,
    options?: { color?: boolean; mipmaps?: boolean },
  ): Promise<Texture>;
  acquire<T>(key: string, create: () => T, dispose: (value: T) => void): T;
  release(key: string): void;
}
