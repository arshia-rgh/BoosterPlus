import { useId, type ReactNode } from "react";
import { Trans } from "react-i18next";
import { CardHead, Pill } from "../admin/staff-page";
import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import { useResource } from "../orders/resource";
import { transfersSchema } from "../payments/cases-model";
import { CreditFundingPanel } from "../payments/credit-funding";
import { financeViewPath } from "../payments/finance-views";
import { Link, useLocation, type Location } from "../portal-router";
import { Line, payoutMinor, useAmounts } from "../resale/agreement-parts";
import type { Offer } from "../resale/model";
import { PhoneEditNote } from "../ui/editor-lock";
import { RegionError } from "../ui/feedback";
import type { ListTone } from "../ui/list-rows";
import { Loading } from "../ui/loading";
import { LocalTime } from "../ui/local-time";
import { submissionTone } from "./admin-list";
import { stageLabel, stateLabel, type Submission } from "./model";
import {
  PrepareListing,
  publicationBlocker,
  type SaleStage,
  type SellingProgress,
} from "./selling-progress";

/** Where the sale stands, in the staff words of the canvas AdmSubmission. */
export function staffStatus(
  state: Submission["submission"]["state"],
  stage: SaleStage | null,
  t: Translator,
): { label: string; tone: ListTone } {
  switch (stage) {
    case "approved":
    case "declined":
      return { label: stateLabel(state, t), tone: "action" };
    case "open":
      return {
        label: t("submissions:event.proposalSent", {
          defaultValue: "Proposal sent",
        }),
        tone: "working",
      };
    case "expired":
      return {
        label: t("submissions:sale.proposalExpired", {
          defaultValue: "Proposal expired",
        }),
        tone: "closed",
      };
    case "live":
      return { label: stageLabel("listed", t), tone: "done" };
    case "reserved":
      return {
        label: t("submissions:sale.reserved", { defaultValue: "Reserved" }),
        tone: "working",
      };
    case "paused":
    case "unavailable":
      return {
        label: t("submissions:sale.paused", { defaultValue: "Paused" }),
        tone: "closed",
      };
    case "sold":
      return { label: stageLabel("sold", t), tone: "closed" };
    case "paid":
      return {
        label: t("submissions:adminRecord.sellerPaid", {
          defaultValue: "Seller paid",
        }),
        tone: "done",
      };
    default:
      return { label: stateLabel(state, t), tone: submissionTone(state) };
  }
}

/** Staff act next (Next step), or someone else does (Right now). */
const staffAct: readonly SaleStage[] = [
  "approved",
  "declined",
  "expired",
  "preparing",
];

