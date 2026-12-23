import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import "../ui/secondary.css";
import { PanelState, RegionError } from "../ui/feedback";
import { Card } from "../ui/primitives/surfaces";
import { Note } from "../ui/note";
import { ListPill } from "../ui/list-rows";
import { localizedText } from "../i18n/message";
import { consentIssue } from "../orders/consent-issue";
import type { Release } from "../catalog/model";
import {
  OfferArt,
  RankPair,
  findPackage,
  packageRanks,
  useNavGames,
  useReleases,
} from "../account/offer-art";
import "../ui/primitives/badge.css";
import "../account/saved-lists.css";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { ActionFields } from "../ui/action-fields";
import { useEffect, useRef, useState, type RefObject } from "react";
import { Link, useSearchParams } from "../portal-router";
import { Action, Check, ErrorNotice } from "../catalog/controls";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import { ignoreHeldEnter } from "../ui/primitives";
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
            <Action
              variant="primary"
              disabled={!accept || busy}
              onClick={() => void save()}
            >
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
/** The alert's offer as the board names it: the package, and its variant when it has several. */
function alertTitle(item: Subscription, release: Release | null | undefined) {
  if (item.account) return item.label;
  const found = findPackage(release, item.package, item.variant);
  if (found)
    return found.pack.variants.length > 1
      ? `${found.pack.name} · ${found.variant.name}`
      : found.pack.name;
  // "Game / Pack / Variant" without the game; a variant named like its pack once.
  const parts = item.label.split(" / ").slice(1);
  return (
    parts.filter((part, index) => part !== parts[index - 1]).join(" · ") ||
    item.label
  );
}
function SubscriptionCard({
  item,
  release,
  approved,
  reload,
  refocusRef,
}: {
  item: Subscription;
  release: Release | null | undefined;
  approved: boolean | undefined;
  reload: () => void;
  /** The alert whose new row takes focus after a change (WCAG 2.4.3). */
  refocusRef: RefObject<string | null>;
}) {
  const { t } = useI18n("availability");
  const [accept, setAccept] = useState(false),
    [asking, setAsking] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    // A missing tick is named on the box alone, not repeated in a summary.
    [missing, setMissing] = useState<unknown>(null);
  const consentRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  // A change re-keys the row (new version): its new button takes the focus.
  useEffect(() => {
    if (refocusRef.current !== item.id) return;
    refocusRef.current = null;
    rowRef.current?.querySelector("button")?.focus();
  }, [item.id, refocusRef]);
  const reactivateRef = useRef<HTMLButtonElement>(null);
  const cancelled = useRef(false);
  useEffect(() => {
    if (asking)
      consentRef.current?.querySelector<HTMLInputElement>("input")?.focus();
    else if (cancelled.current) {
      // Cancel unmounts itself: focus goes back to the button that opened it.
      cancelled.current = false;
      reactivateRef.current?.focus();
    }
  }, [asking]);
  const title = alertTitle(item, release);
  const ranks = item.account
    ? undefined
    : packageRanks(release, item.package, item.variant);
  const active = item.state === "active";
  async function change(next: boolean) {
    if (busy) return;
    // The confirm stays pressable; a missing tick is named on the box (§6.9).
    if (next && !accept) {
      setError(null);
      setMissing(
        consentIssue(
          "accept",
          localizedText("availability:pages.tickThisBoxToContinue", {
            defaultValue: "Tick this box to continue.",
          }),
        ),
      );
      return;
    }
    setMissing(null);
    setBusy(true);
    setError(null);
    try {
      await post(
        `/availability/${item.id}`,
        {
          version: item.version,
          active: next,
          accept,
          consent_version: consentVersion,
        },
        subscriptionSchema,
      );
      refocusRef.current = item.id;
      reload();
      setAccept(false);
      setAsking(false);
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <li className="ui-card saved-item" data-tight data-kind="alert">
      <ActionFields error={missing ?? error} busy={busy}>
        <div className="saved-item-row" ref={rowRef}>
          {ranks?.length === 2 || (!item.account && release === undefined) ? (
            <RankPair slug={item.slug} ranks={ranks ?? []} />
          ) : (
            <OfferArt slug={item.slug} approved={approved} size="row" />
          )}
          <span className="saved-item-text">
            <Link className="saved-item-title" to={destination(item)}>
              {title}
            </Link>
            <small>
              {active
                ? t("pages.emailsOn", { defaultValue: "Emails on" })
                : item.state === "suppressed"
                  ? t("pages.emailsPaused", { defaultValue: "Emails paused" })
                  : t("pages.emailsStopped", {
                      defaultValue: "Emails stopped",
                    })}
            </small>
          </span>
          <ListPill
            tone={item.available ? "done" : active ? "action" : "closed"}
          >
            {item.available
              ? t("pages.availableNow", { defaultValue: "Available now" })
              : t("pages.full", { defaultValue: "Full" })}
          </ListPill>
          {active ? (
            <button
              className="btn"
              data-variant="secondary"
              data-size="sm"
              type="button"
              aria-label={t("availability:pages.stopFor", {
                defaultValue: "Stop emails for {{label}}",
                label: title,
              })}
              aria-disabled={busy || undefined}
              // Turning emails back on moves focus here (#865).
              onKeyDown={ignoreHeldEnter}
              onClick={() => void change(false)}
            >
              {t("pages.stopEmails", { defaultValue: "Stop emails" })}
            </button>
          ) : (
            !asking && (
              <button
                ref={reactivateRef}
                className="btn"
                data-variant="secondary"
                data-size="sm"
                type="button"
                aria-label={t("availability:pages.reactivateFor", {
                  defaultValue: "Reactivate emails for {{label}}",
                  label: title,
                })}
                onClick={() => {
                  setAsking(true);
                }}
              >
                {t("pages.reactivateEmails", {
                  defaultValue: "Reactivate emails",
                })}
              </button>
            )
          )}
        </div>
        {!active && asking && (
          <div className="saved-consent" ref={consentRef}>
            <Check
              name="accept"
              label={consentLabel(t)}
              value={accept}
              change={setAccept}
            />
            <div className="saved-consent-actions">
              <button
                className="btn"
                data-variant="primary"
                data-size="sm"
                type="button"
                aria-disabled={busy || undefined}
                onClick={() => void change(true)}
              >
                {t("pages.turnEmailsBackOn", {
                  defaultValue: "Turn emails back on",
                })}
              </button>
              <button
                className="btn"
                data-variant="quiet"
                data-size="sm"
                type="button"
                aria-disabled={busy || undefined}
                onClick={() => {
                  if (busy) return;
                  cancelled.current = true;
                  setAsking(false);
                  setAccept(false);
                  setError(null);
                  setMissing(null);
                }}
              >
                {t("pages.cancel", { defaultValue: "Cancel" })}
              </button>
            </div>
          </div>
        )}
        <ErrorNotice error={error} />
      </ActionFields>
    </li>
  );
}
export function Subscriptions() {
  const { t } = useI18n("availability");
  const [params] = useSearchParams();
  const resource = useResource(
    `/availability?after=${encodeURIComponent(params.get("after") ?? "")}`,
    listingSchema,
  );
  // R-013: no standing refresh; it re-reads on focus and visibility.
  useRefreshOnReturn(resource.reload);
  const games = useNavGames();
  const refocusRef = useRef<string | null>(null);
  // Child effects run first: a re-keyed row has taken the focus by now, so
  // a marker left by a failed or unchanged reload must not fire later.
  useEffect(() => {
    refocusRef.current = null;
  }, [resource.data, resource.error]);
  const items = resource.data?.subscriptions;
  const releases = useReleases(
    (items ?? []).filter((item) => !item.account).map((item) => item.slug),
  );
  // "View package": a package alert with places now (accounts have their own pages).
  const open = items?.find((item) => item.available && !item.account);
  const empty = items?.length === 0 && !params.get("after");
  return (
    <div className="saved-page">
      {open && (
        <Note
          tone="info"
          action={
            <Link
              className="btn"
              data-variant="secondary"
              data-size="sm"
              to={destination(open)}
            >
              {t("pages.viewPackage", { defaultValue: "View package" })}
            </Link>
          }
        >
          {t("availability:copy.placesAreAvailableNow", {
            defaultValue:
              "Places are available now. Check the offer before you order.",
          })}
        </Note>
      )}
      {!resource.data && resource.error ? (
        <RegionError
          error={resource.error}
          message={t("pages.couldNotLoadYourAlerts", {
            defaultValue: "We couldn’t load your alerts.",
          })}
          retry={resource.reload}
          busy={resource.loading}
        />
      ) : empty ? (
        <PanelState
          kind="empty"
          icon="bell"
          title={t("pages.noAlertsYet", { defaultValue: "No alerts yet." })}
          description={t("pages.followAFullPackage", {
            defaultValue:
              "Follow a full package and we’ll email you when it reopens.",
          })}
        >
          <Link className="btn" data-variant="secondary" to="/games">
            {t("pages.exploreGames", { defaultValue: "Explore games" })}
          </Link>
        </PanelState>
      ) : (
        // The note above arrives with the list: a new card, not a moved
        // skeleton, so nothing shifts (CLS).
        <Card key={items ? "list" : "loading"} className="saved-card">
          <div className="saved-card-heading">
            <h2>
              {t("pages.yourAvailabilityAlerts", {
                defaultValue: "Your availability alerts",
              })}
            </h2>
            <small>
              {t("pages.alertsDonTReserveAPackageOrPrice", {
                defaultValue:
                  "Alerts don’t reserve a package or price. Up to 50 active.",
              })}
            </small>
          </div>
          {!items || !releases ? (
            <div className="saved-list" aria-busy="true">
              <p role="status" className="ui-visually-hidden">
                {t("availability:copy.loadingAvailabilityAlerts", {
                  defaultValue: "Loading availability alerts…",
                })}
              </p>
              {[0, 1, 2].map((row) => (
                <span
                  key={row}
                  className="skeleton saved-skeleton"
                  data-kind="alert"
                  aria-hidden="true"
                />
              ))}
            </div>
          ) : (
            <ul className="saved-list">
              {items.map((item) => (
                <SubscriptionCard
                  key={`${item.id}:${String(item.version)}`}
                  item={item}
                  release={releases.get(item.slug)}
                  approved={games.get(item.slug)?.art}
                  reload={resource.reload}
                  refocusRef={refocusRef}
                />
              ))}
            </ul>
          )}
          {(resource.data?.next || params.get("after")) && (
            <nav
              className="saved-pages"
              aria-label={t("pages.alertPages", {
                defaultValue: "Alert pages",
              })}
            >
              {params.get("after") && (
                <Link className="ui-link" to="/availability">
                  {t("pages.newestAvailabilityAlerts", {
                    defaultValue: "Newest availability alerts",
                  })}
                </Link>
              )}
              {resource.data?.next && (
                <Link
                  className="ui-link"
                  to={`/availability?after=${encodeURIComponent(resource.data.next)}`}
                >
                  {t("pages.nextAvailabilityAlerts", {
                    defaultValue: "Next availability alerts",
                  })}
                </Link>
              )}
            </nav>
          )}
        </Card>
      )}
    </div>
  );
}
