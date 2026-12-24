import { createTranslator, type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, type Location } from "../portal-router";
import { Action, ErrorNotice } from "../catalog/controls";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import { reconnectedEvent } from "../identity/portal";
import { reloadIfReachable } from "../ui/refresh-on-return";
import { listingSchema, offersSchema } from "../resale/model";
import { z } from "../validation";
import { denied } from "../support/chat-state";
import type { Submission } from "./model";

export const sellingProgressSchema = z.object({
  submission_state: z.string(),
  offer_state: z.string(),
  offer_id: z.string(),
  arrangement: z.string(),
  handover: z.object({
    state: z.string(),
    locked: z.boolean(),
    received_at: z.string().nullable(),
  }),
  listing_id: z.string(),
  listing_state: z.string(),
  payout_state: z.string(),
  blockers: z.array(z.string()),
});
export type SellingProgress = z.infer<typeof sellingProgressSchema>;
export function useSellingProgress(
  id: string,
  admin: boolean,
  revision: number,
) {
  const resource = useResource(
    `${admin ? "/admin" : ""}/submissions/${id}/selling-progress`,
    sellingProgressSchema,
  );
  const reload = resource.reload;
  const last = useRef(revision);
  useEffect(() => {
    if (last.current !== revision) {
      last.current = revision;
      reload();
    }
  }, [revision, reload]);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") reloadIfReachable(reload);
    };
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    window.addEventListener(reconnectedEvent, reload);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener(reconnectedEvent, reload);
    };
  }, [reload]);
  return resource;
}

/**
 * What was last read, while a later read fails: a missed background read must
 * not take a half-typed reason or a tick away. Lost access clears it.
 */
function useLast<T>(resource: { data: T | null; error: unknown }) {
  const [last, setLast] = useState<T | null>(null);
  const kept = denied(resource.error) ? null : (resource.data ?? last);
  if (kept !== last) setLast(kept);
  return kept;
}

/**
 * A sale's progress and proposals beside its record. Progress is read every
 * half minute: what it says changed is read again.
 */
export function useSale(
  row: Submission["submission"],
  admin: boolean,
  reload: () => void,
) {
  const progressRead = useSellingProgress(row.id, admin, row.version);
  const offersRead = useResource(
    `${admin ? "/admin" : ""}/submissions/${row.id}/offers`,
    offersSchema,
  );
  const progress = { ...progressRead, data: useLast(progressRead) },
    offers = { ...offersRead, data: useLast(offersRead) };
  const reloadProgress = progress.reload,
    reloadOffers = offers.reload;
  const seen = JSON.stringify([
    row.version,
    progress.data?.offer_id,
    progress.data?.offer_state,
    progress.data?.submission_state,
  ]);
  const last = useRef(seen);
  useEffect(() => {
    if (last.current === seen) return;
    const first = last.current.includes("null");
    last.current = seen;
    if (!first) reloadOffers();
  }, [seen, reloadOffers]);
  // The other side moved the sale on: the record is older than its progress.
  const moved = !!progress.data && progress.data.submission_state !== row.state;
  useEffect(() => {
    if (moved) reload();
  }, [moved, reload]);
  const refresh = useCallback(() => {
    reload();
    reloadProgress();
    reloadOffers();
  }, [reload, reloadProgress, reloadOffers]);
  return { progress, offers, refresh };
}

/** Where a sale stands, in the words of the canvas boards Submission and AdmSubmission. */
export type SaleStage =
  | "draft"
  | "review"
  | "changes"
  | "approved"
  | "open"
  | "declined"
  | "expired"
  | "preparing"
  | "live"
  | "reserved"
  | "paused"
  | "unavailable"
  | "sold"
  | "paid"
  | "rejected"
  | "withdrawn";

export function saleStage(
  state: Submission["submission"]["state"],
  progress: Pick<
    SellingProgress,
    "offer_state" | "listing_state" | "payout_state"
  >,
): SaleStage {
  switch (state) {
    case "draft":
      return "draft";
    case "submitted":
      return "review";
    case "needs_information":
      return "changes";
    case "rejected":
      return "rejected";
    case "withdrawn":
      return "withdrawn";
    case "approved_pending_terms":
      switch (progress.offer_state) {
        case "offered":
          return "open";
        case "declined":
          return "declined";
        case "expired":
          return "expired";
        default:
          return "approved";
      }
    case "accepted":
      switch (progress.listing_state) {
        case "published":
          return "live";
        case "reserved":
          return "reserved";
        case "withdrawn":
          return "paused";
        case "unavailable":
          return "unavailable";
        case "sold":
          return progress.payout_state === "confirmed" ? "paid" : "sold";
        default:
          return "preparing";
      }
  }
}

