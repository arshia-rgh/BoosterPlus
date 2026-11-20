import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import "../ui/secondary.css";
import { ActionFields } from "../ui/action-fields";
import { useState } from "react";
import { Link, useSearchParams } from "../portal-router";
import { Action, Check, ErrorNotice } from "../catalog/controls";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import {
  consentVersion,
  destination,
  listingSchema,
  subscriptionSchema,
  type Subscription,
} from "./model";

const consentLabel = (t: Translator) =>
  t("availability:consent.variant", {
    defaultValue:
      "Email me when this variant becomes available again. I understand this does not reserve a place or guarantee a price.",
  });
export function Subscribe({
  slug,
  pack,
  variant,
}: {
  slug: string;
  pack: string;
  variant: string;
}) {
  const { t } = useI18n("availability");
  const [accept, setAccept] = useState(false),
    [busy, setBusy] = useState(false),
    [saved, setSaved] = useState(false),
    [error, setError] = useState<unknown>(null);
  async function save() {
    setBusy(true);
    setError(null);
    try {
      await post(
        "/availability",
        {
          slug,
          package: pack,
          variant,
          accept,
          consent_version: consentVersion,
        },
        subscriptionSchema,
      );
      setSaved(true);
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <ActionFields error={error} busy={busy}>
      <aside
        aria-label={t("pages.packageAvailabilityEmails", {
          defaultValue: "Package availability emails",
        })}
        className="panel"
      >
        <h2>
          {t("pages.followAvailability", {
            defaultValue: "Follow availability",
          })}
        </h2>
        <p>
          {t("pages.getAnEmailWhenThisPackageReopens", {
            defaultValue: "Get an email when this package reopens.",
          })}
        </p>
        {saved ? (
          <p role="status">
            {t("pages.availabilityAlertsEnabled", {
              defaultValue: "Availability alerts enabled.",
            })}
          </p>
        ) : (
          <>
            <Check
              name="accept"
              label={consentLabel(t)}
              value={accept}
              change={setAccept}
            />
            <Action disabled={!accept || busy} onClick={() => void save()}>
              {t("pages.enableAvailabilityEmails", {
                defaultValue: "Enable availability emails",
              })}
            </Action>
          </>
        )}
        <ErrorNotice error={error} />
        <Link to="/availability">
          {t("pages.manageAvailabilityAlerts", {
            defaultValue: "Manage availability alerts",
          })}
        </Link>
      </aside>
    </ActionFields>
  );
}
function SubscriptionCard({
  item,
  reload,
}: {
  item: Subscription;
  reload: () => void;
}) {
  const { t } = useI18n("availability");
  const [accept, setAccept] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  async function change(active: boolean) {
    setBusy(true);
    setError(null);
    try {
      await post(
        `/availability/${item.id}`,
        {
          version: item.version,
          active,
          accept,
          consent_version: consentVersion,
        },
        subscriptionSchema,
      );
      reload();
      setAccept(false);
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <li className="panel availability-card">
      <ActionFields error={error} busy={busy}>
        <h3>
          <Link to={destination(item)}>{item.label}</Link>
        </h3>
        <p>
          {item.available
            ? t(
                "availability:copy.capacityIsCurrentlyAvailableCheckTheOfferBeforeOrdering",
                {
                  defaultValue:
                    "Capacity is currently available; check the offer before ordering.",
                },
              )
            : t("availability:copy.currentlyUnavailable", {
                defaultValue: "Currently unavailable.",
              })}
        </p>
        <p>
          {item.state === "active"
            ? t("availability:copy.emailAlertsOn", {
                defaultValue: "Email alerts on",
              })
            : item.state === "suppressed"
              ? t("availability:copy.emailAlertsPaused", {
                  defaultValue: "Email alerts paused",
                })
              : t("availability:copy.emailAlertsOff", {
                  defaultValue: "Email alerts off",
                })}
        </p>
        {item.state === "active" ? (
          <Action disabled={busy} onClick={() => void change(false)}>
            {t("availability:pages.stopFor", {
              defaultValue: "Stop emails for {{label}}",
              label: item.label,
            })}
          </Action>
        ) : (
          <>
            <Check
              name="accept"
              label={consentLabel(t)}
              value={accept}
              change={setAccept}
            />
            <Action
              disabled={busy || !accept}
              onClick={() => void change(true)}
            >
              {t("availability:pages.reactivateFor", {
                defaultValue: "Reactivate emails for {{label}}",
                label: item.label,
              })}
            </Action>
          </>
        )}
        <ErrorNotice error={error} />
      </ActionFields>
    </li>
  );
}
export function Subscriptions() {
  const { t, i18n } = useI18n("availability");
  const [params] = useSearchParams();
  const resource = useResource(
    `/availability?after=${encodeURIComponent(params.get("after") ?? "")}`,
    listingSchema,
  );
  return (
    <section>
      <h2>
        {t("pages.yourAvailabilityAlerts", {
          defaultValue: "Your availability alerts",
        })}
      </h2>
      <p>
        {t("pages.alertsDonTReserveAPackageOrPrice", {
          defaultValue:
            "Alerts don’t reserve a package or price. Up to 50 active.",
        })}
      </p>
      <Action
        variant="secondary"
        disabled={resource.loading}
        onClick={resource.reload}
      >
        {t("pages.refreshAlerts", { defaultValue: "Refresh alerts" })}
      </Action>
      <ErrorNotice error={resource.error} />
      {!resource.data ? (
        <p role="status">
          {resource.loading
            ? t("availability:copy.loadingAvailabilityAlerts", {
                defaultValue: "Loading availability alerts…",
              })
            : t(
                "availability:copy.couldNotLoadAvailabilityAlertsUseRefreshAlertsToTryAgain",
                {
                  defaultValue:
                    "Could not load availability alerts. Use Refresh alerts to try again.",
                },
              )}
        </p>
      ) : (
        <>
          <ul className="secondary-list availability-list">
            {resource.data.subscriptions.map((item) => (
              <SubscriptionCard
                key={`${item.id}:${String(item.version)}`}
                item={item}
                reload={resource.reload}
              />
            ))}
          </ul>
          {resource.data.subscriptions.length === 0 && (
            <p>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="availability:pages.empty"
                defaults="No subscriptions yet. <games>Explore games</games>."
                components={{ games: <Link to="/games" /> }}
              />
            </p>
          )}
          {resource.data.next && (
            <Link
              to={`/availability?after=${encodeURIComponent(resource.data.next)}`}
            >
              {t("pages.nextAvailabilityAlerts", {
                defaultValue: "Next availability alerts",
              })}
            </Link>
          )}
        </>
      )}
      {params.get("after") && (
        <Link to="/availability">
          {t("pages.newestAvailabilityAlerts", {
            defaultValue: "Newest availability alerts",
          })}
        </Link>
      )}
    </section>
  );
}
