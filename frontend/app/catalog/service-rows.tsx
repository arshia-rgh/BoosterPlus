import { useCallback, useState } from "react";
import { useImageFailureRef } from "../ui/image-failure";
import { Link } from "../portal-router";
import { Icon } from "../ui/icon";
import { monoFigures } from "../ui/mono-figures";
import { RankEmblem, type RankFamily } from "./rank-emblem";
import type { ServiceKind } from "./public-discovery";
import "./service-rows.css";

export type ServiceRow = {
  service: ServiceKind;
  label: string;
  line: string;
  /** The service page; absent while the service is paused. */
  href?: string | undefined;
  /** A real count of 10 or more from catalog figures, with its noun. */
  count?: { value: number; noun: string } | undefined;
  /** Boosting: the 2D rank emblem pair from the sprite. */
  emblems?: readonly [RankFamily, RankFamily] | undefined;
  /** Why a paused service can't be opened. */
  paused?: string | undefined;
  /**
   * An owner-approved 4:3 picture (D7), decorative: the row's words say
   * what it is. AVIF and WebP width sets; the row stays text-led if it fails.
   */
  picture?: { src: string; avif: string; webp: string } | undefined;
};

const accountsCard = (width: 800 | 1600, type: "avif" | "webp") =>
  `/artwork/service-cards/accounts-card-${String(width)}.${type}`;
/** Asset 7 (owner-approved): the Accounts row's picture, home and hub. */
export const accountsPicture = {
  src: accountsCard(800, "webp"),
  avif: `${accountsCard(800, "avif")} 800w, ${accountsCard(1600, "avif")} 1600w`,
  webp: `${accountsCard(800, "webp")} 800w, ${accountsCard(1600, "webp")} 1600w`,
};

/** Each service's one line, the same on home and the game hub. */
export const serviceLines = {
  boost: "Fixed packages, or a custom climb to the rank you want.",
  shop: "Diamonds, passes and other in-game items.",
  accounts: "Accounts reviewed by our team, or sell yours.",
  news: "Patch notes, updates and guides.",
} as const;

/** P-2 (F-10): the kind glyph of a row with no emblems and no picture. */
const rowGlyph = {
  boost: "package",
  shop: "coins",
  accounts: "identification-badge",
  news: "newspaper",
} as const;

/** The row's 4:3 thumbnail; it leaves only the text if the file fails. */
function RowPicture({
  picture,
}: {
  picture: NonNullable<ServiceRow["picture"]>;
}) {
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => {
    setFailed(true);
  }, []);
  const settled = useImageFailureRef(fail);
  if (failed) return null;
  return (
    <span className="service-row-picture" aria-hidden="true">
      <picture>
        <source type="image/avif" srcSet={picture.avif} sizes="96px" />
        <img
          src={picture.src}
          srcSet={picture.webp}
          sizes="96px"
          alt=""
          width={96}
          height={72}
          loading="lazy"
          decoding="async"
          ref={settled}
          onError={fail}
        />
      </picture>
    </span>
  );
}

/**
 * Service rows (R-034, R-039): whole-card links, text-led, each with one real
 * figure when the catalog publishes one. Boosting carries the 2D emblem pair.
 * No hover picture swap, no lift, no separate "Explore" link: the whole row
 * is the link, so Tab lands once per service. Used by the home page and the
 * game hub.
 */
export function ServiceRows({
  rows,
  labelledBy,
}: {
  rows: readonly ServiceRow[];
  labelledBy?: string | undefined;
}) {
  return (
    <ul className="service-rows" aria-labelledby={labelledBy}>
      {rows.map((row) => {
        const body = (
          <>
            {row.picture && <RowPicture picture={row.picture} />}
            {!row.picture && !row.emblems && (
              <span className="service-row-glyph" aria-hidden="true">
                <Icon name={rowGlyph[row.service]} />
              </span>
            )}
            {row.emblems && (
              <span className="service-row-emblems" aria-hidden="true">
                <RankEmblem source={row.emblems[0]} />
                <Icon name="arrow-right" size="sm" />
                <RankEmblem source={row.emblems[1]} />
              </span>
            )}
            <span className="service-row-text">
              <span className="service-row-name">{row.label}</span>
              <span className="service-row-line">{row.line}</span>
              {row.count && !row.paused && (
                <span className="service-row-figure">
                  <span className="sr-only">
                    At least {row.count.value.toLocaleString("en-US")}{" "}
                    {row.count.noun}
                  </span>
                  <span aria-hidden="true">
                    {monoFigures(
                      `${row.count.value.toLocaleString("en-US")}+ ${row.count.noun}`,
                    )}
                  </span>
                </span>
              )}
              {row.paused && (
                <span className="service-row-paused">{row.paused}</span>
              )}
            </span>
            {row.href && !row.paused && (
              <Icon name="arrow-right" className="service-row-go" />
            )}
          </>
        );
        return (
          <li key={row.service}>
            {row.href && !row.paused ? (
              <Link
                className="service-row"
                data-service={row.service}
                to={row.href}
              >
                {body}
              </Link>
            ) : (
              <div
                className="service-row"
                data-service={row.service}
                data-paused
              >
                {body}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
