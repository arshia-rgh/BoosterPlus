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
    ? "Administration"
    : booster
      ? "Booster workspace"
      : "My account";
  const home: Destination = staff
    ? { label: `Return to ${workspace}`, to: admin ? "/admin" : "/booster" }
    : { label: "Go to home", to: "/" };
  const account: Destination = {
    label: status === 401 ? `Sign in · ${workspace}` : `Return to ${workspace}`,
    to: admin ? "/admin" : booster ? "/booster" : "/account",
  };
  const title = !online
    ? "You’re offline"
    : status === 404
      ? "We can’t find that page"
      : status === 401
        ? "Sign in to continue"
        : status === 403
          ? "This page isn’t available to you"
          : status === 429
            ? "Please wait a moment"
            : status === 503
              ? "This part of PLAYORA is unavailable for a moment"
              : "We couldn’t open this page";
  const description = !online
    ? "Reconnect, then try again."
    : status === 404
      ? "It may have moved, or the link may be wrong."
      : status === 401
        ? "Your session may have ended."
        : status === 403
          ? "Check your access in your workspace. Private information is not shown here."
          : status === 429
            ? retryAt === undefined
              ? "Too many requests. Wait before trying again."
              : `Too many requests. You can try again after ${retryLabel(retryAt)}.`
            : status === 503
              ? "Please try again shortly."
              : "If an earlier action was interrupted, check its record before repeating it.";
  const canRetry = !online || ![401, 403, 404].includes(status);
  // One primary action per page; anything else is a quiet link (§8.5).
  const secondary: Destination[] = !online
    ? []
    : status === 404
      ? staff
        ? []
        : [{ label: "All games", to: "/games" }]
      : status === 401 || status === 403
        ? []
        : [staff ? account : { label: "All games", to: "/games" }];
  return (
    <main id="main" className="page system-error-page" data-register="ledger">
      <title>{`${title} | PLAYORA`}</title>
      <meta name="robots" content="noindex,nofollow" />
      {/* Staff portals name their workspace; the storefront header already
          says PLAYORA. */}
      {staff && (
        <p className="system-error-workspace">
          {admin ? "Admin workspace" : "Booster workspace"}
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
          {status === 404 ? "404" : `Error ${String(status)}`}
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
            Try again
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
          Still not working? <Link to="/contact">Contact PLAYORA</Link>
        </p>
      )}
    </main>
  );
}