export const publicationBlocker = (
  code: string,
  admin: boolean,
  payoutState = "",
  t: Translator = createTranslator("en", undefined, "submissions"),
): { label: string; section: string } => {
  switch (code) {
    case "handover":
      return {
        label: t("sellingProgress.viewRequestedInformation", {
          defaultValue: "View requested information",
        }),
        section: "messages",
      };
    case "seller_payment":
      if (payoutState === "wallet_pending")
        return {
          label: t("sellingProgress.reviewSellerWalletProceeds", {
            defaultValue: "Review seller wallet proceeds",
          }),
          section: "payout",
        };
      if (payoutState === "recipient_pending")
        return {
          label: admin
            ? t("sellingProgress.reviewHistoricalSellerObligation", {
                defaultValue: "Review historical seller obligation",
              })
            : t("sellingProgress.reviewPayoutAgreement", {
                defaultValue: "Review payout agreement",
              }),
          section: "payout",
        };
      return {
        label: t("sellingProgress.completeTheAgreedSellerPayout", {
          defaultValue: "Complete the agreed seller payout",
        }),
        section: "payout",
      };
    case "listing":
      return {
        label: t("sellingProgress.prepareThePublicListing", {
          defaultValue: "Prepare the public listing",
        }),
        section: "listing",
      };
    case "listing_details":
      return {
        label: t("sellingProgress.completeListingDetails", {
          defaultValue: "Complete listing details",
        }),
        section: "details",
      };
    case "listing_price":
      return {
        label: t("sellingProgress.checkTheListingPriceAndCommissions", {
          defaultValue: "Check the listing price and commissions",
        }),
        section: "details",
      };
    case "listing_images":
      return {
        label: t("sellingProgress.addACardPictureAndListingMedia", {
          defaultValue: "Add a card picture and listing media",
        }),
        section: "images",
      };
    case "listing_terms":
      return {
        label: t("sellingProgress.completeBuyerTermsAndDeliveryTiming", {
          defaultValue: "Complete buyer terms and delivery timing",
        }),
        section: "terms",
      };
    case "game_unavailable":
      return {
        label: t("sellingProgress.enableAccountSalesForThisGame", {
          defaultValue: "Enable account sales for this game",
        }),
        section: "catalog",
      };
    default:
      return {
        label: t("sellingProgress.previewAndPublishTheSavedListing", {
          defaultValue: "Preview and publish the saved listing",
        }),
        section: "publication",
      };
  }
};

export function PrepareListing({
  offerID,
  submissionID,
}: {
  offerID: string;
  submissionID: string;
}) {
  const { t } = useI18n("submissions");
  const location: Location<unknown> = useLocation();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    lock = useRef(false),
    navigate = useNavigate();
  async function open() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const row = await post(
        `/admin/seller-offers/${offerID}/listing`,
        {},
        listingSchema,
      );
      void navigate(`/admin/accounts/${row.id}?section=details`, {
        state: {
          ...(typeof location.state === "object" && location.state !== null
            ? location.state
            : {}),
          submissionID,
          submissionSection:
            new URLSearchParams(location.search).get("section") ?? "overview",
        },
      });
    } catch (cause) {
      setError(cause);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <div>
      <ErrorNotice error={error} />
      <Action variant="primary" disabled={busy} onClick={() => void open()}>
        {t("sellingProgress.prepareListing", {
          defaultValue: "Prepare listing",
        })}
      </Action>
    </div>
  );
}

/** Readiness facts from seller selling progress or, for PLAYORA-created listings, the listing itself. */
export type ReadinessResource = {
  data: {
    blockers: string[];
    payout_state?: string | undefined;
    listing_id?: string | undefined;
    listing_state?: string | undefined;
  } | null;
  error: unknown;
  loading: boolean;
  reload: () => void;
};
