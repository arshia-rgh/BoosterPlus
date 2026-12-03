import { useCallback, useState } from "react";
import { useImageFailureRef } from "../ui/image-failure";
import { Link } from "../portal-router";
import { Icon } from "../ui/icon";
import { monoFigures } from "../ui/mono-figures";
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
  /** Why a paused service can't be opened. */
  paused?: string | undefined;
};

const card = (service: ServiceKind, width: 240 | 480, type: "avif" | "webp") =>
  `/artwork/service-cards/${service === "boost" ? "boosting" : service}-card-${String(width)}.${type}`;
/** The owner-approved 4:3 picture of a service (asset 7 and its 4 December
 * 2026 companions), decorative: the row's words say what it is. Cut at
 * 240/480 for the 96 px plate (1×–3× screens). */
function servicePicture(service: ServiceKind) {
  return {
    src: card(service, 240, "webp"),
    avif: `${card(service, 240, "avif")} 240w, ${card(service, 480, "avif")} 480w`,
    webp: `${card(service, 240, "webp")} 240w, ${card(service, 480, "webp")} 480w`,
  };
}

/** Each service's one line, the same on home and the game hub. */
export const serviceLines = {
  boost: "Fixed packages, or a custom climb to the rank you want.",
  shop: "Diamonds, passes and other in-game items.",
  accounts: "Accounts reviewed by our team, or sell yours.",
  news: "Patch notes, updates and guides.",
} as const;

/** The row's 4:3 thumbnail; a failed file leaves its empty plate (§5.5),
 * so the rows stay aligned. */
function RowPicture({ service }: { service: ServiceKind }) {
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => {
    setFailed(true);
  }, []);
  const settled = useImageFailureRef(fail);
  if (failed)
    return (
      <span className="service-row-picture" aria-hidden="true" data-failed="" />
    );
  const picture = servicePicture(service);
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
 * figure when the catalog publishes one, each led by its service picture.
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
            <RowPicture service={row.service} />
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