function stepText(
  stage: SaleStage,
  progress: SellingProgress,
  owner: boolean,
  t: Translator,
): [title: string, body: string] {
  const newProposal = t("submissions:adminRecord.sendANewProposal", {
    defaultValue: "Send a new proposal",
  });
  const closed = t("submissions:sellingProgress.thisAccountSaleIsClosed", {
    defaultValue: "This account sale is closed",
  });
  switch (stage) {
    case "draft":
    case "review":
    case "changes":
      return [
        t("submissions:sellingProgress.waitingForTheSeller", {
          defaultValue: "Waiting for the seller",
        }),
        t("submissions:sellingProgress.theSellerNeedsToFinishTheDetails", {
          defaultValue: "The seller needs to finish the details before review.",
        }),
      ];
    case "approved":
      return [
        t("submissions:sellingProgress.prepareASaleProposal", {
          defaultValue: "Prepare a sale proposal",
        }),
        t("submissions:sellingProgress.setTheNetUSDWalletProceedsAnd", {
          defaultValue: "Set the net USD wallet proceeds and terms.",
        }),
      ];
    // The body names the date of what ended the last one.
    case "declined":
    case "expired":
      return [newProposal, ""];
    case "open":
      return [
        t("submissions:sellingProgress.waitingForTheSeller", {
          defaultValue: "Waiting for the seller",
        }),
        t("submissions:sellingProgress.theSellerMustAcceptTheExactAmount", {
          defaultValue: "The seller must accept the exact amount and terms.",
        }),
      ];
    case "preparing":
      if (!progress.listing_id)
        return [
          t("submissions:sellingProgress.prepareThePublicListing", {
            defaultValue: "Prepare the public listing",
          }),
          t(
            "submissions:sellingProgress.theSellerAcceptedTheProposalCreateThe",
            {
              defaultValue:
                "The seller accepted the proposal. Create the listing while any remaining prerequisites are completed.",
            },
          ),
        ];
      if (progress.blockers.includes("seller_payment"))
        return progress.payout_state === "wallet_pending"
          ? [
              t("submissions:sellingProgress.sellerProceedsAwaitApproval", {
                defaultValue: "Seller proceeds await approval",
              }),
              t(
                "submissions:sellingProgress.onceTheAcceptedHandoverConditionsAreMet",
                {
                  defaultValue:
                    "Once the accepted handover conditions are met, staff credit the seller’s USD wallet before publication.",
                },
              ),
            ]
          : progress.payout_state === "recipient_pending"
            ? [
                t(
                  "submissions:sellingProgress.reviewTheHistoricalSellerObligation",
                  { defaultValue: "Review the historical seller obligation" },
                ),
                t(
                  "submissions:sellingProgress.reviewTheAcceptedAmountAndAnyProposed",
                  {
                    defaultValue:
                      "Review the accepted amount and any proposed wallet conversion.",
                  },
                ),
              ]
            : [
                t(
                  "submissions:sellingProgress.sellerPayoutIsNeededBeforePublication",
                  {
                    defaultValue: "Seller payout is needed before publication",
                  },
                ),
                owner
                  ? t(
                      "submissions:sellingProgress.followTheAgreedPayoutConditionsAndRecord",
                      {
                        defaultValue:
                          "Follow the agreed payout conditions and record the completed transfer.",
                      },
                    )
                  : t(
                      "submissions:sellingProgress.theOwnerMustCompleteAndRecordThe",
                      {
                        defaultValue:
                          "The owner must complete and record the agreed seller payout.",
                      },
                    ),
              ];
      return [
        t("submissions:sellingProgress.finishAndPublishTheListing", {
          defaultValue: "Finish and publish the listing",
        }),
        t("submissions:sellingProgress.completeTheItemsBelowPreviewTheSaved", {
          defaultValue:
            "Complete the items below, preview the saved listing and publish.",
        }),
      ];
    case "live":
      return [
        t("submissions:sellingProgress.liveInAccounts", {
          defaultValue: "Live in Accounts",
        }),
        t(
          "submissions:sellingProgress.thePublishedListingIsAvailableForBuyers",
          { defaultValue: "Buyers can find and buy it now." },
        ),
      ];
    case "reserved":
      return [
        t("submissions:sellingProgress.aBuyerIsCheckingOut", {
          defaultValue: "A buyer is checking out",
        }),
        t("submissions:sellingProgress.theAccountIsReservedWhileTheirPayment", {
          defaultValue: "The account is reserved while they pay.",
        }),
      ];
    case "paused":
      return [
        t("submissions:adminRecord.listingIsPaused", {
          defaultValue: "This listing is paused",
        }),
        t("submissions:sellerRecord.buyersCannotSeeIt", {
          defaultValue: "Buyers can’t see it right now.",
        }),
      ];
    case "unavailable":
      return [
        t("submissions:sellingProgress.listingPausedWithThisGame", {
          defaultValue: "Listing paused for this game",
        }),
        t("submissions:sellingProgress.theListingIsPublishedButAccountSales", {
          defaultValue:
            "The listing is still published, but account sales for this game are unavailable right now.",
        }),
      ];
    case "sold":
      return [
        t("submissions:adminRecord.accountHasSold", {
          defaultValue: "This account has sold",
        }),
        t("submissions:adminRecord.followDelivery", {
          defaultValue:
            "Follow delivery and the payout timing in the accepted agreement.",
        }),
      ];
    case "paid":
      return [
        t("submissions:adminRecord.sellerHasBeenPaid", {
          defaultValue: "The seller has been paid",
        }),
        t("submissions:adminRecord.nothingElseToDo", {
          defaultValue: "Nothing else to do.",
        }),
      ];
    case "rejected":
    case "withdrawn":
      return [closed, ""];
  }
}

