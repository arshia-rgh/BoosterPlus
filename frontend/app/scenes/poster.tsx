import { useCallback, useState, type ReactNode } from "react";
/**
 * Scene posters (threejs-experience-spec §4.1, §16.3): stills rendered from
 * each stage's rest frame by scripts/render-scene-posters.mjs, served AVIF →
 * WebP → JPEG. `alt=""`: the adjacent HTML carries the meaning (§13 1.1.1).
 */
const base = "/artwork/scenes/posters";

/** Posters that exist on disk (the pipeline's output), by name → widths. */
export const posterWidths = {
  "hero-mlbb": [480, 768, 1200],
  "hub-mlbb": [480, 768, 1200, 1680],
  "story-boost": [480, 768, 1200],
  "story-shop": [480, 768, 1200],
  "story-accounts": [480, 768, 1200],
  "story-news": [480, 768, 1200],
  "story-climb": [480, 768, 1200],
  "story-buying": [480, 768, 1200],
  "chapter-boost": [480, 768, 1200],
  "chapter-shop": [480, 768, 1200],
  "chapter-accounts": [480, 768, 1200],
  "chapter-news": [480, 768, 1200],
  "chapter-climb": [480, 768, 1200],
  "chapter-buying": [480, 768, 1200],
  // §9.3 shop item rest frames, 16:10, by crystal tier.
  "item-crystals-1": [480, 768, 1200],
  "item-crystals-3": [480, 768, 1200],
  "item-crystals-5": [480, 768, 1200],
  "item-crystals-7": [480, 768, 1200],
} as const satisfies Record<string, readonly number[]>;

const rankFamilies = [
  "warrior",
  "elite",
  "master",
  "grandmaster",
  "epic",
  "legend",
  "mythic",
  "honor",
  "glory",
  "immortal",
];

/**
 * §10.4 moment final frames, each as a 21:9 "-wide" (768/1200 w) and a 16:9
 * "-narrow" (480/768 w) crop; the same set the pipeline's moments section
 * renders. Accounts have no completed moment.
 */
export const momentPosterNames: ReadonlySet<string> = new Set([
  "moment-request",
  ...["payment", "completed"].flatMap((kind) => [
    ...rankFamilies.map((family) => `moment-${kind}-mlbb-token-${family}`),
    `moment-${kind}-mlbb-path`,
    `moment-${kind}-neutral-path`,
    `moment-${kind}-mlbb-empty`,
    `moment-${kind}-neutral-empty`,
  ]),
  "moment-payment-mlbb-frame",
  "moment-payment-neutral-frame",
]);
export const momentCrops = {
  wide: [768, 1200],
  narrow: [480, 768],
} as const;

export type PosterName = keyof typeof posterWidths;

/**
 * Every build shows the rendered stills of the scenes in place of the
 * published key art (3D release, owner decision of 14 November 2026). The
 * unit test runner keeps the key art so its fixtures stay independent.
 */
export const previewPosters = import.meta.env.MODE !== "test";

/**
 * R-030: an image that has finished with no pixels has failed, so it must
 * never show the broken-image glyph. Counts only an image that has a source
 * (a deferred poster's sources arrive later from the Static-tier script).
 */
export function posterFailed(image: HTMLImageElement) {
  return (
    image.complete &&
    image.naturalWidth === 0 &&
    !!(image.currentSrc || image.getAttribute("src"))
  );
}

export function hasPoster(name: string): name is PosterName {
  return Object.hasOwn(posterWidths, name);
}

function set(name: PosterName, ext: string, max: number) {
  // eslint-disable-next-line security/detect-object-injection -- Typed key or numeric index from scene code, never user input.
  return posterWidths[name]
    .filter((width) => width <= max)
    .map((width) => `${base}/${name}-${String(width)}.${ext} ${String(width)}w`)
    .join(", ");
}

export function ScenePoster({
  name,
  sizes,
  max = 1680,
  priority = false,
  lazy = false,
  deferred = false,
  height,
  phone,
  phoneMax,
}: {
  name: PosterName;
  sizes: string;
  /** Largest width offered (§6.3: 768 below 1024). */
  max?: number;
  priority?: boolean;
  lazy?: boolean;
  /** Sources in data- attributes, assigned later by the Static-tier script. */
  deferred?: boolean;
  /** The image height at 1200 w, for names outside the built-in ratios. */
  height?: number | undefined;
  /** `<source media="(max-width: 767px)">` elements served first (phones). */
  phone?: ReactNode;
  /**
   * Largest width offered on phones (below 768 px), when `max` is larger:
   * tablets and narrow windows get sharp pictures while phones keep their
   * byte budget.
   */
  phoneMax?: number;
}) {
  const fallback = `${base}/${name}-768.jpg`;
  // R-030: the same failure path as LoadingImage. The error event may fire
  // before hydration, so a mounted image that finished empty also counts.
  // Keyed by name, so a different poster starts fresh.
  const [failedName, setFailedName] = useState<string | null>(null);
  const failed = failedName === name;
  const check = useCallback(
    (image: HTMLImageElement | null) => {
      if (image && posterFailed(image)) setFailedName(name);
    },
    [name],
  );
  const source = (key: "srcSet" | "src", value: string) =>
    deferred ? { [`data-${key.toLowerCase()}`]: value } : { [key]: value };
  return (
    <picture data-poster-failed={failed ? "true" : undefined}>
      {phone}
      {phoneMax !== undefined &&
        (["avif", "webp"] as const).map((ext) => (
          <source
            key={ext}
            media="(max-width: 767px)"
            type={`image/${ext}`}
            sizes={sizes}
            {...source("srcSet", set(name, ext, phoneMax))}
          />
        ))}
      <source
        type="image/avif"
        sizes={sizes}
        {...source("srcSet", set(name, "avif", max))}
      />
      <source
        type="image/webp"
        sizes={sizes}
        {...source("srcSet", set(name, "webp", max))}
      />
      <img
        alt=""
        width={1200}
        height={
          height ??
          (name.startsWith("hero") ? 1209 : name.startsWith("hub") ? 515 : 628)
        }
        sizes={sizes}
        decoding="async"
        ref={check}
        data-poster-failed={failed ? "true" : undefined}
        onError={() => {
          setFailedName(name);
        }}
        {...source("srcSet", set(name, "jpg", max))}
        {...source("src", fallback)}
        {...(priority ? { fetchPriority: "high" as const } : {})}
        {...(lazy ? { loading: "lazy" as const } : {})}
      />
    </picture>
  );
}
