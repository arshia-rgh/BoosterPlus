import { useI18n } from "../i18n/provider";
import { useSyncExternalStore } from "react";
import { preload } from "react-dom";
import { isRouteErrorResponse, Link, useLocation } from "../portal-router";
import { useRetryPending } from "./retry-button";
import { retryLabel } from "./retry-time";
import "./primitives/aperture.css";
import "./feedback.css";
import "./error-page.css";
// Shown on a storefront error only; no other page loads the picture.
import art960 from "../catalog/pictures/wow-midnight-eclipse-city-960.avif?url";
import art1920 from "../catalog/pictures/wow-midnight-eclipse-city-1920.avif?url";
import artFallback from "../catalog/pictures/wow-midnight-eclipse-city-1920.webp?url";
const artSet = `${art960} 960w, ${art1920} 1920w`;
// Covers a 640 px tall section, so at least 1138 px wide.
const artSizes = "(min-width: 1138px) 100vw, 1138px";

function subscribeConnection(changed: () => void) {
  window.addEventListener("online", changed);
  window.addEventListener("offline", changed);
  return () => {
    window.removeEventListener("online", changed);
    window.removeEventListener("offline", changed);
  };
}
function connection() {
  return navigator.onLine;
}
function serverConnection() {
  return true;
}

type Destination = { label: string; to: string };

/**
 * Error page (02 §6.2, 04 §11): a plain title and one next action. A missing
 * storefront page is the canvas NotFound board, words over dimmed art, and the
 * storefront's other errors use the same section with their own words. Staff
 * portals stay plain.
 */
