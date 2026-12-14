import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import "../ui/secondary.css";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "../portal-router";
import { command, post } from "../identity/api";
import { ErrorNotice } from "../catalog/controls";
import { PanelState, RegionError } from "../ui/feedback";
import { Card } from "../ui/primitives/surfaces";
import { ListPill } from "../ui/list-rows";
import { PriceRange } from "../ui/price-range";
import type { PriceView } from "../ui/price";
import type { Release } from "../catalog/model";
import {
  OfferArt,
  findPackage,
  packageRanks,
  useNavGames,
  useReleases,
} from "../account/offer-art";
import "../account/saved-lists.css";
import { favoriteSchema, favoritesSchema, type Favorite } from "./model";
import { useResource } from "./resource";
export function FavoriteButton({
  kind,
  slug,
  service = "",
  pack = "",
  gameLabel = false,
  text = false,
}: {
  kind: string;
  slug: string;
  service?: string;
  pack?: string;
  gameLabel?: boolean;
  /** A text button, for a row of quiet actions (R-072). */
  text?: boolean;
}) {
  const { t } = useI18n("catalog");
  const [saved, setSaved] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const savedRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (busy || document.hidden || !document.hasFocus()) return;
    if (error) errorRef.current?.focus();
    else if (saved)
      savedRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();
  }, [saved, error, busy]);
  async function save() {
    setBusy(true);
    setError(null);
    try {
      await post(
        "/me/favorites",
        { kind, slug, service, package: pack },
        favoriteSchema,
      );
      setSaved(true);
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="catalog-actions favorite-actions">
      <button
        className={
          text ? "list-text-button" : "button compact secondary-action"
        }
        type="button"
        disabled={busy || saved}
        onClick={() => void save()}
      >
        {saved
          ? gameLabel
            ? t("favorites.gameSavedToFavorites", {
                defaultValue: "Game saved to favorites",
              })
            : t("favorites.savedToFavorites", {
                defaultValue: "Saved to favorites",
              })
          : gameLabel
            ? t("favorites.saveGameToFavorites", {
                defaultValue: "Save game to favorites",
              })
            : t("favorites.saveToFavorites", {
                defaultValue: "Save to favorites",
              })}
      </button>
      <div
        ref={errorRef}
        tabIndex={-1}
        role="group"
        aria-label={t("favorites.favoriteCouldNotBeSaved", {
          defaultValue: "Favorite could not be saved",
        })}
      >
        <ErrorNotice error={error} />
      </div>
      {saved && (
        <div ref={savedRef}>
          <Link to="/favorites">
            {t("favorites.viewFavorites", { defaultValue: "View favorites" })}
          </Link>
        </div>
      )}
    </div>
  );
}
function destination(item: Favorite) {
  if (item.kind === "account")
    return `/accounts/${encodeURIComponent(item.package)}`;
  const base = `/games/${encodeURIComponent(item.slug)}`;
  return item.kind === "service"
    ? // A lone service answers /boosting/:key with a 301 to /boosting/custom.
      `${base}/boosting/${encodeURIComponent(item.service)}`
    : item.kind === "package"
      ? `${base}/packages/${encodeURIComponent(item.package)}`
      : base;
}
/** The package's published prices, the way its catalog tile shows them. */
function packagePrices(release: Release | null | undefined, packKey: string) {
  const pack = findPackage(release, packKey)?.pack;
  if (!release || !pack) return [];
  const ready = pack.variants.filter(
    (v) => v.preset_answers !== undefined && v.capacity !== 0,
  );
  const shown: PriceView[] = [];
  for (const v of ready.length ? ready : pack.variants) {
    const server = release.prices?.[`${pack.key}/${v.key}`];
    if (server) shown.push(server);
    else if (/^[1-9][0-9]{0,11}$/.test(v.amount_minor))
      shown.push({ currency: v.currency, amount_minor: v.amount_minor });
  }
  return shown;
}
function kindLabel(t: Translator, kind: string) {
  return kind === "account"
    ? t("favorites.kindAccounts", { defaultValue: "Accounts" })
    : kind === "game"
      ? t("favorites.kindGame", { defaultValue: "Game" })
      : t("favorites.kindBoosting", { defaultValue: "Boosting" });
}
function SavedItem({
  item,
  release,
  game,
  approved,
  disabled,
  remove,
}: {
  item: Favorite;
  release: Release | null | undefined;
  game: string | undefined;
  approved: boolean | undefined;
  disabled: boolean;
  remove: () => void;
}) {
  const { t } = useI18n("catalog");
  // The saved name is "Game / Item"; the release gives the current item name.
  const [savedGame = "", ...rest] = item.name.split(" / ");
  const current =
    item.kind === "package"
      ? findPackage(release, item.package)?.pack.name
      : item.kind === "service"
        ? release?.configuration.services.find((s) => s.key === item.service)
            ?.name
        : undefined;
  const title =
    item.kind === "game" || item.kind === "account"
      ? item.name
      : (current ?? (rest.join(" / ") || item.name));
  const gameName =
    game ?? release?.configuration.name ?? (rest.length ? savedGame : "");
  const ranks =
    item.kind === "package" ? packageRanks(release, item.package) : undefined;
  const prices =
    item.kind === "package" && item.available
      ? packagePrices(release, item.package)
      : [];
  return (
    <li className="ui-card saved-item" data-tight>
      <OfferArt
        slug={item.slug}
        approved={approved}
        rank={ranks?.[1]}
        size="item"
      />
      <span className="saved-item-text">
        {item.available ? (
          <Link className="saved-item-title" to={destination(item)}>
            {title}
          </Link>
        ) : (
          <strong className="saved-item-title">{title}</strong>
        )}
        <small>
          {item.kind === "game" || !gameName
            ? kindLabel(t, item.kind)
            : t("favorites.gameAndKind", {
                defaultValue: "{{game}} · {{kind}}",
                game: gameName,
                kind: kindLabel(t, item.kind),
              })}
        </small>
      </span>
      {!item.available ? (
        <ListPill tone="closed">
          {t("favorites.currentlyUnavailable", {
            defaultValue: "Currently unavailable",
          })}
        </ListPill>
      ) : (
        prices.length > 0 && <PriceRange prices={prices} />
      )}
      <button
        className="btn"
        data-variant="quiet"
        data-size="sm"
        type="button"
        aria-label={t("favorites.removeNamed", {
          defaultValue: "Remove {{name}}",
          name: title,
        })}
        // Busy keeps focus on the button (§6.1); clicks are ignored.
        aria-disabled={disabled || undefined}
        onClick={() => {
          if (!disabled) remove();
        }}
      >
        {t("favorites.remove", { defaultValue: "Remove" })}
      </button>
    </li>
  );
}
export default function Favorites() {
  const { t } = useI18n("catalog");
  const [params] = useSearchParams();
  const resource = useResource(
      `/me/favorites?after=${encodeURIComponent(params.get("after") ?? "")}`,
      favoritesSchema,
    ),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false);
  const games = useNavGames();
  const releases = useReleases(
    (resource.data?.favorites ?? [])
      .filter((item) => item.kind === "package" || item.kind === "service")
      .map((item) => item.slug),
  );
  const headingRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const awaitingRemoval = useRef(false);
  // Focus moves to an error only after the customer acted (remove, refresh,
  // try again); a failed first load is announced in place (§6.6).
  const acted = useRef(false);
  useEffect(() => {
    if (busy || resource.loading) return;
    if (error || resource.error) {
      awaitingRemoval.current = false;
      if (acted.current && !document.hidden && document.hasFocus())
        errorRef.current?.focus();
    } else if (awaitingRemoval.current) {
      awaitingRemoval.current = false;
      // The list heading, or the empty state's title after the last removal.
      if (!document.hidden && document.hasFocus()) headingRef.current?.focus();
    }
    acted.current = false;
  }, [busy, error, resource.data, resource.error, resource.loading]);
  const reload = () => {
    acted.current = true;
    resource.reload();
  };
  // R-013: no standing refresh; it re-reads on focus and visibility.
  useRefreshOnReturn(resource.reload);
  async function remove(id: string) {
    acted.current = true;
    setBusy(true);
    setError(null);
    try {
      await command(`/me/favorites/${id}/remove`);
      awaitingRemoval.current = true;
      resource.reload();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  const items = resource.data?.favorites;
  const empty = items?.length === 0 && !params.get("after");
  return (
    <div className="saved-page">
      <div
        ref={errorRef}
        tabIndex={-1}
        role="group"
        aria-label={t("favorites.savedItemsCouldNotBeUpdated", {
          defaultValue: "Saved items could not be updated",
        })}
      >
        {/* One PanelState per failure (§6.6): the load failure carries its
            own "Try again"; a failed removal keeps its own message. */}
        {resource.error && !resource.loading ? (
          <RegionError
            error={resource.error}
            message={
              resource.data
                ? t("favorites.weCouldnTRefreshYourSavedItems", {
                    defaultValue: "We couldn’t refresh your saved items.",
                  })
                : t("favorites.weCouldnTLoadYourSavedItems", {
                    defaultValue: "We couldn’t load your saved items.",
                  })
            }
            retry={resource.data ? undefined : reload}
          />
        ) : (
          error !== null && (
            <RegionError
              error={error}
              message={t("favorites.weCouldnTRemoveThatItem", {
                defaultValue: "We couldn’t remove that item.",
              })}
            />
          )
        )}
      </div>
      {empty ? (
        <PanelState
          headingRef={headingRef}
          kind="empty"
          icon="heart"
          title={t("favorites.noSavedOffers", {
            defaultValue: "No saved offers yet.",
          })}
          description={t("favorites.tapSaveOnAnyOffer", {
            defaultValue: "Tap Save on any offer to keep it here.",
          })}
        >
          <Link className="btn" data-variant="secondary" to="/games">
            {t("favorites.exploreGames", { defaultValue: "Explore games" })}
          </Link>
        </PanelState>
      ) : (
        (items || resource.loading) && (
          <Card className="saved-card">
            <div className="saved-card-heading">
              <h2 ref={headingRef} tabIndex={-1}>
                {t("favorites.yourSavedOffers", {
                  defaultValue: "Your saved offers",
                })}
              </h2>
              <small>
                {t("favorites.savedItemsDoNotReserveAvailabilityOr", {
                  defaultValue: "Saving an item doesn’t hold it or its price.",
                })}
              </small>
            </div>
            {!items || !releases ? (
              <div className="saved-list" aria-busy="true">
                <p role="status" className="ui-visually-hidden">
                  {t("favorites.loadingSavedItems", {
                    defaultValue: "Loading saved items…",
                  })}
                </p>
                {[0, 1, 2].map((row) => (
                  <span
                    key={row}
                    className="skeleton saved-skeleton"
                    aria-hidden="true"
                  />
                ))}
              </div>
            ) : (
              <ul className="saved-list">
                {items.map((item) => (
                  <SavedItem
                    key={item.id}
                    item={item}
                    release={releases.get(item.slug)}
                    game={games.get(item.slug)?.name}
                    approved={games.get(item.slug)?.art}
                    disabled={busy || resource.loading}
                    remove={() => void remove(item.id)}
                  />
                ))}
              </ul>
            )}
            {(resource.data?.next || params.get("after")) && (
              <nav
                className="saved-pages"
                aria-label={t("favorites.savedItemPages", {
                  defaultValue: "Saved item pages",
                })}
              >
                {params.get("after") && (
                  <Link className="ui-link" to="/favorites">
                    {t("favorites.newestFavorites", {
                      defaultValue: "Newest favorites",
                    })}
                  </Link>
                )}
                {resource.data?.next && (
                  <Link
                    className="ui-link"
                    to={`/favorites?after=${encodeURIComponent(resource.data.next)}`}
                  >
                    {t("favorites.nextFavorites", {
                      defaultValue: "Next favorites",
                    })}
                  </Link>
                )}
              </nav>
            )}
          </Card>
        )
      )}
    </div>
  );
}
