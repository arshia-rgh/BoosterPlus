import { useCallback, useState } from "react";
import type { Option } from "./model";
import { rankSets, type RankSheet } from "./rank-sets";
import { rankFamilies, type RankFamily } from "./rank-sets/mobile-legends";
import "./rank-emblem.css";

/**
 * The 2D rank emblem and the rank-family model (register R-041). No scene
 * code: the Rank Ladder, the admin catalog preview and the order record all
 * use it. Each game's art comes from its rank set (`rank-sets/<slug>.ts`).
 */
export { rankFamilies, type RankFamily };

/** A game's rank sheet; undefined for a game without licensed art. */
export function rankSheet(slug: string): RankSheet | undefined {
  // eslint-disable-next-line security/detect-object-injection -- Own-property lookup in a fixed registry.
  return Object.hasOwn(rankSets, slug) ? rankSets[slug]?.sheet : undefined;
}

const sources = (sheet: RankSheet) =>
  ({
    avif: `${sheet.src(128, "avif")} 1x, ${sheet.src(256, "avif")} 2x`,
    webp: `${sheet.src(128, "webp")} 1x, ${sheet.src(256, "webp")} 2x`,
  }) as const;

// Mobile Legends' sheet, for the code that draws it outside an emblem.
const mlbb = rankSheet("mobile-legends");
if (!mlbb) throw new Error("Mobile Legends has no rank sheet");
export const rankSprite = mlbb.src(128, "webp");
export const rankSpriteAvif = mlbb.src(128, "avif");
export const rankSpriteSets = sources(mlbb);
/** The sprite's cell order, left to right (one square cell per family). */
export const rankSpriteOrder: readonly RankFamily[] = rankFamilies;

/** The art name of a catalog rank label in its game's sheet, if any. */
export function rankArtwork(slug: string, label: string): string | undefined {
  // eslint-disable-next-line security/detect-object-injection -- Own-property lookup in a fixed registry.
  const set = Object.hasOwn(rankSets, slug) ? rankSets[slug] : undefined;
  const art = set?.art?.(label);
  return art && set?.sheet?.cells.includes(art) ? art : undefined;
}

/** Coins and scenes stay Mobile Legends only (O6): its family, if any. */
export function rankFamily(slug: string, label: string) {
  if (slug !== "mobile-legends") return;
  const art = rankArtwork(slug, label);
  return rankFamilies.find((family) => family === art);
}

/**
 * One cell of the game's sheet; a rank without art, or whose art failed to
 * load, is a typographic stop: its name in an emblem-sized ring (§6.11).
 */
export function RankEmblem({
  slug,
  source,
  name,
  fit = [],
}: {
  slug: string;
  source: string | undefined;
  name: string;
  /** The other names drawn beside this one, so their stops share a size. */
  fit?: readonly string[];
}) {
  const [failedSource, setFailedSource] = useState<string>();
  // Keyed by game too, so one game's failed cell never hides another's.
  const key = source && `${slug}:${source}`;
  // A new selection may retry a failed request without remounting healthy images.
  if (failedSource && failedSource !== key) setFailedSource(undefined);
  // R-030: a server-rendered picture can fail before hydration, when React's
  // onError is not attached yet; a finished image with no pixels is failed.
  const settled = useCallback(
    (image: HTMLImageElement | null) => {
      if (image?.complete && image.currentSrc && !image.naturalWidth && key)
        setFailedSource(key);
    },
    [key],
  );
  const sheet = rankSheet(slug);
  // The stylesheet places cells 0 to 9 (§6.11: at most ten stations).
  const cell = source ? (sheet?.cells.indexOf(source) ?? -1) : -1;
  return (
    <span className="rank-goal-emblem" aria-hidden="true">
      {sheet && source && cell >= 0 && cell <= 9 && key !== failedSource ? (
        <picture>
          <source type="image/avif" srcSet={sources(sheet).avif} />
          <img
            src={sheet.src(128, "webp")}
            srcSet={sources(sheet).webp}
            alt=""
            width={128 * sheet.cells.length}
            height={128}
            decoding="async"
            // One shared sprite; never the page's largest paint (BT-05 LCP).
            // AE13: lazy, so a hub on a slow phone loads its banner first.
            fetchPriority="low"
            loading="lazy"
            data-rank={source}
            data-cell={cell}
            ref={settled}
            onError={() => {
              setFailedSource(key);
            }}
          />
        </picture>
      ) : (
        <TypographicStop name={name} fit={fit} />
      )}
    </span>
  );
}

