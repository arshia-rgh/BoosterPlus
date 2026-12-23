import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Link } from "../portal-router";
import { Loading } from "../ui/loading";
import { Note } from "../ui/note";
import { Button } from "../ui/primitives";
import { errorMessage, post } from "../identity/api";
import { linkSchema, parseLink } from "./model";
import "../ui/primitives/surfaces.css";
import "./unsubscribe.css";
// Stable, so it runs once: when the result takes the pressed button's place.
const focusOnMount = (node: HTMLElement | null) => {
  node?.focus();
};
function watchHash(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => {
    window.removeEventListener("hashchange", notify);
  };
}
export default function Unsubscribe() {
  // The server never sees the fragment: null shows the check, not "expired".
  const hash = useSyncExternalStore<string | null>(
    watchHash,
    () => window.location.hash,
    () => null,
  );
  return <UnsubscribeLink key={hash} fragment={hash} />;
}
function UnsubscribeLink({ fragment }: { fragment: string | null }) {
  const { t, i18n, locale } = useI18n("availability");
  const input = useMemo(() => parseLink(fragment ?? ""), [fragment]);
  const [state, setState] = useState("loading"),
    [label, setLabel] = useState(""),
    [accounts, setAccounts] = useState(false),
    [inspection, setInspection] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  useEffect(() => {
    if (!input) return;
    let active = true;
    void post("/availability-link/inspect", input, linkSchema)
      .then((result) => {
        if (!active) return;
        setLabel(result.label ?? "");
        setAccounts(result.accounts ?? false);
        setState(result.current ? "current" : "invalid");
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
  const retry = () => {
    setError(null);
    setState("loading");
    setInspection((v) => v + 1);
  };
  const waiting = fragment === null || (input && state === "loading");
  const expired = fragment !== null && (!input || state === "invalid");
  return (
    <main id="main" className="unsubscribe-page">
      <h1>
        {t("unsubscribe.stopPackageAvailabilityEmails", {
          defaultValue: "Stop package availability emails",
        })}
      </h1>
      {waiting && (
        <Loading
          compact
          label={t("unsubscribe.checkingThisUnsubscribeLink", {
            defaultValue: "Checking this unsubscribe link…",
          })}
        />
      )}
      {input && state === "current" && (
        <>
          <p className="unsubscribe-lead">
            {label ? (
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="unsubscribe.stopNamed"
                defaults="You will stop getting availability emails for <package>{{package}}</package>. Other alerts and order emails are not affected."
                values={{ package: label }}
                components={{ package: <bdi /> }}
              />
            ) : accounts ? (
              t("unsubscribe.stopAccounts", {
                defaultValue:
                  "You will stop getting availability emails about accounts. Other alerts and order emails are not affected.",
              })
            ) : (
              t("unsubscribe.stopUnnamed", {
                defaultValue:
                  "You will stop getting the availability emails in this link. Other alerts and order emails are not affected.",
              })
            )}
          </p>
          <Button
            data-size="lg"
            busy={busy}
            busyLabel={t("unsubscribe.stopping", {
              defaultValue: "Stopping these emails…",
            })}
            onClick={() => void confirm()}
          >
            {t("unsubscribe.stopTheseAvailabilityEmails", {
              defaultValue: "Stop these availability emails",
            })}
          </Button>
        </>
      )}
      {state === "done" && (
        <div ref={focusOnMount} tabIndex={-1}>
          <Note tone="success">
            {t("unsubscribe.stopped", {
              defaultValue:
                "You’ve unsubscribed from these availability emails. You can turn them back on in Package alerts.",
            })}
          </Note>
        </div>
      )}
      {(expired || error !== null) && (
        <Note
          tone="danger"
          action={
            input ? (
              state !== "current" && (
                <Button variant="secondary" data-size="sm" onClick={retry}>
                  {expired
                    ? t("unsubscribe.retryLinkCheck", {
                        defaultValue: "Retry link check",
                      })
                    : t("unsubscribe.tryAgain", { defaultValue: "Try again" })}
                </Button>
              )
            ) : (
              <Link
                className="btn"
                data-variant="secondary"
                data-size="sm"
                to="/account/preferences"
              >
                {t("unsubscribe.notificationSettings", {
                  defaultValue: "Notification settings",
                })}
              </Link>
            )
          }
        >
          {expired
            ? t("unsubscribe.thisLinkIsNoLongerCurrentOr", {
                defaultValue: "This link has expired or has already been used.",
              })
            : errorMessage(error, t, locale)}
        </Note>
      )}
      <Link className="ui-link unsubscribe-alerts" to="/availability">
        {t("unsubscribe.signInToManageAllPackageAlerts", {
          defaultValue: "Sign in to manage all package alerts",
        })}
      </Link>
    </main>
  );
}
