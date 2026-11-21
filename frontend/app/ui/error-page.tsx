import { useI18n } from "../i18n/provider";
import { useSyncExternalStore } from "react";
import { isRouteErrorResponse, Link, useLocation } from "../portal-router";
import { useRetryPending } from "./retry-button";
import { retryLabel } from "./retry-time";
import "./primitives/aperture.css";
import "./feedback.css";
import "./error-page.css";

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
 * Error page (02 §6.2, 04 §11): an aperture showing the PLAYORA O, a plain
 * title and one next action. Status, offline and retry handling are kept.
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
  // One primary action per page; anything else is a quiet link (§8.5).
  const secondary: Destination[] = !online
    ? []
    : status === 404
      ? staff
        ? []
        : [
            {
              label: t("ui:navigation.allGames", { defaultValue: "All games" }),
              to: "/games",
            },
          ]
      : status === 401 || status === 403
        ? []
        : [
            staff
              ? account
              : {
                  label: t("ui:navigation.allGames", {
                    defaultValue: "All games",
                  }),
                  to: "/games",
                },
          ];
  return (
    <main id="main" className="page system-error-page" data-register="ledger">
      <title>{`${documentTitle} — PLAYORA`}</title>
      <meta name="robots" content="noindex,nofollow" />
      {/* Staff portals name their workspace; the storefront header already
          says PLAYORA. */}
      {staff && (
        <p className="system-error-workspace">
          {admin
            ? t("ui:errorPage.adminWorkspace", {
                defaultValue: "Admin workspace",
              })
            : t("ui:errorPage.boosterWorkspace", {
                defaultValue: "Booster workspace",
              })}
        </p>
      )}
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
        {secondary.map((link) => (
          <Link key={link.to} className="system-error-link" to={link.to}>
            {link.label}
          </Link>
        ))}
      </div>
      {!staff && online && (status === 500 || status === 503) && (
        <p className="system-error-help">
          {t("ui:errorPage.stillNotWorking", {
            defaultValue: "Still not working?",
          })}{" "}
          <Link to="/contact">
            {t("errorPage.contactPLAYORA", { defaultValue: "Contact PLAYORA" })}
          </Link>
        </p>
      )}
    </main>
  );
}
