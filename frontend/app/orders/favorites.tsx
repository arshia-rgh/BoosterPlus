import { useI18n } from "../i18n/provider";
import "../ui/secondary.css";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "../portal-router";
import { command, post } from "../identity/api";
import { ErrorNotice } from "../catalog/controls";
import { RegionError } from "../ui/feedback";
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
export default function Favorites() {
  const { t } = useI18n("catalog");
  const [params] = useSearchParams();
  const resource = useResource(
      `/me/favorites?after=${encodeURIComponent(params.get("after") ?? "")}`,
      favoritesSchema,
    ),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false);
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
  return (
    <section>
      <h2 ref={headingRef} tabIndex={-1}>
        {t("favorites.yourSavedOffers", { defaultValue: "Your saved offers" })}
      </h2>
      <p>
        {t("favorites.savedItemsDoNotReserveAvailabilityOr", {
          defaultValue: "Saving an item doesn’t hold it or its price.",
        })}
      </p>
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
          <ErrorNotice error={error} />
        )}
      </div>
      {!resource.data ? (
        resource.loading && (
          <p role="status">
            {t("favorites.loadingSavedItems", {
              defaultValue: "Loading saved items…",
            })}
          </p>
        )
      ) : (
        <>
          {resource.data.favorites.length === 0 && (
            <p>
              {t("favorites.noSavedOffers", {
                defaultValue: "No saved offers yet.",
              })}{" "}
              <Link to="/games">
                {t("favorites.exploreGames", { defaultValue: "Explore games" })}
              </Link>
              .
            </p>
          )}
          <ul className="secondary-list favorite-list">
            {resource.data.favorites.map((item) => (
              <li key={item.id}>
                {item.available ? (
                  <Link to={destination(item)}>{item.name}</Link>
                ) : (
                  <span>
                    {t("favorites.unavailableNamed", {
                      defaultValue: "{{name}} · Currently unavailable",
                      name: item.name,
                    })}
                  </span>
                )}{" "}
                <button
                  className="button compact secondary-action"
                  type="button"
                  aria-label={t("favorites.removeNamed", {
                    defaultValue: "Remove {{name}}",
                    name: item.name,
                  })}
                  disabled={busy || resource.loading}
                  onClick={() => void remove(item.id)}
                >
                  {t("favorites.remove", { defaultValue: "Remove" })}
                </button>
              </li>
            ))}
          </ul>
          {resource.data.next && (
            <Link
              to={`/favorites?after=${encodeURIComponent(resource.data.next)}`}
            >
              {t("favorites.nextFavorites", { defaultValue: "Next favorites" })}
            </Link>
          )}
        </>
      )}
      {params.get("after") && (
        <Link to="/favorites">
          {t("favorites.newestFavorites", { defaultValue: "Newest favorites" })}
        </Link>
      )}
    </section>
  );
}
