import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { sessionSchema } from "../identity/api";
import { sessionEventMatches } from "../identity/portal";
import { SwitchedNotice, useShownUser } from "../identity/shown-user";
import { useResource } from "../orders/resource";
import { Link } from "../portal-router";
import { maximumDisplay } from "../resale/market-price";
import { useRecoverFocus } from "../ui/recover-focus";
import { Icon, type IconName } from "../ui/icon";
import { Note } from "../ui/note";
import { Button } from "../ui/primitives";
import { Dialog } from "../ui/primitives/dialog";
import AccountAlerts, {
  type AlertCriteria,
  type AlertListing,
} from "./accounts";

/** One of the two cards under the list (GameAccounts board). */
export function MarketHelpCard({
  icon,
  title,
  text,
  children,
}: {
  icon: IconName;
  title: string;
  text: string;
  /** Its one action. */
  children: ReactNode;
}) {
  return (
    <section className="market-help-card">
      <div>
        <Icon name={icon} className="market-help-icon" />
        <div>
          <h2 className="game-h3">{title}</h2>
          <p>{text}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

/** "Get notified about accounts", beside the other card of the list. */
export function AccountAlertCard({
  slug,
  params,
  children,
}: {
  slug: string;
  /** The list's filters: the alert starts from what the person looks for. */
  params: URLSearchParams;
  /** The card beside it. */
  children?: ReactNode;
}) {
  const { t } = useI18n("availability");
  const alert = useAccountAlert();
  return (
    <>
      <div className="market-help">
        <MarketHelpCard
          icon="bell"
          title={t("resale:market.getNotifiedAboutAccounts", {
            defaultValue: "Get notified about accounts",
          })}
          text={t("accounts.weEmailYouWhenAMatchingAccount", {
            defaultValue: "We email you when a matching account is listed.",
          })}
        >
          <Button
            variant="secondary"
            aria-haspopup="dialog"
            onClick={alert.open}
          >
            {t("accounts.saveAccountAlert", {
              defaultValue: "Save account alert",
            })}
          </Button>
        </MarketHelpCard>
        {children}
      </div>
      {alert.saved && <AlertSaved note={alert.note} />}
      {alert.shown && (
        <AccountAlertDialog
          slug={slug}
          initial={{
            region: params.get("region") ?? "",
            rank: params.get("rank") ?? "",
            price: maximumDisplay(params.get("max_minor") ?? ""),
          }}
          alert={alert}
        />
      )}
    </>
  );
}

/** The dialog's state, and the note that takes the focus once it saved. */
export function useAccountAlert() {
  const [shown, setShown] = useState(false);
  const [saved, setSaved] = useState(false);
  const note = useRef<HTMLDivElement>(null);
  return {
    shown,
    saved,
    note,
    open: () => {
      setSaved(false);
      setShown(true);
    },
    close: () => {
      setShown(false);
    },
    done: () => {
      setShown(false);
      setSaved(true);
    },
  };
}

export function AlertSaved({
  note,
}: {
  note: RefObject<HTMLDivElement | null>;
}) {
  const { t, i18n } = useI18n("availability");
  return (
    <div ref={note} tabIndex={-1} className="market-alert-saved">
      <Note tone="success">
        <Trans
          i18n={i18n}
          t={t}
          i18nKey="availability:accounts.saved"
          defaults="Account alert saved. <manage>Manage your alerts</manage>"
          components={{ manage: <Link to="/availability" /> }}
        />
      </Note>
    </div>
  );
}

export function AccountAlertDialog({
  slug,
  listing,
  initial,
  alert,
}: {
  slug: string;
  /** For one reserved account; otherwise the alert follows filters. */
  listing?: AlertListing;
  initial?: AlertCriteria;
  alert: ReturnType<typeof useAccountAlert>;
}) {
  const { t } = useI18n("availability");
  // The tick is one person's consent: whoever signs in after them gets an
  // empty form, and nothing is sent in their name (#862).
  const { data, error, reload } = useResource("/auth/session", sessionSchema);
  const person = data?.user?.id;
  const [form, setForm] = useState({ person, number: 0 });
  if (data && form.person !== person)
    setForm({ person, number: form.number + (form.person ? 1 : 0) });
  // Kept while the session can't be read again.
  const switched = useShownUser("customer", form.person);
  // No form when it can't be read whose consent it takes.
  const unread = !!error && !form.person;
  const intro = useRef<HTMLParagraphElement>(null);
  useRecoverFocus(unread, () => intro.current);
  useEffect(() => {
    const changed = (event: Event) => {
      if (sessionEventMatches(event, "customer")) reload();
    };
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, [reload]);
  return (
    <Dialog
      className="market-dialog"
      size="md"
      title={t("accounts.accountAvailabilityAlerts", {
        defaultValue: "Account availability alerts",
      })}
      closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
      initialFocus="heading"
      returnFocus={alert.note}
      onCancel={alert.close}
    >
      <p ref={intro}>
        {listing
          ? t("accounts.weEmailYouIfThisAccountComesBack", {
              defaultValue:
                "We email you if this account comes back for sale. Alerts don’t reserve it or hold its price.",
            })
          : t("accounts.weEmailYouUpTo50", {
              defaultValue:
                "We email you when an account matching these filters is listed. Up to 50 alerts. Alerts don’t reserve accounts or prices.",
            })}
      </p>
      <SwitchedNotice refusal={switched} />
      {unread ? (
        <Note
          tone="danger"
          action={
            <Button variant="secondary" onClick={reload}>
              {t("resale:market.tryAccountsAgain", {
                defaultValue: "Try again",
              })}
            </Button>
          }
        >
          {t("resale:market.signInNotChecked", {
            defaultValue: "We couldn’t check whether you’re signed in.",
          })}
        </Note>
      ) : (
        <AccountAlerts
          key={form.number}
          slug={slug}
          listing={listing}
          initial={initial}
          saved={alert.done}
          cancel={
            <Button variant="text" onClick={alert.close}>
              {t("accounts.cancel", { defaultValue: "Cancel" })}
            </Button>
          }
        />
      )}
    </Dialog>
  );
}