export default function ErrorPage({
  error,
  admin = false,
}: {
  error: unknown;
  admin?: boolean;
}) {
  const { t, locale } = useI18n("ui");
  const online = useSyncExternalStore(
    subscribeConnection,
    connection,
    serverConnection,
  );
  const { pathname } = useLocation();
  const booster = !admin && pathname.startsWith("/booster");
  const staff = admin || booster;
  const status = isRouteErrorResponse(error) ? error.status : 500;
  const raw: unknown = isRouteErrorResponse(error) ? error.data : null;
  const candidate =
    typeof raw === "object" && raw !== null && "retry_at" in raw
      ? raw.retry_at
      : undefined;
  const retryAt =
    typeof candidate === "number" &&
    Number.isFinite(candidate) &&
    candidate > 0 &&
    candidate < 8640000000000000
      ? candidate
      : undefined;
  const blocked = useRetryPending(status === 429 ? retryAt : undefined);
  const workspace = admin
    ? t("ui:errorPage.administration", { defaultValue: "Administration" })
    : booster
      ? t("ui:errorPage.boosterWorkspace", {
          defaultValue: "Booster workspace",
        })
      : t("ui:errorPage.myAccount", { defaultValue: "My account" });
  const home: Destination = staff
    ? {
        label: t("ui:errorPage.returnWorkspace", {
          defaultValue: "Return to {{workspace}}",
          workspace,
        }),
        to: admin ? "/admin" : "/booster",
      }
    : {
        label: t("ui:errorPage.goHome", { defaultValue: "Go to homepage" }),
        to: "/",
      };
  const account: Destination = {
    label:
      status === 401
        ? t("ui:errorPage.signInWorkspace", {
            defaultValue: "Sign in · {{workspace}}",
            workspace,
          })
        : t("ui:errorPage.returnWorkspace", {
            defaultValue: "Return to {{workspace}}",
            workspace,
          }),
    to: admin ? "/admin" : booster ? "/booster" : "/account",
  };
  const title = !online
    ? t("ui:errorPage.offline", { defaultValue: "You’re offline" })
    : status === 404
      ? t("ui:errorPage.notFound", { defaultValue: "We can’t find that page" })
      : status === 401
        ? t("ui:errorPage.signIn", { defaultValue: "Sign in to continue" })
        : status === 403
          ? t("ui:errorPage.forbidden", {
              defaultValue: "This page isn’t available to you",
            })
          : status === 429
            ? t("ui:errorPage.wait", { defaultValue: "Wait a moment" })
            : status === 503
              ? t("ui:errorPage.unavailable", {
                  defaultValue:
                    "This part of PLAYORA is unavailable for a moment",
                })
              : t("ui:errorPage.failed", {
                  defaultValue: "We couldn’t open this page",
                });
  const documentTitle =
    online && status === 503
      ? t("ui:errorPage.unavailableTitle", {
          defaultValue: "Temporarily unavailable",
        })
      : title;
  const description = !online
    ? t("ui:errorPage.reconnect", {
        defaultValue: "Reconnect, then try again.",
      })
    : status === 404
      ? t("ui:errorPage.moved", {
          defaultValue: "It may have moved, or the link may be wrong.",
        })
      : status === 401
        ? t("ui:errorPage.sessionEnded", {
            defaultValue: "Your session may have ended.",
          })
        : status === 403
          ? t("ui:errorPage.checkAccess", {
              defaultValue:
                "Check your access in your workspace. Private information is not shown here.",
            })
          : status === 429
            ? retryAt === undefined
              ? t("ui:errorPage.tooMany", {
                  defaultValue: "Too many requests. Wait before trying again.",
                })
              : t("ui:errorPage.retryAfter", {
                  defaultValue:
                    "Too many requests. You can try again after {{time}}.",
                  time: retryLabel(retryAt, locale),
                })
            : status === 503
              ? t("ui:errorPage.trySoon", {
                  defaultValue: "Try again shortly.",
                })
              : t("ui:errorPage.checkRecord", {
                  defaultValue:
                    "If something you started was interrupted, check its record before you repeat it.",
                });
  const canRetry = !online || ![401, 403, 404].includes(status);
  // 401 and 403 are about the person's access, so no art.
  const art = !staff && ![401, 403].includes(status);
  // The page's largest paint: in the body it would wait behind every script.
  if (art)
    preload(art1920, {
      as: "image",
      type: "image/avif",
      imageSrcSet: artSet,
      imageSizes: artSizes,
      fetchPriority: "high",
    });
  if (!staff)
    return (
      <main id="main" className="not-found" data-status={status}>
        <title>{`${documentTitle} — PLAYORA`}</title>
        <meta name="robots" content="noindex,nofollow" />
        {art && (
          <picture>
            <source type="image/avif" srcSet={artSet} sizes={artSizes} />
            <img src={artFallback} alt="" width="1920" height="1080" />
          </picture>
        )}
        <div className="not-found-copy">
          {online && (
            <p className="not-found-small">
              {t("ui:errorPage.errorCode", {
                defaultValue: "Error {{status}}",
                status,
              })}
            </p>
          )}
          <h1 tabIndex={-1}>{title}</h1>
          <p className="not-found-lead" role="status">
            {description}
          </p>
          <div className="not-found-actions">
            {canRetry ? (
              <button
                className="btn"
                data-variant="primary"
                data-size="lg"
                type="button"
                disabled={blocked}
                onClick={() => {
                  window.location.reload();
                }}
              >
                {t("errorPage.tryAgain", { defaultValue: "Try again" })}
              </button>
            ) : (
              <Link
                className="btn"
                data-variant="primary"
                data-size="lg"
                to={status === 404 ? home.to : account.to}
              >
                {status === 404 ? home.label : account.label}
              </Link>
            )}
            {online && ![401, 403].includes(status) && (
              <Link
                className="btn"
                data-variant="secondary"
                data-size="lg"
                to="/games"
              >
                {t("ui:navigation.allGames", { defaultValue: "All games" })}
              </Link>
            )}
          </div>
          {online && [404, 500, 503].includes(status) && (
            <p className="not-found-small">
              {t("ui:errorPage.stillNotWorking", {
                defaultValue: "Still not working?",
              })}{" "}
              <Link to="/contact">
                {t("errorPage.contactPLAYORA", {
                  defaultValue: "Contact PLAYORA",
                })}
              </Link>
            </p>
          )}
        </div>
      </main>
    );
  return (
    <main id="main" className="page system-error-page" data-register="ledger">
      <title>{`${documentTitle} — PLAYORA`}</title>
      <meta name="robots" content="noindex,nofollow" />
      {/* Staff portals name their workspace. */}
      <p className="system-error-workspace">
        {admin
          ? t("ui:errorPage.adminWorkspace", {
              defaultValue: "Admin workspace",
            })
          : t("ui:errorPage.boosterWorkspace", {
              defaultValue: "Booster workspace",
            })}
      </p>
      <div
        className="aperture system-error-aperture"
        data-size="thumb"
        data-failed="true"
        aria-hidden="true"
      />
      {online && (
        <p className="system-error-mark" aria-hidden="true">
          {status === 404
            ? "404"
            : t("ui:errorPage.errorCode", {
                defaultValue: "Error {{status}}",
                status,
              })}
        </p>
      )}
      <h1 tabIndex={-1}>{title}</h1>
      <p role="status">{description}</p>
      <div className="system-error-actions">
        {canRetry ? (
          <button
            className="btn"
            data-variant="primary"
            type="button"
            disabled={blocked}
            onClick={() => {
              window.location.reload();
            }}
          >
            {t("errorPage.tryAgain", { defaultValue: "Try again" })}
          </button>
        ) : (
          <Link
            className="btn"
            data-variant="primary"
            to={status === 404 ? home.to : account.to}
          >
            {status === 404 ? home.label : account.label}
          </Link>
        )}
        {/* One primary action per page; anything else is a quiet link. */}
        {online && canRetry && (
          <Link className="system-error-link" to={account.to}>
            {account.label}
          </Link>
        )}
      </div>
    </main>
  );
}
