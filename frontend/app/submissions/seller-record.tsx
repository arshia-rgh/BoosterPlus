import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Trans } from "react-i18next";
import { OfferArt, useNavGames } from "../account/offer-art";
import { ErrorNotice } from "../catalog/controls";
import { answerText } from "./answer-text";
import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import { transfersSchema, type Transfer } from "../payments/cases-model";
import { TransferRecord } from "../payments/refunds";
import {
  Link,
  useLocation,
  useNavigate,
  type Location,
} from "../portal-router";
import {
  EarlierProposals,
  useProposals,
  Line,
  ReadTerms,
  payoutMinor,
  useAmounts,
} from "../resale/agreement-parts";
import type { Offer } from "../resale/model";
import { ActionFields } from "../ui/action-fields";
import { RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import { ListPill, ListSkeleton } from "../ui/list-rows";
import { Loading } from "../ui/loading";
import { LocalTime } from "../ui/local-time";
import { Note } from "../ui/note";
import { OwnedHeaderNote, useOwnPageHeading } from "../ui/page-header";
import { Button } from "../ui/primitives";
import { Dialog } from "../ui/primitives/dialog";
import { Disclosure } from "../ui/primitives/disclosure";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { separator } from "../ui/separators";
import { z } from "../validation";
import {
  historySchema,
  ownershipRecord,
  saleStatus,
  stageLabel,
  submissionSchema,
  type Submission,
} from "./model";
import { SaleCard } from "./sale-card";
import { AgreementFigures, ProposalDecision } from "./proposal-decision";
import { HistoryPages, useSectionLink } from "./record-parts";
import { draftStep, sellAddress } from "./sell-dialog";
import { SellerMediaSummary } from "./sell-media";
import SellerDiscount from "./seller-discount";
import {
  publicationBlocker,
  useSale,
  type SaleStage,
  type SellingProgress,
} from "./selling-progress";
import type { RecordProps } from "./workspace";
import "../orders/order-page.css";
import "../ui/primitives/surfaces.css";
import "./seller-record.css";

/** The step under way; 5 is past the last one: every step is done. */
const stepOf: Record<SaleStage, number> = {
  draft: 0,
  review: 1,
  changes: 1,
  approved: 2,
  open: 2,
  declined: 2,
  expired: 2,
  preparing: 3,
  live: 3,
  reserved: 3,
  paused: 3,
  unavailable: 3,
  sold: 4,
  paid: 5,
  rejected: -1,
  withdrawn: -1,
};

function SaleSteps({ stage }: { stage: SaleStage }) {
  const { t } = useI18n("submissions");
  // eslint-disable-next-line security/detect-object-injection -- stage is the closed SaleStage union.
  const on = stepOf[stage];
  if (on < 0) return null;
  const labels = [
    t("sellerRecord.stepSubmitted", { defaultValue: "Submitted" }),
    stageLabel("review", t),
    stageLabel("proposal", t),
    stageLabel("listed", t),
    stageLabel("sold", t),
  ];
  return (
    <div className="ui-card" data-tight="true">
      <ol
        className="op-steps"
        aria-label={t("sellingProgress.saleStages", {
          defaultValue: "Sale stages",
        })}
      >
        {labels.map((label, index) => {
          const state = index === on ? "on" : index < on ? "done" : "todo";
          return (
            <li
              key={label}
              data-state={state}
              aria-current={state === "on" ? "step" : undefined}
            >
              <span className="op-step-dot" aria-hidden="true">
                {state === "done" ? <Icon name="check" size="sm" /> : index + 1}
              </span>
              <span className="op-step-label">{label}</span>
              {state !== "on" && (
                <span className="visually-hidden">
                  {state === "done"
                    ? t("experience:orderProgress.stepCompleted", {
                        defaultValue: "Completed",
                      })
                    : t("experience:orderProgress.stepNotStarted", {
                        defaultValue: "Not started",
                      })}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The page's header; before the sale is read, or when it can't be, only its
    title and the way back. */
export function SaleHead({
  value,
  back,
  failed,
}: {
  value: Submission | null;
  back: string;
  /** The sale can't be shown: no empty picture box beside the title. */
  failed: boolean;
}) {
  const { t, i18n } = useI18n("submissions");
  const location: Location<unknown> = useLocation();
  const heading = useRef<HTMLHeadingElement>(null);
  useOwnPageHeading(true, heading);
  const games = useNavGames();
  const row = value?.submission;
  const closed = !!row && ["rejected", "withdrawn"].includes(row.state);
  return (
    <>
      <header className="page-heading op-head op-order-head">
        <div className="page-heading-before">
          <Link
            className="context-back sale-back"
            to={back}
            state={location.state}
          >
            <Icon name="arrow-left" directional />{" "}
            {t("workspace.selling", { defaultValue: "Selling" })}
          </Link>
        </div>
        <div className="op-order-title">
          {!failed && (
            <OfferArt
              slug={row?.slug ?? ""}
              approved={row && games.get(row.slug)?.art}
              size="item"
            />
          )}
          <div className="op-order-name">
            <h1 ref={heading} tabIndex={-1}>
              {t("sellerRecord.accountSubmission", {
                defaultValue: "Account submission",
              })}
            </h1>
            <p className="op-order-meta">
              {row ? (
                <span className="sale-meta">
                  <bdi>{row.title}</bdi>
                  {separator}
                  <bdi>{row.game}</bdi>
                  {separator}
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey="sellerRecord.reference"
                    defaults="Submission <id>{{id}}</id>"
                    values={{ id: row.id.slice(0, 8) }}
                    components={{ id: <bdi className="mono" title={row.id} /> }}
                  />
                </span>
              ) : (
                "\u00a0"
              )}
              {closed && (
                <ListPill tone="closed">{saleStatus(row, t).label}</ListPill>
              )}
            </p>
          </div>
        </div>
      </header>
      <OwnedHeaderNote />
    </>
  );
}

/** The seller's own sale. Staff see admin-record.tsx, passed in by its route. */
export function SellerRecord({ value, reload }: RecordProps) {
  const { t } = useI18n("submissions");
  const row = value.submission;
  const navigate = useNavigate();
  const location: Location<unknown> = useLocation();
  const search = new URLSearchParams(location.search);
  const conversation = `/support/${encodeURIComponent(value.conversation_id)}`;
  // Messages have their own page; older links still name them here.
  const toMessages = ["messages", "handover"].includes(
    search.get("section") ?? "",
  );
  useEffect(() => {
    if (toMessages) void navigate(conversation, { replace: true });
  }, [toMessages, conversation, navigate]);

  const { progress, offers, refresh } = useSale(row, false, reload);
  const [notice, setNotice] = useState<"submitted" | "accepted" | "">(() =>
    z.object({ sellSubmitted: z.literal(true) }).safeParse(location.state)
      .success
      ? "submitted"
      : "",
  );
  useRefreshOnReturn(refresh);
  const main = useRef<HTMLElement>(null),
    // Focus follows an action to the step it leads to, which shows only once
    // the sale has been read again.
    followingRef = useRef(false);
  const focusNext = () => {
    followingRef.current = true;
    requestAnimationFrame(() => main.current?.focus());
  };
  const ready = !!progress.data && !!offers.data;
  const failed = progress.error ?? offers.error;
  return (
    <div className="op-page">
      {ready || failed ? (
        <SaleBody
          value={value}
          progress={progress.data}
          offers={offers.data?.offers ?? null}
          failed={failed}
          busy={progress.loading || offers.loading}
          conversation={conversation}
          notice={notice}
          main={main}
          followingRef={followingRef}
          focusNext={focusNext}
          refresh={refresh}
          accepted={() => {
            setNotice("accepted");
            refresh();
          }}
          declined={() => {
            setNotice("");
            refresh();
            focusNext();
          }}
        />
      ) : (
        <ListSkeleton
          label={t("workspace.loadingAccountSale", {
            defaultValue: "Loading account sale…",
          })}
          variant="cards"
        />
      )}
    </div>
  );
}

/** What just happened, focused once it shows. */
function Done({ children }: { children: string }) {
  const notice = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // After the dialog's focus return has settled.
    const frame = requestAnimationFrame(() => {
      notice.current?.focus();
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div ref={notice} tabIndex={-1} className="sale-done">
      <Note tone="info">{children}</Note>
    </div>
  );
}

function SaleBody({
  value,
  progress,
  offers,
  failed,
  busy,
  conversation,
  notice,
  main,
  followingRef,
  focusNext,
  refresh,
  accepted,
  declined,
}: {
  value: Submission;
  progress: SellingProgress | null;
  offers: Offer[] | null;
  failed: unknown;
  busy: boolean;
  conversation: string;
  notice: "submitted" | "accepted" | "";
  main: RefObject<HTMLElement | null>;
  followingRef: RefObject<boolean>;
  focusNext: () => void;
  refresh: () => void;
  accepted: () => void;
  declined: () => void;
}) {
  const { t } = useI18n("submissions");
  const row = value.submission;
  const root = useSectionLink();
  const [after, setAfter] = useState(0);
  const history = useResource(
    `/submissions/${row.id}/history?after=${String(after)}`,
    historySchema,
  );
  const reloadHistory = history.reload;
  const version = useRef(row.version);
  useEffect(() => {
    if (version.current === row.version) return;
    version.current = row.version;
    reloadHistory();
  }, [row.version, reloadHistory]);
  const sale = useProposals(row.state, offers && progress, offers);
  const { stage, open, agreed } = sale;
  const earlier = sale.earlier ?? [];
  const step = open?.id ?? stage;
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    if (!followingRef.current) return;
    followingRef.current = false;
    main.current?.focus();
  }, [step, followingRef, main]);
  /** When it last happened, once every event has been read. */
  const recorded = (action: string) =>
    after || history.data?.events.length === 50
      ? undefined
      : history.data?.events.findLast((event) => event.action === action)
          ?.created_at;
  return (
    <div className="op-page" ref={root}>
      {stage && <SaleSteps stage={stage} />}
      {notice === "submitted" && row.state === "submitted" && (
        <Done>
          {t("workspace.submittedForReview", {
            defaultValue: "Submitted for review.",
          })}
        </Done>
      )}
      {notice === "accepted" && row.state === "accepted" && (
        <Done>
          {t("sellerRecord.proposalAccepted", {
            defaultValue:
              "Proposal accepted. We’ll list your account and tell you when it sells.",
          })}
        </Done>
      )}
      {stage && progress ? (
        <NextStep
          key={step}
          ref={main}
          value={value}
          stage={stage}
          progress={progress}
          asked={recorded("clarify")}
          credited={
            recorded("seller_payout_updated") ??
            recorded("seller_payout_confirmed")
          }
          conversation={conversation}
          open={open}
        >
          {open && (
            <ProposalDecision
              key={`${open.id}:${String(open.version)}`}
              offer={open}
              accepted={accepted}
              declined={declined}
              reload={refresh}
            />
          )}
        </NextStep>
      ) : null}
      {!!failed && (
        <RegionError
          error={failed}
          message={t("sellingProgress.nextStepUnavailable", {
            defaultValue:
              "We could not check the next step. Your saved account details are unchanged.",
          })}
          retry={refresh}
          busy={busy}
        />
      )}
      {agreed ? (
        <Agreed
          id={row.id}
          offer={agreed}
          earlier={earlier}
          progress={progress}
          reload={refresh}
        />
      ) : (
        !!earlier.length && (
          <SaleCard
            section={open ? undefined : "agreement"}
            title={t("sellingProgress.saleAgreement", {
              defaultValue: "Sale agreement",
            })}
            note={
              !["rejected", "withdrawn"].includes(row.state) &&
              t("sellerRecord.noAgreementYet", {
                defaultValue: "No agreement yet.",
              })
            }
          >
            <div>
              <EarlierProposals
                offers={earlier}
                admin={false}
                submission={row}
              />
            </div>
          </SaleCard>
        )
      )}
      <div className="op-grid sale-pair">
        {["submitted", "approved_pending_terms"].includes(row.state) && (
          <SaleCard
            title={t("workspace.requestedChanges", {
              defaultValue: "Requested changes",
            })}
            note={t("sellerRecord.noneRightNow", {
              defaultValue: "None right now.",
            })}
          />
        )}
        <PrivateDetails
          value={value}
          conversation={messagesFirst(stage) ? undefined : conversation}
        />
      </div>
      <SaleCard
        title={t("workspace.sellerNotes", { defaultValue: "Seller notes" })}
        note={
          value.ownership_notes.trim() ? (
            <bdi className="sale-notes">{value.ownership_notes}</bdi>
          ) : (
            t("workspace.notProvided", { defaultValue: "Not provided" })
          )
        }
      />
      <SaleCard
        section="activity"
        title={t("workspace.section.activity", { defaultValue: "Activity" })}
      >
        <HistoryPages
          resource={history}
          after={after}
          setAfter={setAfter}
          admin={false}
        />
      </SaleCard>
      {!["accepted", "withdrawn", "rejected"].includes(row.state) && (
        <Withdraw
          value={value}
          done={() => {
            refresh();
            focusNext();
          }}
        />
      )}
    </div>
  );
}

/** The next step already leads to the conversation at these stages. */
const messagesFirst = (stage: SaleStage | null) =>
  !!stage &&
  [
    "review",
    "approved",
    "declined",
    "expired",
    "preparing",
    "paused",
    "unavailable",
    "rejected",
    "withdrawn",
  ].includes(stage);

function stepText(stage: SaleStage, progress: SellingProgress, t: Translator) {
  const awaiting =
    progress.blockers.includes("seller_payment") && stage === "preparing";
  switch (stage) {
    case "draft":
      return [
        t("sellingProgress.completeYourAccountDetails", {
          defaultValue: "Complete your account details",
        }),
        t("sellingProgress.finishYourDetailsProfileScreenshotAndSkins", {
          defaultValue:
            "Finish your details, profile screenshot and skins video, then submit them for review.",
        }),
      ];
    case "review":
      return [
        t("sellingProgress.yourAccountIsInReview", {
          defaultValue: "Your account is in review",
        }),
        t("sellingProgress.nothingElseToDoNowWeLlSend", {
          defaultValue:
            "Nothing else to do now. We’ll send a proposal or ask for more details here.",
        }),
      ];
    case "changes":
      return [
        t("sellingProgress.updateTheRequestedDetails", {
          defaultValue: "Update the requested details",
        }),
        t("sellingProgress.updateYourAccountDetailsPhotosOrVideo", {
          defaultValue:
            "Update your account details, photos or video, then send them back to PLAYORA.",
        }),
      ];
    case "approved":
      return [
        t("sellingProgress.yourAccountReviewIsApproved", {
          defaultValue: "Your account review is approved",
        }),
        t("sellingProgress.pLAYORAWillSendTheExactPayoutAnd", {
          defaultValue:
            "PLAYORA will send the exact payout and terms for you to accept.",
        }),
      ];
    case "open":
      return [
        t("sellingProgress.reviewYourSaleProposal", {
          defaultValue: "Review your sale proposal",
        }),
        "",
      ];
    case "declined":
      return [
        t("sellerRecord.youDeclinedTheProposal", {
          defaultValue: "You declined the proposal",
        }),
        t("resale:agreement.canSendANewOne", {
          defaultValue: "PLAYORA can send you a new one.",
        }),
      ];
    case "expired":
      return [
        t("sellingProgress.theProposalHasExpired", {
          defaultValue: "The proposal has expired",
        }),
        t("sellerRecord.askForUpdatedTerms", {
          defaultValue: "Ask the team for updated terms.",
        }),
      ];
    case "preparing":
      return awaiting && progress.payout_state === "recipient_pending"
        ? [
            t("sellingProgress.reviewYourPayoutAgreement", {
              defaultValue: "Review your payout agreement",
            }),
            t("sellingProgress.reviewTheAcceptedAmountAndAnyProposed2", {
              defaultValue:
                "Review the accepted amount and any proposed wallet credit in Payout.",
            }),
          ]
        : awaiting && progress.payout_state === "wallet_pending"
          ? [
              t("sellingProgress.sellerProceedsAwaitApproval", {
                defaultValue: "Seller proceeds await approval",
              }),
              t("sellingProgress.onceTheAcceptedHandoverConditionsAreMet", {
                defaultValue:
                  "Once the accepted handover conditions are met, staff credit the seller’s USD wallet before publication.",
              }),
            ]
          : [
              t("sellingProgress.pLAYORAIsPreparingYourListing", {
                defaultValue: "PLAYORA is preparing your listing",
              }),
              t("sellerRecord.completingTheChecks", {
                defaultValue:
                  "Your agreement is accepted. PLAYORA is completing the checks below.",
              }),
            ];
    case "live":
      return [
        t("sellingProgress.liveInAccounts", {
          defaultValue: "Live in Accounts",
        }),
        t("sellingProgress.thePublishedListingIsAvailableForBuyers", {
          defaultValue: "Buyers can find and buy it now.",
        }),
      ];
    case "reserved":
      return [
        t("sellingProgress.aBuyerIsCheckingOut", {
          defaultValue: "A buyer is checking out",
        }),
        t("sellingProgress.theAccountIsReservedWhileTheirPayment", {
          defaultValue: "The account is reserved while they pay.",
        }),
      ];
    case "paused":
      return [
        t("sellingProgress.yourListingIsPaused", {
          defaultValue: "Your listing is paused",
        }),
        t("sellerRecord.buyersCannotSeeIt", {
          defaultValue: "Buyers can’t see it right now.",
        }),
      ];
    case "unavailable":
      return [
        t("sellingProgress.listingPausedWithThisGame", {
          defaultValue: "Listing paused for this game",
        }),
        t("sellingProgress.theListingIsPublishedButAccountSales", {
          defaultValue:
            "The listing is still published, but account sales for this game are unavailable right now.",
        }),
      ];
    case "sold":
      return [
        t("sellingProgress.yourAccountHasSold", {
          defaultValue: "Your account has sold",
        }),
        t("sellingProgress.followDeliveryAndThePayoutTimingIn", {
          defaultValue:
            "Follow delivery and the payout timing in your accepted agreement.",
        }),
      ];
    case "paid":
      return [
        t("sellerRecord.yourPayoutIsInYourWallet", {
          defaultValue: "Your payout is in your wallet",
        }),
        "",
      ];
    case "rejected":
    case "withdrawn":
      return [
        t("sellingProgress.thisAccountSaleIsClosed", {
          defaultValue: "This account sale is closed",
        }),
        "",
      ];
  }
}

/** The one card that says what happens now, and what the seller can do. */
function NextStep({
  ref,
  value,
  stage,
  progress,
  asked,
  credited,
  conversation,
  open,
  children,
}: {
  ref: RefObject<HTMLElement | null>;
  value: Submission;
  stage: SaleStage;
  progress: SellingProgress;
  asked: string | undefined;
  credited: string | undefined;
  conversation: string;
  open: Offer | undefined;
  children: ReactNode;
}) {
  const { t, i18n } = useI18n("submissions");
  const location: Location<unknown> = useLocation();
  const heading = useId();
  const [title, body] = stepText(stage, progress, t);
  const blockers = [...new Set(progress.blockers)].filter(
    (code) => code !== "handover",
  );
  const editing = stage === "draft" || stage === "changes";
  const closed = stage === "rejected" || stage === "withdrawn";
  const secondary = (to: string, label: string) => (
    <Link className="btn" data-variant="secondary" to={to}>
      {label}
    </Link>
  );
  return (
    <section
      ref={ref}
      className="ui-card sale-card"
      data-raised="true"
      data-money-card={open ? true : undefined}
      data-section={open ? "agreement" : "overview"}
      aria-labelledby={heading}
      tabIndex={-1}
    >
      {!closed && stage !== "paid" && (
        <p className="agreement-meta">
          {editing || open
            ? t("sellerRecord.nextStep", { defaultValue: "Next step" })
            : t("sellerRecord.rightNow", { defaultValue: "Right now" })}
        </p>
      )}
      <div className="sale-next">
        <h2 id={heading}>{title}</h2>
        {body && <p className="sale-muted">{body}</p>}
        {/* The date comes later than the page: its line waits for it. */}
        {stage === "paid" && (
          <p className="sale-muted">
            {credited ? (
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="sellerRecord.creditedItOn"
                defaults="PLAYORA credited it on <date/>."
                components={{
                  date: <LocalTime value={credited} style="date" />,
                }}
              />
            ) : (
              "\u00a0"
            )}
          </p>
        )}
        {stage === "rejected" && value.note.trim() && (
          <p className="sale-muted">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="resale:agreement.reasonGiven"
              defaults="Reason given: <reason/>"
              components={{ reason: <bdi>{value.note}</bdi> }}
            />
          </p>
        )}
        {stage === "withdrawn" && (
          <p className="sale-muted">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="sellerRecord.youWithdrewOn"
              defaults="You withdrew this submission on <date/>."
              components={{
                date: (
                  <LocalTime value={value.submission.updated_at} style="date" />
                ),
              }}
            />
          </p>
        )}
      </div>
      {stage === "changes" && value.note.trim() && (
        <div className="ui-panel sale-asked">
          <p dir="auto">{value.note}</p>
          <p className="agreement-meta">
            {asked ? (
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="sellerRecord.askedOn"
                defaults="Asked <date/>"
                components={{ date: <LocalTime value={asked} /> }}
              />
            ) : (
              "\u00a0"
            )}
          </p>
        </div>
      )}
      {stage === "preparing" && blockers.length > 0 && (
        <div className="sale-checks">
          <h3>
            {t("sellingProgress.beforeThisAccountCanGoLive", {
              defaultValue: "Before this account can go live",
            })}
          </h3>
          <ul>
            {blockers.map((code) => {
              const item = publicationBlocker(
                code,
                false,
                progress.payout_state,
                t,
              );
              return (
                <li key={code}>
                  {item.section === "payout" ? (
                    <Link
                      to="?section=payout"
                      state={location.state}
                      preventScrollReset
                    >
                      {item.label}
                    </Link>
                  ) : (
                    item.label
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {children}
      {editing && (
        <Link
          className="btn"
          data-variant="primary"
          to={sellAddress(
            value.submission.slug,
            value.submission.id,
            draftStep(value),
          )}
        >
          {stage === "draft"
            ? t("sellingProgress.continueSelling", {
                defaultValue: "Continue selling",
              })
            : t("sellingProgress.editAndResubmit", {
                defaultValue: "Edit and resubmit",
              })}
        </Link>
      )}
      {stage === "live" &&
        secondary(
          `/accounts/${progress.listing_id}`,
          t("sellingProgress.viewListing", { defaultValue: "View listing" }),
        )}
      {stage === "paid" &&
        secondary(
          "/account/wallet",
          t("sellerRecord.openWallet", { defaultValue: "Open wallet" }),
        )}
      {messagesFirst(stage) &&
        secondary(
          conversation,
          closed
            ? t("sellingProgress.viewMessages", {
                defaultValue: "View messages",
              })
            : t("sellingProgress.messageTheTeam", {
                defaultValue: "Message the team",
              }),
        )}
    </section>
  );
}

/** The accepted agreement, beside the live price or the payout. */
function Agreed({
  id,
  offer,
  earlier,
  progress,
  reload,
}: {
  id: string;
  offer: Offer;
  earlier: Offer[];
  progress: SellingProgress | null;
  reload: () => void;
}) {
  const { t, i18n } = useI18n("submissions");
  const listing = progress?.listing_state ?? "";
  return (
    <div className="op-grid sale-pair">
      <SaleCard
        section="agreement"
        title={t("sellingProgress.saleAgreement", {
          defaultValue: "Sale agreement",
        })}
        pill={
          <ListPill tone="done">
            {t("resale:statusLabels.accepted", { defaultValue: "Accepted" })}
          </ListPill>
        }
      >
        <dl className="sale-lines">
          <AgreementFigures
            offer={offer}
            large={listing !== "sold"}
            settled={listing === "sold"}
          />
        </dl>
        {offer.accepted_at && (
          <p className="agreement-meta">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="resale:agreement.acceptedOn"
              defaults="Accepted <date/>. Accepted agreements keep their own terms."
              components={{ date: <LocalTime value={offer.accepted_at} /> }}
            />
          </p>
        )}
        <div>
          <ReadTerms
            offer={offer}
            admin={false}
            summary={t("resale:offers.readTheAcceptedTerms", {
              defaultValue: "Read the accepted terms",
            })}
          />
          <EarlierProposals offers={earlier} admin={false} />
        </div>
      </SaleCard>
      {["published", "reserved", "withdrawn", "unavailable"].includes(
        listing,
      ) && <SellerDiscount id={id} />}
      {(listing === "sold" || !!progress?.payout_state) && (
        <Payout
          key={progress?.payout_state}
          id={id}
          paid={progress?.payout_state === "confirmed"}
          reload={reload}
        />
      )}
    </div>
  );
}

function Payout({
  id,
  paid,
  reload,
}: {
  id: string;
  paid: boolean;
  reload: () => void;
}) {
  const { t } = useI18n("submissions");
  const payouts = useResource(`/submissions/${id}/payouts`, transfersSchema);
  const rows = payouts.data?.transfers ?? [];
  const current = rows.find((row) => row.state !== "cancelled") ?? rows[0];
  const credited = current?.state === "confirmed";
  const changed = () => {
    payouts.reload();
    reload();
  };
  return (
    <SaleCard
      section="payout"
      money
      title={t("workspace.section.payout", { defaultValue: "Payout" })}
      pill={
        current && (
          <ListPill
            tone={
              credited
                ? "done"
                : current.state === "cancelled"
                  ? "closed"
                  : "working"
            }
          >
            {credited
              ? t("sellerRecord.credited", { defaultValue: "Credited" })
              : current.state === "cancelled"
                ? t("resale:states.cancelled", { defaultValue: "cancelled" })
                : t("sellerRecord.pending", { defaultValue: "Pending" })}
          </ListPill>
        )
      }
    >
      {payouts.data ? (
        current ? (
          <PayoutFacts row={current} rows={rows} changed={changed} />
        ) : (
          <p className="sale-muted">
            {t("sellerRecord.creditedOnceMet", {
              defaultValue:
                "Staff credit it once the conditions in your agreement are met.",
            })}
          </p>
        )
      ) : payouts.error ? (
        <RegionError
          error={payouts.error}
          message={t("sellerRecord.payoutUnavailable", {
            defaultValue: "We couldn’t load your payout.",
          })}
          retry={payouts.reload}
          busy={payouts.loading}
        />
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
    </SaleCard>
  );
}

function PayoutFacts({
  row,
  rows,
  changed,
}: {
  row: Transfer;
  rows: Transfer[];
  changed: () => void;
}) {
  const { t, formatDecimal } = useI18n("submissions");
  const { usd } = useAmounts();
  const credited = row.state === "confirmed";
  const wallet = row.network === "wallet";
  const minor = payoutMinor(row);
  // Every state a plain wallet credit does not have keeps its full record:
  // an earlier crypto agreement, a proposed wallet credit, a settlement.
  const decide = !!row.wallet_conversion && !row.wallet_conversion.accepted_at;
  return (
    <>
      <dl className="sale-lines">
        <Line
          large
          label={
            credited
              ? t("sellerRecord.youReceived", { defaultValue: "You received" })
              : t("resale:agreement.youReceive", {
                  defaultValue: "You receive",
                })
          }
        >
          {minor ? (
            usd(minor)
          ) : (
            <bdi className="money">
              {formatDecimal(row.amount)} {row.currency.toUpperCase()}
            </bdi>
          )}
        </Line>
        {(wallet || row.wallet_credit) && (
          <Line label={t("sellerRecord.paidTo", { defaultValue: "Paid to" })}>
            {t("sellerRecord.yourUSDWallet", {
              defaultValue: "Your USD wallet",
            })}
          </Line>
        )}
        {!credited && row.due_at && (
          <Line
            label={t("sellerRecord.creditableFrom", {
              defaultValue: "Can be credited from",
            })}
          >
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
          <Line label={t("sellerRecord.receipt", { defaultValue: "Receipt" })}>
            <Link
              className="mono"
              to={`/account/wallet?entry=${encodeURIComponent(row.wallet_credit.entry_id)}`}
            >
              {row.wallet_credit.entry_id.slice(0, 8)}
            </Link>
          </Line>
        )}
      </dl>
      {!credited && (
        <p className="agreement-meta">
          {t("sellerRecord.creditedOnceMet", {
            defaultValue:
              "Staff credit it once the conditions in your agreement are met.",
          })}
        </p>
      )}
      <Disclosure
        key={String(decide)}
        defaultOpen={decide}
        summary={t("sellerRecord.payoutRecord", {
          defaultValue: "Payout record",
        })}
      >
        {rows.map((item) => (
          <TransferRecord
            key={`${item.id}:${String(item.version)}`}
            record={item}
            admin={false}
            owner={false}
            reload={changed}
            refreshing={false}
          />
        ))}
      </Disclosure>
    </>
  );
}

function PrivateDetails({
  value,
  conversation,
}: {
  value: Submission;
  conversation: string | undefined;
}) {
  const { t, locale } = useI18n("submissions");
  const location = useLocation();
  const linked =
    new URLSearchParams(location.search).get("section") === "details";
  // The files are read when the seller opens them.
  const [opened, setOpened] = useState(linked);
  const draft = value.submission.state === "draft";
  return (
    <SaleCard
      section="details"
      title={t("workspace.privateAccountDetails", {
        defaultValue: "Private account details",
      })}
      note={t("sellerRecord.onlyStaffSeeThese", {
        defaultValue: "Only PLAYORA staff see these. Never shown to buyers.",
      })}
    >
      <Disclosure
        className="sale-details"
        defaultOpen={linked}
        onToggle={(open) => {
          if (open) setOpened(true);
        }}
        summary={
          draft
            ? t("sellerRecord.yourDetailsSoFar", {
                defaultValue: "Your details so far",
              })
            : t("sellerRecord.detailsYouSent", {
                defaultValue: "Details you sent",
              })
        }
      >
        {opened && (
          <>
            <dl className="sale-answers">
              {value.offer.configuration.intake?.fields.map((field) => {
                const answer = value.answers[field.key];
                return answer === undefined ? null : (
                  <div key={field.key}>
                    <dt>
                      <bdi>{field.label}</bdi>
                    </dt>
                    <dd>
                      <bdi>
                        {answerText(
                          field,
                          answer,
                          value.offer.configuration,
                          t,
                          locale,
                        )}
                      </bdi>
                    </dd>
                  </div>
                );
              })}
            </dl>
            <SellerMediaSummary value={value} />
            {/* R1-13: a seller filling a draft is not told about authority
                before the confirmation step. */}
            {!draft && (
              <p className="agreement-meta">{ownershipRecord(value, t)}</p>
            )}
          </>
        )}
      </Disclosure>
      {conversation && (
        <Link
          className="btn"
          data-variant="quiet"
          data-size="sm"
          to={conversation}
        >
          <Icon name="chats-circle" size="sm" />
          {t("sellingProgress.viewMessages", { defaultValue: "View messages" })}
        </Link>
      )}
    </SaleCard>
  );
}

function Withdraw({ value, done }: { value: Submission; done: () => void }) {
  const { t } = useI18n("submissions");
  const row = value.submission;
  const [asking, setAsking] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const about = useId();
  async function withdraw() {
    setBusy(true);
    setError(null);
    try {
      await post(
        `/submissions/${row.id}/withdraw`,
        { version: row.version, note: "" },
        submissionSchema,
      );
      setAsking(false);
      done();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  const close = () => {
    setAsking(false);
    setError(null);
  };
  return (
    <>
      <Button
        variant="text"
        className="sale-withdraw"
        aria-haspopup="dialog"
        onClick={() => {
          setAsking(true);
        }}
      >
        {t("sellerRecord.withdrawSubmission", {
          defaultValue: "Withdraw submission",
        })}
      </Button>
      {asking && (
        <Dialog
          role="alertdialog"
          aria-describedby={about}
          size="md"
          title={t("sellerRecord.withdrawTitle", {
            defaultValue: "Withdraw this submission?",
          })}
          closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
          closeDisabled={busy}
          initialFocus={keep}
          returnFocus
          onCancel={() => {
            if (!busy) close();
          }}
        >
          <ActionFields error={error} busy={busy}>
            <div className="sale-dialog">
              <p className="sale-muted" id={about}>
                {row.state === "draft"
                  ? t("sellerRecord.withdrawDraft", {
                      defaultValue:
                        "This closes your draft. Its history and messages stay here.",
                    })
                  : t("sellerRecord.withdrawFromReview", {
                      defaultValue:
                        "This removes the account from review. Its history and messages stay here.",
                    })}
              </p>
              <ErrorNotice error={error} />
              <div className="sale-dialog-foot">
                <button
                  ref={keep}
                  type="button"
                  className="btn"
                  data-variant="quiet"
                  disabled={busy}
                  onClick={close}
                >
                  {t("recordParts.keepThisSubmission", {
                    defaultValue: "Keep this submission",
                  })}
                </button>
                <Button
                  variant="destructive"
                  busy={busy}
                  busyLabel={t("sellerRecord.withdrawing", {
                    defaultValue: "Withdrawing…",
                  })}
                  onClick={() => void withdraw()}
                >
                  {t("sellerRecord.withdrawSubmission", {
                    defaultValue: "Withdraw submission",
                  })}
                </Button>
              </div>
            </div>
          </ActionFields>
        </Dialog>
      )}
    </>
  );
}