/** A listed rank without its points ("Mythical Glory 60★" → "Mythical Glory"). */
export const plainRank = (rank: string) =>
  rank.replace(/\s*\d[\d,]*\s*★?\s*$/u, "").trim();

/** A rank label without its division: "Epic V" and "Gold 3" are "Epic", "Gold". */
export function tierName(name: string) {
  return divisionPattern.exec(name.trim())?.[1] ?? name.trim();
}

function stopLines(name: string) {
  const plain = tierName(name);
  const lines: string[] = [];
  for (const word of plain.split(/\s+/).filter(Boolean)) {
    const last = lines.at(-1);
    if (last !== undefined && (word.length <= 3 || last.length <= 3))
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines.length > 3
    ? [...lines.slice(0, 2), lines.slice(2).join(" ")]
    : lines;
}

// Playora Sans 600 runs about 0.64 em per Latin character, 1 em per wide
// (CJK) one; each line block fits the ring's chord at its height.
const chords = [88, 80, 68];
function stopSize(name: string) {
  const lines = stopLines(name);
  const width = (line: string) =>
    0.64 * line.length + 0.36 * (line.match(/[\u2e80-\uffff]/gu)?.length ?? 0);
  const longest = Math.max(0.64, ...lines.map(width));
  return Math.min(15, (chords[lines.length - 1] ?? 68) / longest);
}

/**
 * The rank name in the ladder's type, scaled with the box like an emblem: a
 * 100-unit view, the tier name without its division, words of three letters
 * or fewer kept with a neighbour, at most three lines, and no word ever
 * broken (F-12). It echoes the visible caption, so it is sized by the ring,
 * not the type scale (§6.11).
 */
function TypographicStop({
  name,
  fit,
}: {
  name: string;
  fit: readonly string[];
}) {
  const lines = stopLines(name);
  // One size for every stop drawn together, fitted to the longest name.
  const size = Math.min(stopSize(name), ...fit.map(stopSize));
  const top = 50 - ((lines.length - 1) * size * 1.15) / 2;
  return (
    <svg
      className="rank-goal-emblem-name"
      viewBox="0 0 100 100"
      focusable="false"
    >
      <circle cx="50" cy="50" r="48.75" />
      <text x="50" fontSize={size.toFixed(2)}>
        {lines.map((line, index) => (
          <tspan
            key={`${String(index)}-${line}`}
            x="50"
            y={(top + index * size * 1.15).toFixed(2)}
          >
            {line}
          </tspan>
        ))}
      </text>
    </svg>
  );
}

// Roman ("Epic V") or numbered ("Gold 3") divisions; never a bare number.
// A number of two or more digits ("Top 500", "Level 10") is part of the name.
const divisionPattern = /^(.*\S)\s+(I|II|III|IV|V|VI|VII|VIII|IX|X|[1-9])$/;

export type RankFamilyGroup = {
  name: string;
  entries: { option: Option; index: number; division: string }[];
};

/**
 * Presentation only (audit §5 item 18): catalog rank options are
 * per-division keys. Consecutive "Name IV", "Name III"… or "Name 1",
 * "Name 2"… options become one family card with a division stepper;
 * anything else is its own card, so every option stays selectable and its
 * exact key is what is submitted.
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
/**
 * A rank name as the canvas's tiles print it: "Grandmaster" carries a soft
 * hyphen ("Grand-master"), because browsers do not auto-hyphenate a
 * capitalised word. Display only; accessible names keep the plain name.
 */
export function tileRankName(name: string) {
  return name.replace(/\bGrandmaster\b/g, "Grand\u00admaster");
}

export function longRankName(name: string) {
  return !/\s/.test(name.trim()) && name.length >= 10;
}
