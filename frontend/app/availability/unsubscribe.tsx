import { useI18n } from "../i18n/provider";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Link } from "../portal-router";
import { Action, ErrorNotice } from "../catalog/controls";
import { post } from "../identity/api";
import { linkSchema, parseLink } from "./model";
function watchHash(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => {
    window.removeEventListener("hashchange", notify);
  };
}
export default function Unsubscribe() {
  const hash = useSyncExternalStore(
    watchHash,
    () => window.location.hash,
    () => "",
  );
  return <UnsubscribeLink key={hash} fragment={hash} />;
}
function UnsubscribeLink({ fragment }: { fragment: string }) {
  const { t } = useI18n("availability");
  const input = useMemo(() => parseLink(fragment), [fragment]);
  const [state, setState] = useState("loading"),
    [inspection, setInspection] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  useEffect(() => {
    if (!input) return;
    let active = true;
    void post("/availability-link/inspect", input, linkSchema)
      .then((result) => {
        if (active) setState(result.current ? "current" : "invalid");
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause);
          setState("error");
        }
      });
    return () => {
      active = false;
    };
  }, [input, inspection]);
  async function confirm() {
    if (!input) return;
    setBusy(true);
    setError(null);
    try {
      const result = await post(
        "/availability-link/confirm",
        input,
        linkSchema,
      );
      setState(result.current ? "done" : "invalid");
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main id="main" className="page">
      <h1>
        {t("unsubscribe.stopPackageAvailabilityEmails", {
          defaultValue: "Stop package availability emails",
        })}
      </h1>
      {input && state === "loading" && (
        <p role="status">
          {t("unsubscribe.checkingThisUnsubscribeLink", {
            defaultValue: "Checking this unsubscribe link…",
          })}
        </p>
      )}
      {input && state === "current" && (
        <>
          <p>
            {t("unsubscribe.confirmToStopEmailsForThePackage", {
              defaultValue:
                "Confirm to stop availability emails for the package in this link. Your order update emails aren’t affected.",
            })}
          </p>
          <Action
            variant="primary"
            disabled={busy}
            onClick={() => void confirm()}
          >
            {t("unsubscribe.stopTheseAvailabilityEmails", {
              defaultValue: "Stop these availability emails",
            })}
          </Action>
        </>
      )}
      {state === "done" && (
        <p role="status">
          {t("unsubscribe.theseAvailabilityEmailsAreStoppedAnEmail", {
            defaultValue:
              "You’ve unsubscribed from these availability emails. An email already on its way may still arrive.",
          })}
        </p>
      )}
      {(!input || state === "invalid") && (
        <p>
          {t("unsubscribe.thisLinkIsNoLongerCurrentOr", {
            defaultValue: "This link has expired or has already been used.",
          })}
        </p>
      )}
      <ErrorNotice error={error} />
      <div className="catalog-actions">
        {input && state === "error" && (
          <Action
            onClick={() => {
              setError(null);
              setState("loading");
              setInspection((v) => v + 1);
            }}
          >
            {t("unsubscribe.retryLinkCheck", {
              defaultValue: "Retry link check",
            })}
          </Action>
        )}
        <Link to="/availability">
          {t("unsubscribe.signInToManageAllPackageAlerts", {
            defaultValue: "Sign in to manage all package alerts",
          })}
        </Link>
      </div>
    </main>
  );
}