/** What happens now, in place of the review decision once it is made. */
export function StaffNextStep({
  value,
  stage,
  progress,
  last,
  owner,
  canPropose,
  children,
}: {
  value: Submission;
  stage: SaleStage;
  progress: SellingProgress;
  /** The last proposal, for the date that ended it. */
  last: Offer | undefined;
  owner: boolean;
  canPropose: boolean;
  children?: ReactNode;
}) {
  const { t, i18n } = useI18n("submissions");
  const location: Location<unknown> = useLocation();
  const heading = useId();
  const context = {
    ...(typeof location.state === "object" && location.state !== null
      ? location.state
      : {}),
    submissionID: value.submission.id,
    submissionSection: "overview",
  };
  const [title, body] = stepText(stage, progress, owner, t);
  const closed = stage === "rejected" || stage === "withdrawn";
  const ended =
    stage === "expired"
      ? last?.expires_at
      : stage === "declined"
        ? last?.ended_at
        : undefined;
  const paying =
    stage === "preparing" &&
    !!progress.listing_id &&
    progress.blockers.includes("seller_payment");
  const blockers =
    stage === "preparing"
      ? [...new Set(progress.blockers)].filter(
          (code) => code !== "handover" && code !== "listing",
        )
      : [];
  const listing = (section: string) =>
    `/admin/accounts/${progress.listing_id}?section=${section}`;
  const link = (
    to: string,
    label: string,
    variant: "primary" | "secondary",
    state: unknown = location.state,
  ) => (
    <Link className="btn" data-variant={variant} to={to} state={state}>
      {label}
    </Link>
  );
  return (
    <section
      className="ui-card submission-next"
      data-raised="true"
      data-section="overview"
      aria-labelledby={heading}
      tabIndex={-1}
    >
      {!closed && (
        <p className="staff-small staff-subtle">
          {staffAct.includes(stage)
            ? t("sellerRecord.nextStep", { defaultValue: "Next step" })
            : t("sellerRecord.rightNow", { defaultValue: "Right now" })}
        </p>
      )}
      <div className="submission-next-text">
        <h2 id={heading} className="staff-h3">
          {title}
        </h2>
        {body && <p className="staff-small staff-muted">{body}</p>}
        {ended && (
          <p className="staff-small staff-muted">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey={
                stage === "expired"
                  ? "adminRecord.lastExpiredOn"
                  : "adminRecord.lastDeclinedOn"
              }
              defaults={
                stage === "expired"
                  ? "The last proposal expired on <date/>."
                  : "The seller declined the last proposal on <date/>."
              }
              components={{ date: <LocalTime value={ended} style="date" /> }}
            />
          </p>
        )}
        {closed && (
          <p className="staff-small staff-muted">
            {stage === "withdrawn" ? (
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="adminRecord.sellerWithdrewOn"
                defaults="The seller withdrew it on <date/>. The messages remain available."
                components={{
                  date: (
                    <LocalTime
                      value={value.submission.updated_at}
                      style="date"
                    />
                  ),
                }}
              />
            ) : (
              <>
                {value.note.trim() && (
                  <>
                    <Trans
                      i18n={i18n}
                      t={t}
                      i18nKey="resale:agreement.reasonGiven"
                      defaults="Reason given: <reason/>"
                      components={{ reason: <bdi>{value.note}</bdi> }}
                    />
                    <br />
                  </>
                )}
                {t("adminRecord.messagesRemain", {
                  defaultValue: "The messages remain available.",
                })}
              </>
            )}
          </p>
        )}
      </div>
      {canPropose && (
        <>
          <PhoneEditNote />
          <div data-edit-entry>
            {link(
              "?section=agreement",
              t("sellingProgress.prepareSaleProposal", {
                defaultValue: "Prepare sale proposal",
              }),
              "secondary",
            )}
          </div>
        </>
      )}
      {stage === "preparing" && (
        <div data-edit-entry>
          {!progress.listing_id ? (
            <PrepareListing
              offerID={progress.offer_id}
              submissionID={value.submission.id}
            />
          ) : paying ? (
            link(financeViewPath("payouts"), reviewEarnings(t), "primary")
          ) : (
            link(
              listing("details"),
              t("sellingProgress.continueListing", {
                defaultValue: "Continue listing",
              }),
              "primary",
              context,
            )
          )}
        </div>
      )}
      {(stage === "live" || stage === "paused") &&
        link(
          listing("details"),
          t("sellingProgress.viewListing", { defaultValue: "View listing" }),
          "secondary",
          context,
        )}
      {stage === "unavailable" &&
        link(
          "/admin/catalog",
          t("sellingProgress.openGameSettings", {
            defaultValue: "Open game settings",
          }),
          "secondary",
        )}
      {blockers.length > 0 && (
        <div className="submission-checks">
          <h3 className="staff-label">
            {t("sellingProgress.beforeThisAccountCanGoLive", {
              defaultValue: "Before this account can go live",
            })}
          </h3>
          <ul>
            {blockers.map((code) => {
              const item = publicationBlocker(
                code,
                true,
                progress.payout_state,
                t,
              );
              const own = code.startsWith("listing_") || code === "publication";
              return (
                <li key={code}>
                  <Link
                    data-edit-entry
                    to={
                      own
                        ? listing(item.section)
                        : code === "game_unavailable"
                          ? "/admin/catalog"
                          : financeViewPath("payouts")
                    }
                    state={own ? context : location.state}
                  >
                    {item.label}
                  </Link>
                  <span data-phone-only>{item.label}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {stage === "preparing" && <PhoneEditNote />}
      {children}
    </section>
  );
}

const reviewEarnings = (t: Translator) =>
  t("submissions:adminRecord.reviewInSellerEarnings", {
    defaultValue: "Review in Seller earnings",
  });

/** The seller's payout at a glance; staff decide it in Seller earnings. */
export function StaffPayout({ id, paid }: { id: string; paid: boolean }) {
  const { t, formatDecimal } = useI18n("submissions");
  const { usd } = useAmounts();
  const payouts = useResource(
    `/admin/submissions/${id}/payouts`,
    transfersSchema,
  );
  const rows = payouts.data?.transfers ?? [];
  const row = rows.find((item) => item.state !== "cancelled") ?? rows[0];
  const credited = row?.state === "confirmed";
  const minor = row && payoutMinor(row);
  return (
    <section
      className="ui-card"
      data-section="payout"
      data-money-card="true"
      aria-labelledby="submission-payout"
      tabIndex={-1}
    >
      <CardHead
        id="submission-payout"
        title={t("workspace.section.payout", { defaultValue: "Payout" })}
      >
        {row && (
          <Pill
            tone={
              credited
                ? "done"
                : row.state === "cancelled"
                  ? "closed"
                  : "working"
            }
          >
            {credited
              ? t("sellerRecord.credited", { defaultValue: "Credited" })
              : row.state === "cancelled"
                ? t("adminRecord.cancelled", { defaultValue: "Cancelled" })
                : t("sellerRecord.pending", { defaultValue: "Pending" })}
          </Pill>
        )}
      </CardHead>
      {row ? (
        <dl className="sale-lines">
          <Line
            label={t("resale:agreement.sellerReceives", {
              defaultValue: "Seller receives",
            })}
          >
            {minor ? (
              usd(minor)
            ) : (
              <bdi className="money">
                {formatDecimal(row.amount)} {row.currency.toUpperCase()}
              </bdi>
            )}
          </Line>
          {!credited && row.due_at && (
            <Line label={t("adminRecord.due", { defaultValue: "Due" })}>
              <LocalTime value={row.due_at} />
            </Line>
          )}
          {credited && (
            <Line
              label={t("sellerRecord.credited", { defaultValue: "Credited" })}
            >
              <LocalTime value={row.approved_at ?? row.updated_at} />
            </Line>
          )}
          {row.wallet_credit && (
            <Line
              label={t("sellerRecord.receipt", { defaultValue: "Receipt" })}
            >
              <span className="staff-mono">
                {row.wallet_credit.entry_id.slice(0, 8)}
              </span>
            </Line>
          )}
          {row.beneficiary_id && (
            <Line label={t("sellerRecord.paidTo", { defaultValue: "Paid to" })}>
              <Link
                className="staff-card-link staff-mono"
                to={`/admin/finance/wallets/${row.beneficiary_id}`}
              >
                {row.beneficiary_id.slice(0, 8)}
              </Link>
            </Line>
          )}
        </dl>
      ) : payouts.error ? (
        <RegionError
          error={payouts.error}
          message={t("adminRecord.payoutUnavailable", {
            defaultValue: "We couldn’t load this payout.",
          })}
          retry={payouts.reload}
          busy={payouts.loading}
        />
      ) : payouts.data ? (
        <p className="staff-small staff-muted">
          {t("resale:offers.noSellerPayoutObligationIsRecordedYet", {
            defaultValue: "No seller payout obligation is recorded yet.",
          })}
        </p>
      ) : (
        <div className="payout-place" data-paid={paid || undefined}>
          <Loading
            compact
            label={t("resale:offers.checkingSellerPayouts", {
              defaultValue: "Checking seller payouts…",
            })}
          />
        </div>
      )}
      {row?.credit_funding && (
        <CreditFundingPanel
          funding={row.credit_funding}
          submission={
            credited || row.state === "cancelled" ? "closed" : "pending"
          }
        />
      )}
      {/* Seller earnings lists unpaid payouts only. */}
      {!credited && (
        <Link
          className="btn submission-earnings"
          data-variant="secondary"
          data-size="sm"
          to={financeViewPath("payouts")}
        >
          {reviewEarnings(t)}
        </Link>
      )}
    </section>
  );
}
