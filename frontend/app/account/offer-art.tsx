import { useContext, useEffect, useState } from "react";
import { UNSAFE_DataRouterDataContext } from "../portal-router";
import type { NavGame } from "../experience/navigation";
import { get } from "../identity/api";
import { releaseSchema, type Release } from "../catalog/model";
import { fixedClimb } from "../catalog/package-climb";
import { RankEmblem, rankArtwork } from "../catalog/rank-emblem";
import { gameThumbnail } from "../catalog/game-thumbnail";
import { Icon } from "../ui/icon";
import "../ui/world-tokens.css";
import "./offer-art.css";

/**
 * Card #565: the published release of each game a list names, read once per
 * game (the public catalog read), so saved items, alerts and the overview
 * can draw a package's rank pair and its current name and price. Undefined
 * while any read is pending (the lists keep their skeleton rows until then,
 * so names and prices never shift in); a game that failed maps to null.
 */
export function useReleases(slugs: readonly string[]) {
  const key = [...new Set(slugs)].sort().join("\n");
  const [state, setState] = useState<{
    key: string;
    releases: ReadonlyMap<string, Release | null>;
  }>();
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    void Promise.all(
      key.split("\n").map((slug) =>
        get(
          `/catalog/games/${encodeURIComponent(slug)}`,
          releaseSchema,
          undefined,
          controller.signal,
        ).then(
          (release) => [slug, release] as const,
          () => [slug, null] as const,
        ),
      ),
    ).then((entries) => {
      if (!controller.signal.aborted)
        setState({ key, releases: new Map(entries) });
    });
    return () => {
      controller.abort();
    };
  }, [key]);
  if (!key) return new Map<string, Release | null>();
  // A smaller list (an item removed) keeps the answer it already has.
  return state && key.split("\n").every((slug) => state.releases.has(slug))
    ? state.releases
    : undefined;
}

/** The root loader's games (name, kit-art approval), when a data router renders the page. */
export function useNavGames() {
  const root = useContext(UNSAFE_DataRouterDataContext)?.loaderData.root as
    { navigation?: NavGame[] | null } | undefined;
  return new Map((root?.navigation ?? []).map((game) => [game.slug, game]));
}

/** A package in a release, and its variant (the first one when unnamed). */
export function findPackage(
  release: Release | null | undefined,
  packKey: string,
  variantKey = "",
) {
  const pack = release?.configuration.packages.find((p) => p.key === packKey);
  const variant = variantKey
    ? pack?.variants.find((v) => v.key === variantKey)
    : pack?.variants[0];
  return pack && variant ? { pack, variant } : undefined;
}

/** The starting and target rank of a fixed climb package, if it is one. */
export function packageRanks(
  release: Release | null | undefined,
  packKey: string,
  variantKey = "",
) {
  const found = findPackage(release, packKey, variantKey);
  if (!release || !found) return;
  const service = release.configuration.services.find(
    (s) => s.key === found.pack.service,
  );
  return fixedClimb(release, service, found.variant)?.map((end) => end.rank);
}

/**
 * The picture beside a saved item, an alert or an order (canvas boards
 * Account, Favorites, Alerts): a rank emblem on the game's glow, or the
 * game's kit thumbnail filling the box. Decorative: the row names the item.
 * The box keeps its size while nothing is known, so nothing moves.
 */
export function OfferArt({
  slug,
  approved,
  rank,
  size,
}: {
  slug: string;
  /** The game's kit art is approved (root navigation `art`). */
  approved: boolean | undefined;
  /** A rank name draws its emblem; undefined draws the game thumbnail. */
  rank?: string | undefined;
  size: "row" | "item" | "emblem";
}) {
  const [failed, setFailed] = useState(false);
  // An emblem box with no rank yet stays empty: the pair keeps its size.
  const thumbnail =
    rank === undefined && size !== "emblem"
      ? gameThumbnail(slug, approved)
      : undefined;
  return (
    <span
      className="offer-art"
      data-size={size}
      data-game={slug}
      data-fit={rank === undefined ? "cover" : "emblem"}
      aria-hidden="true"
    >
      {rank !== undefined ? (
        <RankEmblem slug={slug} source={rankArtwork(slug, rank)} name={rank} />
      ) : (
        thumbnail &&
        !failed && (
          <picture>
            <source type="image/avif" srcSet={thumbnail.avif} />
            <img
              src={thumbnail.src}
              srcSet={thumbnail.webp}
              alt=""
              width={160}
              height={90}
              loading="lazy"
              decoding="async"
              onError={() => {
                setFailed(true);
              }}
            />
          </picture>
        )
      )}
    </span>
  );
}

/** Two emblems with an arrow between them: "from" → "to" (Alerts board). */
export function RankPair({
  slug,
  ranks,
}: {
  slug: string;
  /** Empty while the catalog answers: two empty boxes hold the space. */
  ranks: readonly string[];
}) {
  return (
    <span className="offer-ranks" aria-hidden="true">
      <OfferArt slug={slug} approved rank={ranks[0]} size="emblem" />
      <Icon name="arrow-right" className="offer-ranks-arrow" directional />
      <OfferArt slug={slug} approved rank={ranks[1]} size="emblem" />
    </span>
  );
}
