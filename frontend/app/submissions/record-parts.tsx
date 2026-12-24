import { useEffect, useRef } from "react";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import type { useResource } from "../orders/resource";
import { RegionError } from "../ui/feedback";
import { useLocation } from "../portal-router";
import { LocalTime } from "../ui/local-time";
import { Button } from "../ui/primitives";
import { roleLabel } from "../ui/role-label";
import { separator } from "../ui/separators";
import type { z } from "../validation";
import { submissionEventMessage } from "./event-message";
import { actionLabel, historySchema } from "./model";
import "./record-parts.css";

/**
 * Links from other pages, and from the next step, name one card. It is looked
 * for once the page has everything it shows.
 */
export function useSectionLink(ready = true) {
  const location = useLocation();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const section = new URLSearchParams(location.search).get("section") ?? "";
    // The first card is where the page starts anyway.
    if (!ready || ["", "overview", "details"].includes(section)) return;
    const frame = requestAnimationFrame(() => {
      const card = [
        ...(root.current?.querySelectorAll<HTMLElement>("[data-section]") ??
          []),
      ].find(
        (item) =>
          item.dataset.section ===
          (section === "handover" ? "messages" : section),
      );
      card?.focus({ preventScroll: true });
      card?.scrollIntoView({ block: "start" });
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [ready, location.key, location.search]);
  return root;
}

/** What happened, to the seller ("You …") or to staff ("Seller …"). */
function eventName(
  action: string,
  message: string,
  admin: boolean,
  t: Translator,
) {
  switch (action) {
    case "edited":
      return t("submissions:event.draftSaved", { defaultValue: "Draft saved" });
    case "reject":
      return admin
        ? actionLabel(action, t)
        : t("submissions:event.notAccepted", {
            defaultValue: "Submission not accepted",
          });
    case "approve_review":
      return t("submissions:event.reviewApproved", {
        defaultValue: "Review approved",
      });
    case "withdraw":
      return admin
        ? t("submissions:event.sellerWithdrew", {
            defaultValue: "Seller withdrew the submission",
          })
        : t("submissions:event.youWithdrew", {
            defaultValue: "You withdrew the submission",
          });
    case "offer_proposed":
      return t("submissions:event.proposalSent", {
        defaultValue: "Proposal sent",
      });
    case "offer_accept":
      return admin
        ? t("submissions:event.sellerAccepted", {
            defaultValue: "Seller accepted the proposal",
          })
        : t("submissions:event.youAccepted", {
            defaultValue: "You accepted the proposal",
          });
    case "offer_decline":
      return admin
        ? t("submissions:event.sellerDeclined", {
            defaultValue: "Seller declined the proposal",
          })
        : t("submissions:event.youDeclined", {
            defaultValue: "You declined the proposal",
          });
    case "offer_withdraw":
      return t("submissions:event.proposalWithdrawn", {
        defaultValue: "PLAYORA withdrew the proposal",
      });
    case "discount_requested":
      return t("submissions:event.discountRequested", {
        defaultValue: "Discount requested",
      });
    case "discount_withdraw":
      return admin
        ? t("submissions:event.sellerDiscountWithdrawn", {
            defaultValue: "Seller withdrew the discount request",
          })
        : t("submissions:event.discountWithdrawn", {
            defaultValue: "You withdrew the discount request",
          });
    case "discount_remove":
      return admin
        ? t("submissions:event.sellerDiscountRemoved", {
            defaultValue: "Seller removed the discount",
          })
        : t("submissions:event.discountRemoved", {
            defaultValue: "You removed the discount",
          });
    case "discount_approved":
      return t("submissions:event.discountApproved", {
        defaultValue: "Discount approved",
      });
    case "discount_rejectd":
      return t("submissions:event.discountNotApproved", {
        defaultValue: "Discount not approved",
      });
    case "seller_payout_confirmed":
      return t("submissions:event.payoutCredited", {
        defaultValue: "Payout credited",
      });
    case "seller_payout_updated":
      return message === walletCredited
        ? t("submissions:event.payoutCredited", {
            defaultValue: "Payout credited",
          })
        : t("submissions:event.payoutUpdated", {
            defaultValue: "Payout updated",
          });
    default:
      return actionLabel(action, t);
  }
}
/** The server's record of a wallet credit (payments/seller_payouts.go). */
export const walletCredited =
  "Staff approved your net seller proceeds. The credit is available in your wallet.";

/** A record's events, newest first, fifty at a time. */
export function HistoryPages({
  resource,
  after,
  setAfter,
  admin,
}: {
  resource: ReturnType<typeof useResource<z.infer<typeof historySchema>>>;
  after: number;
  setAfter: (after: number) => void;
  admin: boolean;
}) {
  const { t, i18n, locale } = useI18n("submissions");
  const events = resource.error ? undefined : resource.data?.events;
  const pager = (label: string, to: number) => (
    <Button
      variant="secondary"
      data-size="sm"
      onClick={() => {
        setAfter(to);
      }}
    >
      {label}
    </Button>
  );
  return (
    <>
      {!!resource.error && (
        <RegionError
          error={resource.error}
          message={t("workspace.activityUnavailable", {
            defaultValue: "We couldn’t load the activity.",
          })}
          retry={resource.reload}
          busy={resource.loading}
        />
      )}
      {events && (
        <ol className="submission-history">
          {events.toReversed().map((event) => {
            // The seller's rows are short; only a reason staff wrote is added.
            const reason = ["clarify", "reject"].includes(event.action);
            // A proposal's row names it; its terms are in the agreement card.
            const message =
              reason || (admin && !event.action.startsWith("offer_"))
                ? event.message.trim()
                : "";
            const actor = roleLabel(event.actor_role, t);
            return (
              <li key={event.version}>
                <span>{eventName(event.action, event.message, admin, t)}</span>
                <span className="submission-history-meta">
                  {message && (
                    <>
                      {reason && admin ? (
                        <Trans
                          i18n={i18n}
                          t={t}
                          i18nKey="resale:agreement.reasonGiven"
                          defaults="Reason given: <reason/>"
                          components={{ reason: <bdi>{message}</bdi> }}
                        />
                      ) : (
                        <bdi>
                          {submissionEventMessage(event.action, message, t)}
                        </bdi>
                      )}
                      {separator}
                    </>
                  )}
                  {admin && (
                    <>
                      {actor.charAt(0).toLocaleUpperCase(locale) +
                        actor.slice(1)}
                      {separator}
                    </>
                  )}
                  <LocalTime value={event.created_at} />
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {(after > 0 || resource.data?.events.length === 50) && (
        <div className="submission-history-pages">
          {after > 0 &&
            pager(
              t("recordParts.firstHistory", { defaultValue: "First history" }),
              0,
            )}
          {resource.data?.events.length === 50 &&
            pager(
              t("recordParts.laterHistory", { defaultValue: "Later history" }),
              resource.data.events.at(-1)?.version ?? 0,
            )}
        </div>
      )}
    </>
  );
}
