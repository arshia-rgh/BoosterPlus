import { OwnConnectionNotice } from "../ui/connection-notice";
import {
  retryConnection,
  useConnectionLost,
} from "../ui/connection-notice-store";
import { useI18n } from "../i18n/provider";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "../validation";
import { Link, useLocation, useParams } from "../portal-router";
import { Action, ErrorNotice } from "../catalog/controls";
import {
  reconnectedEvent,
  sessionEventMatches,
  sessionVerificationReason,
  type VerificationReason,
} from "../identity/portal";
import { safeReturnPath, VerificationLink } from "../account/return-path";
import { focusValidationTarget } from "../ui/form-validation";
import { denied } from "../support/chat-state";
import { APIError, sessionSchema, type Session } from "../identity/api";
import { detailSchema, type Detail } from "./model";
import { useResource } from "./resource";
import CustomerWorkspace from "./customer-workspace";
import "./order-workspace.css";
import { ListSkeleton } from "../ui/list-rows";
import { RegionError } from "../ui/feedback";
function OrderSession() {
  const { t } = useI18n("orders");
  const { id = "" } = useParams(),
    base = "/orders/" + encodeURIComponent(id),
    resource = useResource(base, detailSchema),
    session = useResource("/auth/session", sessionSchema);
  const location = useLocation();
  const source = z
    .object({ orderListSearch: z.string().max(2048) })
    .safeParse(location.state);
  const back =
    "/orders" +
    (source.success
      ? "?" + new URLSearchParams(source.data.orderListSearch).toString()
      : "");
  const [interrupted, setInterrupted] = useState(false);
  const [verification, setVerification] = useState<VerificationReason>();
  const recoveryHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const changed = (event: Event) => {
      if (sessionEventMatches(event, "customer")) {
        setInterrupted(true);
        setVerification(sessionVerificationReason(event));
      }
    };
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, []);
  const connectionLost = useConnectionLost();
  const reloadOrder = resource.reload,
    reloadSession = session.reload;
  // Only a reload someone asked for may lock forms or conceal the record.
  // The 30-second poll stays out of the way, and a failed poll just says so.
  const [manual, setManual] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const reading = resource.loading || session.loading;
  const unavailable = !!resource.error || !!session.error;
  if (manual && !reading) {
    setManual(false);
    setRefreshFailed(unavailable);
  } else if (refreshFailed && !unavailable) setRefreshFailed(false);
  const reload = useCallback(() => {
    setInterrupted(false);
    setVerification(undefined);
    setManual(true);
    reloadOrder();
    reloadSession();
  }, [reloadOrder, reloadSession]);
  const [saved, setSaved] = useState<{
    detail: Detail;
    session: Session;
  } | null>(null);
  const detail =
    resource.error ||
    session.error ||
    !session.data ||
    (!saved && (resource.loading || session.loading))
      ? null
      : resource.data;
  const lost =
    interrupted ||
    denied(resource.error) ||
    denied(session.error) ||
    (session.data &&
      (!session.data.user ||
        session.data.mfa_required ||
        session.data.portal !== "customer" ||
        !session.data.capabilities.includes("account")));
  useEffect(() => {
    if (lost) focusValidationTarget(recoveryHeading.current);
  }, [lost, verification]);
  if (lost && saved) setSaved(null);
  else if (
    !lost &&
    detail &&
    session.data &&
    (saved?.detail !== detail || saved.session !== session.data)
  )
    setSaved({ detail, session: session.data });
  useEffect(() => {
    if (lost) return;
    const refresh = () => {
      if (!document.hidden) reloadOrder();
    };
    const reconnected = () => {
      reloadOrder();
      reloadSession();
    };
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener(reconnectedEvent, reconnected);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener(reconnectedEvent, reconnected);
    };
  }, [lost, reloadOrder, reloadSession]);
  if (lost) {
    const recovery = verification
      ? Object.assign(
          new APIError(
            t("detail.verifyYourIdentityAgainThenReturnToThis", {
              defaultValue:
                "Confirm it’s you, then come back to this order. For safety, private details and unsent drafts were cleared. We check your access again before showing them.",
            }),
          ),
          { code: verification, status: 403 },
        )
      : null;
    const returnTo =
      safeReturnPath(location.pathname + location.search, "customer") ??
      "/orders";
    return (
      <section
        aria-label={t("detail.orderAccessUnavailable", {
          defaultValue: "Order access unavailable",
        })}
      >
        <h2 ref={recoveryHeading} tabIndex={-1}>
          {recovery
            ? t("detail.verifyToContinue", {
                defaultValue: "Verify to continue",
              })
            : t("detail.orderAccessChanged", {
                defaultValue: "Order access changed",
              })}
        </h2>
        <p role="alert">
          {recovery
            ? recovery.message
            : t("detail.orderAccessNeedsToBeCheckedPrivateDetails", {
                defaultValue:
                  "We need to check your access to this order. For safety, private details and unsent drafts were cleared. Check access again, or sign in to your account.",
              })}
        </p>
        <div className="catalog-actions">
          {recovery ? (
            <VerificationLink error={recovery} />
          ) : (
            <Link to={"/login?returnTo=" + encodeURIComponent(returnTo)}>
              {t("detail.customerSignIn", { defaultValue: "Customer sign-in" })}
            </Link>
          )}
          <Action
            // A recent-sign-in check draws its own jade Verify button.
            variant={
              verification === "recent_auth_required" ? "secondary" : "primary"
            }
            disabled={resource.loading || session.loading}
            onClick={reload}
          >
            {t("detail.checkOrderAccessAgain", {
              defaultValue: "Check order access again",
            })}
          </Action>
          <Link to={back}>
            {t("detail.returnToOrderList", {
              defaultValue: "Return to order list",
            })}
          </Link>
        </div>
      </section>
    );
  }
  const current =
    detail && session.data ? { detail, session: session.data } : saved;
  if (current) {
    const suspended = refreshFailed;
    return (
      <>
        {suspended && (
          <section
            aria-label={t("detail.orderConnectionRecovery", {
              defaultValue: "Order connection recovery",
            })}
          >
            <ErrorNotice error={resource.error ?? session.error} />
            <p role="status">
              <OwnConnectionNotice>
                {t("detail.orderDetailsAreHiddenWhileAccessIs", {
                  defaultValue:
                    "Order details are hidden while access is checked. Your unsent drafts stay in memory.",
                })}
              </OwnConnectionNotice>
            </p>
            <Action
              variant="primary"
              disabled={resource.loading || session.loading}
              onClick={() => {
                retryConnection();
                reload();
              }}
            >
              {t("detail.retryOrderAccess", {
                defaultValue: "Retry order access",
              })}
            </Action>
            <Link to={back}>
              {t("detail.returnToOrderList", {
                defaultValue: "Return to order list",
              })}
            </Link>
          </section>
        )}
        <div hidden={suspended}>
          <CustomerWorkspace
            detail={current.detail}
            session={current.session}
            refreshing={(manual && reading) || suspended}
            suspended={suspended}
            reload={reload}
            // Card #566: OrderHead owns the h1, so the note follows it.
            notice={
              !suspended &&
              unavailable &&
              !connectionLost && (
                <p className="order-quiet-retry" role="status">
                  {t("detail.refreshFailed", {
                    defaultValue: "We couldn't refresh this order just now.",
                  })}{" "}
                  <Action variant="secondary" onClick={reload}>
                    {t("detail.tryAgain", { defaultValue: "Try again" })}
                  </Action>
                </p>
              )
            }
          />
        </div>
      </>
    );
  }
  // R-007, R-013, R-017: a skeleton until the order exists, with no refresh
  // control; a failed read is one region error with "Try again".
  if (!(resource.error || session.error))
    return (
      <ListSkeleton
        label={t("detail.loadingOrder", { defaultValue: "Loading order…" })}
        variant="cards"
      />
    );
  return (
    <section>
      <RegionError
        error={resource.error ?? session.error}
        message={t("detail.couldNotLoadThisOrder", {
          defaultValue: "We couldn’t load this order.",
        })}
        retry={reload}
        busy={resource.loading || session.loading}
      />
      <Link to={back}>
        {t("detail.returnToOrderList", {
          defaultValue: "Return to order list",
        })}
      </Link>
    </section>
  );
}

export default function OrderDetail() {
  const { id = "" } = useParams();
  return <OrderSession key={"customer:" + id} />;
}
