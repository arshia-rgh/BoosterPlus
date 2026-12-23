import { createTranslator, type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { useEffect, useRef, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  type Location,
} from "../portal-router";
import { Action, ErrorNotice } from "../catalog/controls";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import { reconnectedEvent } from "../identity/portal";
import { reloadIfReachable } from "../ui/refresh-on-return";
import { listingSchema } from "../resale/model";
import { Loading } from "../ui/loading";
import { z } from "../validation";
import "./selling-progress.css";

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

function actorLabel(actor: string, t: Translator) {
  switch (actor) {
    case "You":
      return t("sellingProgress.actor.you", { defaultValue: "You" });
    case "Seller":
      return t("sellingProgress.actor.seller", { defaultValue: "Seller" });
    case "Owner":
      return t("sellingProgress.actor.owner", { defaultValue: "Owner" });
    case "Admin":
      return t("sellingProgress.actor.admin", { defaultValue: "Admin" });
    case "Buyer":
      return t("sellingProgress.actor.buyer", { defaultValue: "Buyer" });
    case "Buyers":
      return t("sellingProgress.actor.buyers", { defaultValue: "Buyers" });
    default:
      return actor;
  }
}

export const publicationBlocker = (
  code: string,
  admin: boolean,
  payoutState = "",
  t: Translator = createTranslator("en", undefined, "submissions"),
): { label: string; section: string; actor: string } => {
  switch (code) {
    case "handover":
      return {
        label: t("sellingProgress.viewRequestedInformation", {
          defaultValue: "View requested information",
        }),
        section: "messages",
        actor: admin ? "Seller" : "You",
      };
    case "seller_payment":
      if (payoutState === "wallet_pending")
        return {
          label: t("sellingProgress.reviewSellerWalletProceeds", {
            defaultValue: "Review seller wallet proceeds",
          }),
          section: "payout",
          actor: admin ? "Admin" : "PLAYORA",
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
          actor: admin ? "Seller" : "You",
        };
      return {
        label: t("sellingProgress.completeTheAgreedSellerPayout", {
          defaultValue: "Complete the agreed seller payout",
        }),
        section: "payout",
        actor: admin ? "Owner" : "PLAYORA",
      };
    case "listing":
      return {
        label: t("sellingProgress.prepareThePublicListing", {
          defaultValue: "Prepare the public listing",
        }),
        section: "listing",
        actor: admin ? "Admin" : "PLAYORA",
      };
    case "listing_details":
      return {
        label: t("sellingProgress.completeListingDetails", {
          defaultValue: "Complete listing details",
        }),
        section: "details",
        actor: admin ? "Admin" : "PLAYORA",
      };
    case "listing_price":
      return {
        label: t("sellingProgress.checkTheListingPriceAndCommissions", {
          defaultValue: "Check the listing price and commissions",
        }),
        section: "details",
        actor: admin ? "Admin" : "PLAYORA",
      };
    case "listing_images":
      return {
        label: t("sellingProgress.addAThumbnailAndListingMedia", {
          defaultValue: "Add a thumbnail and listing media",
        }),
        section: "images",
        actor: admin ? "Admin" : "PLAYORA",
      };
    case "listing_terms":
      return {
        label: t("sellingProgress.completeBuyerTermsAndDeliveryTiming", {
          defaultValue: "Complete buyer terms and delivery timing",
        }),
        section: "terms",
        actor: admin ? "Admin" : "PLAYORA",
      };
    case "game_unavailable":
      return {
        label: t("sellingProgress.enableAccountSalesForThisGame", {
          defaultValue: "Enable account sales for this game",
        }),
        section: "catalog",
        actor: admin ? "Admin" : "PLAYORA",
      };
    default:
      return {
        label: t("sellingProgress.previewAndPublishTheSavedListing", {
          defaultValue: "Preview and publish the saved listing",
        }),
        section: "publication",
        actor: admin ? "Admin" : "PLAYORA",
      };
  }
};

export function saleNextStep(
  p: SellingProgress,
  admin: boolean,
  owner: boolean,
  t: Translator = createTranslator("en", undefined, "submissions"),
) {
  const step = (
    title: string,
    body: string,
    section: string,
    label: string,
    actor: string,
    milestone: number,
  ) => ({ title, body, section, label, actor, milestone });
  if (["withdrawn", "rejected"].includes(p.submission_state))
    return step(
      t("sellingProgress.thisAccountSaleIsClosed", {
        defaultValue: "This account sale is closed",
      }),
      t("sellingProgress.yourAgreementAndMessagesRemainAvailable", {
        defaultValue: "Your agreement and messages remain available.",
      }),
      "messages",
      t("sellingProgress.viewMessages", { defaultValue: "View messages" }),
      admin ? "Admin" : "You",
      -1,
    );
  if (p.listing_state === "sold")
    return step(
      t("sellingProgress.yourAccountHasSold", {
        defaultValue: "Your account has sold",
      }),
      t("sellingProgress.followDeliveryAndThePayoutTimingIn", {
        defaultValue:
          "Follow delivery and the payout timing in your accepted agreement.",
      }),
      "payout",
      t("sellingProgress.viewPayout", { defaultValue: "View payout" }),
      admin ? "Owner" : "PLAYORA",
      4,
    );
  if (p.listing_state === "reserved")
    return step(
      t("sellingProgress.aBuyerIsCheckingOut", {
        defaultValue: "A buyer is checking out",
      }),
      t("sellingProgress.theAccountIsReservedWhileTheirPayment", {
        defaultValue: "The account is reserved while they pay.",
      }),
      "agreement",
      t("sellingProgress.viewSaleAgreement", {
        defaultValue: "View sale agreement",
      }),
      "Buyer",
      3,
    );
  if (p.listing_state === "published")
    return step(
      t("sellingProgress.liveInAccounts", { defaultValue: "Live in Accounts" }),
      t("sellingProgress.thePublishedListingIsAvailableForBuyers", {
        defaultValue: "Buyers can find and buy it now.",
      }),
      "listing",
      t("sellingProgress.viewListing", { defaultValue: "View listing" }),
      "Buyers",
      3,
    );
  if (p.listing_state === "unavailable")
    return step(
      t("sellingProgress.listingPausedWithThisGame", {
        defaultValue: "Listing paused for this game",
      }),
      t("sellingProgress.theListingIsPublishedButAccountSales", {
        defaultValue:
          "The listing is still published, but account sales for this game are unavailable right now.",
      }),
      admin ? "catalog" : "messages",
      admin
        ? t("sellingProgress.openGameSettings", {
            defaultValue: "Open game settings",
          })
        : t("sellingProgress.contactSupport", {
            defaultValue: "Contact support",
          }),
      admin ? "Admin" : "PLAYORA",
      3,
    );
  if (["draft", "needs_information"].includes(p.submission_state))
    return step(
      p.submission_state === "draft"
        ? t("sellingProgress.completeYourAccountDetails", {
            defaultValue: "Complete your account details",
          })
        : t("sellingProgress.updateTheRequestedDetails", {
            defaultValue: "Update the requested details",
          }),
      admin
        ? t("sellingProgress.theSellerNeedsToFinishTheDetails", {
            defaultValue:
              "The seller needs to finish the details before review.",
          })
        : p.submission_state === "draft"
          ? t("sellingProgress.finishYourDetailsProfileScreenshotAndSkins", {
              defaultValue:
                "Finish your details, profile screenshot and skins video, then submit them for review.",
            })
          : t("sellingProgress.updateYourAccountDetailsPhotosOrVideo", {
              defaultValue:
                "Update your account details, photos or video, then send them back to PLAYORA.",
            }),
      "details",
      admin
        ? t("sellingProgress.viewAccountDetails", {
            defaultValue: "View account details",
          })
        : p.submission_state === "draft"
          ? t("sellingProgress.continueSelling", {
              defaultValue: "Continue selling",
            })
          : t("sellingProgress.editAndResubmit", {
              defaultValue: "Edit and resubmit",
            }),
      admin ? "Seller" : "You",
      0,
    );
  if (p.submission_state === "submitted")
    return step(
      admin
        ? t("sellingProgress.reviewThisAccount", {
            defaultValue: "Review this account",
          })
        : t("sellingProgress.yourAccountIsInReview", {
            defaultValue: "Your account is in review",
          }),
      admin
        ? t("sellingProgress.checkTheDetailsAndLeaveTheSeller", {
            defaultValue:
              "Check the details and leave the seller a clear decision.",
          })
        : t("sellingProgress.nothingElseToDoNowWeLlSend", {
            defaultValue:
              "Nothing else to do now. We’ll send a proposal or ask for more details here.",
          }),
      admin ? "details" : "messages",
      admin
        ? t("sellingProgress.reviewAccountDetails", {
            defaultValue: "Review account details",
          })
        : t("sellingProgress.messageTheTeam", {
            defaultValue: "Message the team",
          }),
      admin ? "You" : "PLAYORA",
      0,
    );
  if (p.offer_state !== "accepted") {
    if (p.offer_state === "offered")
      return step(
        admin
          ? t("sellingProgress.waitingForTheSeller", {
              defaultValue: "Waiting for the seller",
            })
          : t("sellingProgress.reviewYourSaleProposal", {
              defaultValue: "Review your sale proposal",
            }),
        admin
          ? t("sellingProgress.theSellerMustAcceptTheExactAmount", {
              defaultValue:
                "The seller must accept the exact amount and terms.",
            })
          : t("sellingProgress.checkYourNetPayoutAndPaymentTiming", {
              defaultValue:
                "Check your net payout and payment timing before accepting.",
            }),
        "agreement",
        t("sellingProgress.reviewSaleProposal", {
          defaultValue: "Review sale proposal",
        }),
        admin ? "Seller" : "You",
        1,
      );
    return step(
      p.offer_state === "expired"
        ? t("sellingProgress.theProposalHasExpired", {
            defaultValue: "The proposal has expired",
          })
        : admin
          ? t("sellingProgress.prepareASaleProposal", {
              defaultValue: "Prepare a sale proposal",
            })
          : t("sellingProgress.yourAccountReviewIsApproved", {
              defaultValue: "Your account review is approved",
            }),
      admin
        ? t("sellingProgress.setTheNetUSDWalletProceedsAnd", {
            defaultValue: "Set the net USD wallet proceeds and terms.",
          })
        : t("sellingProgress.pLAYORAWillSendTheExactPayoutAnd", {
            defaultValue:
              "PLAYORA will send the exact payout and terms for you to accept.",
          }),
      "agreement",
      admin
        ? t("sellingProgress.prepareSaleProposal", {
            defaultValue: "Prepare sale proposal",
          })
        : t("sellingProgress.viewSaleAgreement", {
            defaultValue: "View sale agreement",
          }),
      admin ? "You" : "PLAYORA",
      1,
    );
  }
  if (admin && !p.listing_id)
    return step(
      t("sellingProgress.prepareThePublicListing", {
        defaultValue: "Prepare the public listing",
      }),
      t("sellingProgress.theSellerAcceptedTheProposalCreateThe", {
        defaultValue:
          "The seller accepted the proposal. Create the listing while any remaining prerequisites are completed.",
      }),
      "listing",
      t("sellingProgress.prepareListing", { defaultValue: "Prepare listing" }),
      "You",
      2,
    );
  if (
    p.blockers.includes("seller_payment") &&
    p.payout_state === "wallet_pending"
  ) {
    return step(
      t("sellingProgress.sellerProceedsAwaitApproval", {
        defaultValue: "Seller proceeds await approval",
      }),
      t("sellingProgress.onceTheAcceptedHandoverConditionsAreMet", {
        defaultValue:
          "Once the accepted handover conditions are met, staff credit the seller’s USD wallet before publication.",
      }),
      "payout",
      t("sellingProgress.reviewSellerProceeds", {
        defaultValue: "Review seller proceeds",
      }),
      admin ? "You" : "PLAYORA",
      2,
    );
  }
  if (
    admin &&
    p.blockers.includes("seller_payment") &&
    p.payout_state === "recipient_pending"
  )
    return step(
      t("sellingProgress.reviewTheHistoricalSellerObligation", {
        defaultValue: "Review the historical seller obligation",
      }),
      t("sellingProgress.reviewTheAcceptedAmountAndAnyProposed", {
        defaultValue:
          "Review the accepted amount and any proposed wallet conversion.",
      }),
      "payout",
      t("sellingProgress.viewSellerPayout", {
        defaultValue: "View seller payout",
      }),
      "Seller",
      2,
    );
  if (
    !admin &&
    p.blockers.includes("seller_payment") &&
    p.payout_state === "recipient_pending"
  )
    return step(
      t("sellingProgress.reviewYourPayoutAgreement", {
        defaultValue: "Review your payout agreement",
      }),
      t("sellingProgress.reviewTheAcceptedAmountAndAnyProposed2", {
        defaultValue:
          "Review the accepted amount and any proposed wallet credit in Payout.",
      }),
      "payout",
      t("sellingProgress.reviewPayoutAgreement", {
        defaultValue: "Review payout agreement",
      }),
      "You",
      2,
    );
  if (admin && p.blockers.includes("seller_payment"))
    return step(
      t("sellingProgress.sellerPayoutIsNeededBeforePublication", {
        defaultValue: "Seller payout is needed before publication",
      }),
      owner
        ? t("sellingProgress.followTheAgreedPayoutConditionsAndRecord", {
            defaultValue:
              "Follow the agreed payout conditions and record the completed transfer.",
          })
        : t("sellingProgress.theOwnerMustCompleteAndRecordThe", {
            defaultValue:
              "The owner must complete and record the agreed seller payout.",
          }),
      "payout",
      t("sellingProgress.viewSellerPayout", {
        defaultValue: "View seller payout",
      }),
      owner ? "You" : "Owner",
      2,
    );
  return step(
    admin
      ? t("sellingProgress.finishAndPublishTheListing", {
          defaultValue: "Finish and publish the listing",
        })
      : p.listing_state === "withdrawn"
        ? t("sellingProgress.yourListingIsPaused", {
            defaultValue: "Your listing is paused",
          })
        : t("sellingProgress.pLAYORAIsPreparingYourListing", {
            defaultValue: "PLAYORA is preparing your listing",
          }),
    admin
      ? t("sellingProgress.completeTheItemsBelowPreviewTheSaved", {
          defaultValue:
            "Complete the items below, preview the saved listing and publish.",
        })
      : t("sellingProgress.yourAgreementIsAcceptedPLAYORAIsCompleting", {
          defaultValue:
            "Your agreement is accepted. PLAYORA is completing the listing checks below.",
        }),
    admin ? "listing" : "messages",
    admin
      ? t("sellingProgress.continueListing", {
          defaultValue: "Continue listing",
        })
      : t("sellingProgress.messageTheTeam", {
          defaultValue: "Message the team",
        }),
    admin ? "You" : "PLAYORA",
    2,
  );
}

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

export function SaleProgress({
  id,
  admin,
  owner,
  resource,
  edit,
}: {
  id: string;
  admin: boolean;
  owner: boolean;
  resource: ReturnType<typeof useSellingProgress>;
  edit?: (() => void) | undefined;
}) {
  const { t } = useI18n("submissions");
  const location: Location<unknown> = useLocation();
  const listingContext = {
    ...(typeof location.state === "object" && location.state !== null
      ? location.state
      : {}),
    submissionID: id,
    submissionSection: "overview",
  };
  if (resource.error)
    return (
      <section className="sale-progress sale-progress-error">
        <h2 className="section-heading">
          {t("sellingProgress.saleProgressUnavailable", {
            defaultValue: "Sale progress unavailable",
          })}
        </h2>
        <ErrorNotice
          error={resource.error}
          message={t("sellingProgress.nextStepUnavailable", {
            defaultValue:
              "We could not check the next step. Your saved account details are unchanged.",
          })}
        />
        <Action onClick={resource.reload}>
          {t("sellingProgress.retrySaleProgress", {
            defaultValue: "Retry sale progress",
          })}
        </Action>
      </section>
    );
  if (!resource.data)
    return (
      <Loading
        compact
        label={t("sellingProgress.loadingAccountSaleProgress", {
          defaultValue: "Loading account sale progress",
        })}
      />
    );
  const p = resource.data,
    next = saleNextStep(p, admin, owner, t);
  const destination = (section: string) =>
    section === "listing"
      ? admin
        ? `/admin/accounts/${p.listing_id}?section=details`
        : `/accounts/${p.listing_id}`
      : section === "catalog"
        ? "/admin/catalog"
        : `?section=${section}`;
  const blockers = [...new Set(p.blockers)].filter(
    (code) => code !== "handover",
  );
  return (
    <section
      className="sale-progress"
      aria-label={t("sellingProgress.accountSaleProgress", {
        defaultValue: "Account sale progress",
      })}
      aria-busy={resource.loading}
    >
      {next.milestone >= 0 && (
        <ol
          className="sale-milestones"
          aria-label={t("sellingProgress.saleStages", {
            defaultValue: "Sale stages",
          })}
        >
          {[
            t("sellingProgress.accountReview", {
              defaultValue: "Account review",
            }),
            t("sellingProgress.saleAgreement", {
              defaultValue: "Sale agreement",
            }),
            t("sellingProgress.prepareListing", {
              defaultValue: "Prepare listing",
            }),
            t("sellingProgress.liveForSale", { defaultValue: "Live for sale" }),
          ].map((label, index) => (
            <li
              key={index}
              aria-current={
                index === Math.min(next.milestone, 3) ? "step" : undefined
              }
              data-complete={index < next.milestone}
            >
              <span aria-hidden="true">
                {index < next.milestone ? "✓" : index + 1}
              </span>
              {label}
            </li>
          ))}
        </ol>
      )}
      <div className="sale-next">
        <p className="eyebrow">
          {t("sellingProgress.nextActor", {
            defaultValue: "Next step · {{actor}}",
            actor: actorLabel(next.actor, t),
          })}
        </p>
        <h2 className="section-heading">{next.title}</h2>
        <p>{next.body}</p>
        {/* Round 11 (J2): the next step's action is not offered on an admin
            phone (the hiding rule is the admin shell's, so sellers keep it). */}
        <span data-edit-entry>
          {edit && next.section === "details" ? (
            <Action variant="primary" onClick={edit}>
              {next.label}
            </Action>
          ) : next.section === "listing" && admin && !p.listing_id ? (
            <PrepareListing offerID={p.offer_id} submissionID={id} />
          ) : (
            <Link
              className={
                !admin && next.actor !== "You"
                  ? "context-back"
                  : "button compact"
              }
              to={destination(next.section)}
              state={
                next.section === "listing" ? listingContext : location.state
              }
              preventScrollReset
            >
              {next.label}
            </Link>
          )}
        </span>
      </div>
      {p.offer_state === "accepted" && blockers.length > 0 && (
        <div className="sale-blockers">
          <h3 className="subsection-heading">
            {t("sellingProgress.beforeThisAccountCanGoLive", {
              defaultValue: "Before this account can go live",
            })}
          </h3>
          <ul>
            {blockers.map((code) => {
              const item = publicationBlocker(code, admin, p.payout_state, t);
              const listingSection =
                code.startsWith("listing_") || code === "publication";
              const href = listingSection
                ? `/admin/accounts/${p.listing_id}?section=${item.section}`
                : destination(item.section);
              const actionable =
                code === "handover"
                  ? !admin
                  : code === "seller_payment" &&
                      p.payout_state === "recipient_pending" &&
                      !admin
                    ? true
                    : admin &&
                      code !== "listing" &&
                      (code !== "seller_payment" ||
                        owner ||
                        p.payout_state === "wallet_pending");
              return (
                <li key={code}>
                  <span>
                    {actionable ? (
                      <Link
                        to={href}
                        state={listingSection ? listingContext : location.state}
                        preventScrollReset
                      >
                        {item.label}
                      </Link>
                    ) : (
                      item.label
                    )}
                  </span>
                  <small>{actorLabel(item.actor, t)}</small>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {admin && (
        <button
          type="button"
          className="sale-refresh btn"
          data-variant="quiet"
          disabled={resource.loading}
          onClick={resource.reload}
        >
          {t("sellingProgress.refreshSaleProgress", {
            defaultValue: "Refresh sale progress",
          })}
        </button>
      )}
    </section>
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
export function ListingReadiness({
  resource,
  submissionID,
  dirty,
  reviewed,
  preview,
  owned = false,
}: {
  resource: ReadinessResource;
  submissionID: string;
  dirty: boolean;
  reviewed: boolean;
  preview: boolean;
  /** PLAYORA-created listings upload their own images. */
  owned?: boolean;
}) {
  const { t } = useI18n("submissions");
  const location: Location<unknown> = useLocation();
  if (resource.error)
    return (
      <section className="sale-progress sale-progress-error">
        <h2 className="section-heading">
          {t("sellingProgress.publicationStatusUnavailable", {
            defaultValue: "Publication status unavailable",
          })}
        </h2>
        <ErrorNotice error={resource.error} />
        <Action onClick={resource.reload}>
          {t("sellingProgress.retryPublicationStatus", {
            defaultValue: "Retry publication status",
          })}
        </Action>
      </section>
    );
  if (!resource.data)
    return (
      <Loading
        compact
        label={t("sellingProgress.checkingPublicationRequirements", {
          defaultValue: "Checking publication requirements",
        })}
      />
    );
  const external = [...new Set(resource.data.blockers)].filter(
    (code) => code !== "publication" && code !== "listing",
  );
  return (
    <section
      className="sale-progress"
      aria-label={t("sellingProgress.publicationRequirements", {
        defaultValue: "Publication requirements",
      })}
    >
      <div className="sale-blockers">
        <h2 className="section-heading">
          {t("sellingProgress.beforePublishing", {
            defaultValue: "Before publishing",
          })}
        </h2>
        <ul>
          {external.map((code) => {
            const b = publicationBlocker(
              code,
              true,
              resource.data?.payout_state,
              t,
            );
            return (
              <li key={code}>
                <Link
                  state={
                    code.startsWith("listing_")
                      ? location.state
                      : {
                          ...(typeof location.state === "object" &&
                          location.state !== null
                            ? location.state
                            : {}),
                          inventoryID: resource.data?.listing_id,
                          inventorySection: "publication",
                        }
                  }
                  preventScrollReset
                  to={
                    code.startsWith("listing_")
                      ? `?section=${b.section}`
                      : code === "game_unavailable"
                        ? "/admin/catalog"
                        : `/admin/submissions/${submissionID}?section=${b.section}`
                  }
                >
                  {owned && code === "listing_images"
                    ? t("sellingProgress.addAThumbnailAndListingMedia", {
                        defaultValue: "Add a thumbnail and listing media",
                      })
                    : b.label}
                </Link>
                <small>
                  {dirty && code.startsWith("listing_")
                    ? t("sellingProgress.savedDraft", {
                        defaultValue: "Saved draft",
                      })
                    : actorLabel(b.actor, t)}
                </small>
              </li>
            );
          })}
          <li>
            <span>
              {dirty
                ? t("sellingProgress.saveYourListingChanges", {
                    defaultValue: "Save your listing changes",
                  })
                : t("sellingProgress.listingChangesSaved", {
                    defaultValue: "Listing changes saved",
                  })}
            </span>
            <small>
              {dirty
                ? t("sellingProgress.toDo", { defaultValue: "To do" })
                : t("sellingProgress.done", { defaultValue: "Done" })}
            </small>
          </li>
          <li>
            <span>
              {t("sellingProgress.previewTheSavedListing", {
                defaultValue: "Preview the saved listing",
              })}
            </span>
            <small>
              {preview && !dirty
                ? t("sellingProgress.done", { defaultValue: "Done" })
                : t("sellingProgress.toDo", { defaultValue: "To do" })}
            </small>
          </li>
          <li>
            <span>
              {t("sellingProgress.confirmThePublicContentAndImages", {
                defaultValue: "Confirm the public content and images",
              })}
            </span>
            <small>
              {reviewed && !dirty
                ? t("sellingProgress.done", { defaultValue: "Done" })
                : t("sellingProgress.toDo", { defaultValue: "To do" })}
            </small>
          </li>
        </ul>
        {external.length === 0 && !dirty && preview && reviewed && (
          <p>
            {t("sellingProgress.readyForYourFinalPublicationCheck", {
              defaultValue: "Ready for your final publication check.",
            })}
          </p>
        )}
        <p>
          {t("sellingProgress.onlyPublishedListingsAppearInAccountsSaving", {
            defaultValue:
              "Only published listings appear in Accounts. Saving a draft keeps it private.",
          })}
        </p>
      </div>
    </section>
  );
}
