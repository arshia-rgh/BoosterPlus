import { useCallback, useState } from "react";
import { ServiceIcon } from "../ui/service-icon";
import type { Option } from "./model";
import "./rank-emblem.css";

/**
 * The 2D rank emblem and the rank-family model (register R-041). No scene
 * code: the Rank Ladder, the admin catalog preview and the order record all
 * use it.
 */
// One decoded sheet keeps switching ranks independent of the network.
// Asset 1 (19 November 2026): the 128 px sheet at 1×, the 256 px sheet from
// 1.5× (threejs round 5 §3.5); AVIF first, WebP otherwise. This is the one
// path map for the emblem art. The older `ranks-176-v1.webp` stays on disk.
const sheet = (size: 128 | 256, type: "avif" | "webp") =>
  `/artwork/mlbb-ranks/ranks-${String(size)}-v2.${type}`;
export const rankSprite = sheet(128, "webp");
export const rankSpriteAvif = sheet(128, "avif");
export const rankSpriteSets = {
  avif: `${sheet(128, "avif")} 1x, ${sheet(256, "avif")} 2x`,
  webp: `${sheet(128, "webp")} 1x, ${sheet(256, "webp")} 2x`,
} as const;
export const rankFamilies = [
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
] as const;
export type RankFamily = (typeof rankFamilies)[number];
/** The sprite's cell order, left to right (one square cell per family). */
export const rankSpriteOrder: readonly RankFamily[] = rankFamilies;

/** Labels, not opaque catalog keys, identify art. Unknown games/ranks stay neutral. */
export function rankArtwork(
  slug: string,
  label: string,
): RankFamily | undefined {
  if (slug !== "mobile-legends") return;
  const normalized = label.trim().toLowerCase().replace(/\s+/g, " ");
  const parts = normalized.split(" ");
  const first = parts[0] ?? "";
  const lower =
    ["warrior", "elite", "master", "grandmaster", "epic", "legend"].includes(
      first,
    ) &&
    (parts.length === 1 ||
      (parts.length === 2 &&
        ["i", "ii", "iii", "iv", "v"].includes(parts[1] ?? "")))
      ? first
      : undefined;
  const family =
    lower ??
    new Map([
      ["mythic", "mythic"],
      ["mythical honor", "honor"],
      ["mythical glory", "glory"],
      ["mythical immortal", "immortal"],
    ]).get(normalized);
  return rankFamilies.find((rank) => rank === family);
}

export function RankEmblem({ source }: { source: RankFamily | undefined }) {
  const [failedSource, setFailedSource] = useState<RankFamily>();
  // A new selection may retry a failed request without remounting healthy images.
  if (failedSource && failedSource !== source) setFailedSource(undefined);
  // R-030: a server-rendered picture can fail before hydration, when React's
  // onError is not attached yet; a finished image with no pixels is failed.
  const settled = useCallback(
    (image: HTMLImageElement | null) => {
      if (image?.complete && image.currentSrc && !image.naturalWidth && source)
        setFailedSource(source);
    },
    [source],
  );
  return (
    <span className="rank-goal-emblem" aria-hidden="true">
      {source && source !== failedSource ? (
        <picture>
          <source type="image/avif" srcSet={rankSpriteSets.avif} />
          <img
            src={rankSprite}
            srcSet={rankSpriteSets.webp}
            alt=""
            width={1280}
            height={128}
            decoding="async"
            // One shared sprite; never the page's largest paint (BT-05 LCP).
            // AE13: lazy, so a hub on a slow phone loads its banner first.
            fetchPriority="low"
            loading="lazy"
            data-rank={source}
            ref={settled}
            onError={() => {
              setFailedSource(source);
            }}
          />
        </picture>
      ) : (
        <ServiceIcon kind="boost" />
      )}
    </span>
  );
}

const divisionPattern = /^(.*\S)\s+(I|II|III|IV|V|VI|VII|VIII|IX|X)$/;

export type RankFamilyGroup = {
  name: string;
  entries: { option: Option; index: number; division: string }[];
};

/**
 * Presentation only (audit §5 item 18): catalog rank options are
 * per-division keys. Consecutive "Name IV", "Name III"… options become one
 * family card with a division stepper; anything else is its own card, so
 * every option stays selectable and its exact key is what is submitted.
 */
export function rankFamilyGroups(options: readonly Option[]) {
  const groups: RankFamilyGroup[] = [];
  const seen = new Set<string>();
  options.forEach((option, index) => {
    const label = option.label.trim();
    const match = divisionPattern.exec(label);
    const name = match?.[1] ?? label;
    const last = groups.at(-1);
    if (match && last?.name === name && last.entries[0]?.division)
      last.entries.push({ option, index, division: match[2] ?? "" });
    else if (match && !seen.has(name)) {
      seen.add(name);
      groups.push({
        name,
        entries: [{ option, index, division: match[2] ?? "" }],
      });
    } else {
      seen.add(label);
      groups.push({ name: label, entries: [{ option, index, division: "" }] });
    }
  });
  return groups;
}

/**
 * F-12 (owner, amends R-049/D16): a rank name never breaks inside a word,
 * not even at a soft hyphen. A long one-word name ("Grandmaster") is
 * marked so its label is set smaller and stays whole on one line.
 */
export function longRankName(name: string) {
  return !/\s/.test(name.trim()) && name.length >= 10;
}
