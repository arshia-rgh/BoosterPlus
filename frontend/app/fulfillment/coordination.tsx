import { useI18n } from "../i18n/provider";
import type { Location } from "../portal-router";
import { useState } from "react";
import { Link, useLocation } from "../portal-router";
import { sectionLocation } from "../ui/record-section";
import { Action, ErrorNotice } from "../catalog/controls";
import { APIError, post } from "../identity/api";
import { ClarityLink } from "../orders/clarity-link";
import { signInFormAction } from "../orders/order-clarity-shared";
import { conversationSchema } from "../support/model";
import { active, type Blocker, type Work } from "./model";

/** One click into the shared chat's form dialog, once the booster has said yes. */
function canRequestAccess(work: Work, blockers: readonly Blocker[]) {
  const payAccepted =
    work.pay_agreement_state === "accepted" || !!work.legacy_pay;
  const access = blockers.find(
    (blocker) => blocker.requirement === "game_access",
  );
  return (
    active(work) &&
    work.mode === "account" &&
    !!work.coordination_id &&
    payAccepted &&
    !!access &&
    access.state !== "form_sent"
  );
}

export default function Coordination({
  work,
  audience,
  reload,
  local = false,
  blockers = [],
}: {
  work: Work;
  audience: "account" | "admin" | "booster";
  reload: () => void;
  local?: boolean;
  blockers?: readonly Blocker[];
}) {
  const { t } = useI18n("fulfillment");
  const location: Location<unknown> = useLocation();
  const query = new URLSearchParams(location.search);
  query.set("section", "messages");
  query.set("channel", "coordination");
  query.delete("form");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  async function open() {
    setBusy(true);
    setError(null);
    try {
      await post(
        `/admin/fulfillment/${work.order_id}/conversation`,
        { version: work.version },
        conversationSchema,
      );
      reload();
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError && cause.status === 409) reload();
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="catalog-section">
      <h3>
        {t("coordination.sharedChatAndProof", {
          defaultValue: "Shared chat and proof",
        })}
      </h3>
      <p>
        {t("coordination.theCustomerTheAssignedBoosterAndPLAYORA", {
          defaultValue:
            "The customer, the assigned booster and PLAYORA support all read this chat. Sign-in details only go through a private form in it, never as a normal message.",
        })}
      </p>
      <ErrorNotice error={error} />
      {work.coordination_id ? (
        <>
          {!work.coordination_shared && (
            <p>
              {t("coordination.sharingWithTheBoosterIsPaused", {
                defaultValue: "Sharing with the booster is paused.",
              })}
            </p>
          )}
          <div className="catalog-actions">
            {/* Z1: navigation, so never the view's jade primary. */}
            <Link
              className="button compact secondary"
              state={location.state}
              preventScrollReset
              to={
                local
                  ? // Round 36: the customer's Messages is a path (03 §3.1).
                    sectionLocation(
                      location.pathname,
                      "?" + query.toString(),
                      "messages",
                    )
                  : `${audience === "account" ? "" : "/" + audience}/support/${work.coordination_id}`
              }
            >
              {t("coordination.openTheSharedChat", {
                defaultValue: "Open the shared chat",
              })}
            </Link>
            {audience === "admin" && canRequestAccess(work, blockers) && (
              <ClarityLink
                className="button compact secondary"
                action={signInFormAction(
                  work,
                  t("fulfillment:copy.requestAccountAccess", {
                    defaultValue: "Request account access",
                  }),
                )}
              />
            )}
          </div>
        </>
      ) : audience === "admin" && active(work) ? (
        <Action
          variant="secondary"
          disabled={busy}
          onClick={() => {
            void open();
          }}
        >
          {t("coordination.openTheSharedChat", {
            defaultValue: "Open the shared chat",
          })}
        </Action>
      ) : (
        <p>
          {t("coordination.thereSNoSharedChatForThisOrder", {
            defaultValue: "There's no shared chat for this order yet.",
          })}
        </p>
      )}
    </section>
  );
}
