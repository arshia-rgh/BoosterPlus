import {
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useI18n } from "../i18n/provider";
import { separator } from "../ui/separators";
import { Link, useLocation, type Location } from "../portal-router";
import { AuthorizedIdentity } from "../identity/frame";
import { MoneyPage } from "../identity/shown-user";
import { post } from "../identity/api";
import { ErrorNotice, Text } from "../catalog/controls";
import { GameThumbnail } from "../catalog/game-thumbnail";
import { answerText } from "./answer-text";
import { useResource } from "../orders/resource";
import { financeReturn } from "../payments/finance-context";
import { financeViewPath } from "../payments/finance-views";
import { EarlierList, useProposals } from "../resale/agreement-parts";
import {
  ProposeAgreement,
  StaffAgreement,
  WithdrawProposal,
} from "./admin-agreement";
import Thread from "../support/thread";
import { ActionFields, requireText } from "../ui/action-fields";
import { PhoneEditNote } from "../ui/editor-lock";
import { RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import { LocalTime } from "../ui/local-time";
import { Loading } from "../ui/loading";
import { Note } from "../ui/note";
import { Button } from "../ui/primitives";
import { Dialog } from "../ui/primitives/dialog";
import { Disclosure } from "../ui/primitives/disclosure";
import { GameTag } from "../ui/primitives/surfaces";
import { CardHead, PageActions, Pill } from "../admin/staff-page";
import { useApprovedGames } from "./admin-rows";
import { StaffNextStep, StaffPayout, staffStatus } from "./admin-sale";
import {
  actionLabel,
  historySchema,
  ownershipRecord,
  stateLabel,
  submissionSchema,
  type Submission,
} from "./model";
import { HistoryPages, useSectionLink } from "./record-parts";
import { AdminSellerMedia } from "./sell-media";
import { type SaleStage, useSale } from "./selling-progress";
import type { RecordProps } from "./workspace";
import "./admin-record.css";

/** One card of the record; `?section=<name>` brings it into view. */
function Card({
  name,
  title,
  note,
  money,
  children,
}: {
  name: string;
  title: string;
  note?: ReactNode;
  /** Its loading ring stays still. */
  money?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className="ui-card"
      data-section={name}
      data-money-card={money}
      aria-labelledby={`submission-${name}`}
      tabIndex={-1}
    >
      <CardHead id={`submission-${name}`} title={title} note={note} />
      {children}
    </section>
  );
}

/**
 * The page's links and Refresh. Also shown while the record loads, so the page
 * doesn't move when it arrives.
 */
export function SubmissionActions({
  loading = false,
  refresh,
  listing,
}: {
  loading?: boolean;
  /** Left out while the details are hidden: only the links stay (#919). */
  refresh?: () => void;
  /** Known last of all: below 1440 its link goes to the end of the row. */
  listing?: { id: string; submission: string } | "" | undefined;
}) {
  const { t } = useI18n("submissions");
  const location: Location<unknown> = useLocation();
  const listState =
    typeof location.state === "object" && location.state !== null
      ? location.state
      : {};
  const listSearch =
    "submissionListSearch" in listState &&
    typeof listState.submissionListSearch === "string"
      ? listState.submissionListSearch.slice(0, 2048)
      : "";
  return (
    <PageActions>
      {listing && (
        <Link
          className="btn submission-listing-link"
          data-variant="secondary"
          data-size="sm"
          to={`/admin/accounts/${listing.id}?section=details`}
          state={{
            ...listState,
            submissionID: listing.submission,
            submissionSection: "overview",
          }}
        >
          {t("workspace.accountListing", { defaultValue: "Account listing" })}
        </Link>
      )}
      <Link
        className="btn"
        data-variant="secondary"
        data-size="sm"
        to={financeReturn(location.state) ?? financeViewPath("payouts")}
      >
        {t("workspace.financeWorkspace", {
          defaultValue: "Finance workspace",
        })}
      </Link>
      <Link
        className="btn"
        data-variant="secondary"
        data-size="sm"
        to={"/admin/submissions" + (listSearch && `?${listSearch}`)}
      >
        {t("workspace.submissionQueue", { defaultValue: "Submission queue" })}
      </Link>
      {refresh && (
        <Button
          className="submission-refresh"
          variant="secondary"
          data-size="sm"
          busy={loading}
          onClick={refresh}
        >
          <Icon name="refresh" size="sm" />
          {t("workspace.refreshSubmission", {
            defaultValue: "Refresh submission",
          })}
        </Button>
      )}
    </PageActions>
  );
}

/** Review account submission (canvas AdmSubmission). */
export function AdminSubmissionRecord({
  value,
  loading,
  suspended,
  reload,
}: RecordProps) {
  const { t } = useI18n("submissions");
  const row = value.submission;
  const identity = useContext(AuthorizedIdentity);
  const approved = useApprovedGames();
  const { progress, offers, refresh } = useSale(row, true, reload);
  const settled =
    !!(progress.data ?? progress.error) && !!(offers.data ?? offers.error);
  const root = useSectionLink(settled);
  // Its status and its agreement come later. Decided once, as the page opens:
  // messages on the page never go away again, with a half-written one in them.
  const [agreeing] = useState(() =>
    ["accepted", "approved_pending_terms"].includes(row.state),
  );
  const [after, setAfter] = useState(0);
  const history = useResource(
    `/admin/submissions/${row.id}/history?after=${String(after)}`,
    historySchema,
  );
  const reloadHistory = history.reload;
  const version = useRef(row.version);
  useEffect(() => {
    if (version.current === row.version) return;
    version.current = row.version;
    reloadHistory();
  }, [row.version, reloadHistory]);
  const visible = !loading && !suspended;
  const { stage, open, held, agreed, earlier } = useProposals(
    row.state,
    progress.data,
    offers.data?.offers,
  );
  // The one proposal the seller can still accept, or the agreement it became.
  const current = agreed ?? open;
  const role = identity?.session.user?.role ?? "";
  const canPropose =
    ["owner", "administrator"].includes(role) &&
    row.state === "approved_pending_terms" &&
    !!offers.data &&
    !current &&
    stage !== "preparing";
  // Staff can still ask again or reject until the seller has accepted.
  const undecided = ["needs_information", "approved_pending_terms"].includes(
    row.state,
  );
  const [notice, setNotice] = useState<{
    text: string;
    /** Where it leads. Once the sale moves on from there, the note is old. */
    expect: SaleStage | typeof row.state;
    at: number;
    arrived?: boolean;
  } | null>(null);
  if (notice && stage) {
    if (stage !== notice.expect && row.state !== notice.expect) {
      if (notice.arrived) setNotice(null);
    } else if (!notice.arrived) setNotice({ ...notice, arrived: true });
  }
  const say = (text: string, expect: SaleStage | typeof row.state) => {
    setNotice({ text, expect, at: Date.now() });
  };
  const status = staffStatus(row.state, stage, t);
  const decided = (action: Decision) => {
    say(
      actionLabel(action, t),
      action === "clarify"
        ? "needs_information"
        : action === "reject"
          ? "rejected"
          : "approved_pending_terms",
    );
    refresh();
  };
  const listing = progress.data?.listing_id;
  return (
    <div className="staff-page submission-record" ref={root}>
      {visible && row.state === "accepted" && <MoneyPage />}
      {!suspended && (
        <SubmissionActions
          loading={loading}
          refresh={() => {
            refresh();
            reloadHistory();
          }}
          listing={listing && { id: listing, submission: row.id }}
        />
      )}
      <div className="submission-columns">
        <div className="submission-column">
          <Card
            name="details"
            title={t("workspace.section.details", {
              defaultValue: "Account details",
            })}
          >
            <div className="sales-account">
              <span className="sales-thumb" aria-hidden="true">
                <GameThumbnail
                  slug={row.slug}
                  approved={approved.has(row.slug)}
                  className="sales-thumb-art"
                />
              </span>
              <span className="staff-cell">
                <strong className="submission-title">
                  <bdi>{row.title}</bdi>
                </strong>
                <GameTag game={row.slug}>{row.game}</GameTag>
              </span>
            </div>
            <dl className="staff-facts submission-facts">
              {value.seller && (
                <div>
                  <dt>{t("adminRecord.seller", { defaultValue: "Seller" })}</dt>
                  <dd>
                    <Link to={`/admin/customers/${value.seller.id}`}>
                      <bdi>
                        {value.seller.name.trim() ||
                          t("ui:identityRef.noName", {
                            defaultValue: "No name",
                          })}
                      </bdi>
                    </Link>
                  </dd>
                </div>
              )}
              {value.submitted_at && (
                <div>
                  <dt>
                    {t("adminRecord.submitted", { defaultValue: "Submitted" })}
                  </dt>
                  <dd>
                    <LocalTime value={value.submitted_at} />
                  </dd>
                </div>
              )}
              <div>
                <dt>{t("adminList.status", { defaultValue: "Status" })}</dt>
                <dd>
                  {(progress.data ?? progress.error) || !agreeing ? (
                    <Pill tone={status.tone}>{status.label}</Pill>
                  ) : (
                    <span className="submission-status-place" />
                  )}
                </dd>
              </div>
              <div>
                <dt>
                  {t("adminRecord.reference", { defaultValue: "Reference" })}
                </dt>
                <dd>
                  <bdi className="staff-mono">{row.id.slice(0, 8)}</bdi>
                </dd>
              </div>
            </dl>
            <div className="submission-notes">
              <h3 className="staff-h4">
                {t("workspace.sellerNotes", { defaultValue: "Seller notes" })}
              </h3>
              <p
                className="staff-small staff-muted"
                dir={value.ownership_notes.trim() ? "auto" : undefined}
              >
                {value.ownership_notes.trim() ||
                  t("workspace.notProvided", { defaultValue: "Not provided" })}
              </p>
            </div>
            <p
              className="staff-small submission-authority"
              data-declared={value.ownership_declared || undefined}
            >
              <Icon
                name={value.ownership_declared ? "shield-check" : "warning"}
              />
              <span>{ownershipRecord(value, t)}</span>
            </p>
            <AdminSellerMedia value={value} />
            <div className="submission-private">
              <h3 className="staff-h4">
                <Icon name="lock-simple" size="sm" />
                {t("workspace.privateAccountDetails", {
                  defaultValue: "Private account details",
                })}
              </h3>
              <p className="staff-small staff-subtle">
                {t("workspace.privateSellerMessages", {
                  defaultValue:
                    "Private between the seller and PLAYORA staff. Use protected fields in a requested form for account access; never send credentials as a normal message.",
                })}
              </p>
              <Answers value={value} />
            </div>
          </Card>
          {offers.error ? (
            <RegionError
              error={offers.error}
              message={t("adminRecord.agreementUnavailable", {
                defaultValue: "We couldn’t load the seller agreement.",
              })}
              retry={offers.reload}
              busy={offers.loading}
            />
          ) : null}
          {current && (
            <section
              className="ui-card submission-agreement"
              data-section="agreement"
              data-money-card="true"
              aria-labelledby="submission-agreement"
              tabIndex={-1}
            >
              <StaffAgreement
                key={`${current.id}:${String(current.version)}`}
                offer={current}
                earlier={earlier ?? []}
                owner={role === "owner"}
                withdrawn={() => {
                  say(
                    t("adminRecord.proposalWithdrawn", {
                      defaultValue:
                        "Proposal withdrawn. You can send a new one.",
                    }),
                    "approved",
                  );
                  refresh();
                }}
              />
            </section>
          )}
          {(settled || !agreeing) && (
            <Card
              name="messages"
              title={t("workspace.section.messages", {
                defaultValue: "Messages",
              })}
            >
              <Thread
                conversationID={value.conversation_id}
                admin
                embedded
                // Not while it only reads again: an open form would blink (#970).
                visible={!suspended}
                readOnScreen
              />
            </Card>
          )}
          {canPropose && (
            <section
              className="ui-card submission-agreement"
              data-section="agreement"
              data-edit-entry
              data-money-card="true"
              aria-labelledby="submission-propose"
              tabIndex={-1}
            >
              <ProposeAgreement
                id={row.id}
                version={row.version}
                sent={() => {
                  say(
                    t("adminRecord.termsSent", {
                      defaultValue:
                        "Terms sent. The seller reviews the net wallet credit and terms before accepting.",
                    }),
                    "open",
                  );
                  refresh();
                }}
              />
            </section>
          )}
          {!current && !!earlier?.length && (
            <Card
              name="earlier"
              money
              title={t("resale:agreement.earlier", {
                defaultValue: "Earlier proposals",
              })}
            >
              <EarlierList
                offers={earlier}
                admin
                submission={row}
                heldAction={
                  held &&
                  role === "owner" && (
                    <WithdrawProposal
                      key={`${held.id}:${String(held.version)}`}
                      offer={held}
                      held
                      withdrawn={() => {
                        say(
                          t("event.proposalWithdrawn", {
                            defaultValue: "PLAYORA withdrew the proposal",
                          }),
                          row.state,
                        );
                        refresh();
                      }}
                    />
                  )
                }
              />
            </Card>
          )}
        </div>
        <div className="submission-column">
          {notice && <Result key={notice.at}>{notice.text}</Result>}
          {progress.error ? (
            <RegionError
              error={progress.error}
              message={t("sellingProgress.nextStepUnavailable", {
                defaultValue:
                  "We could not check the next step. Your saved account details are unchanged.",
              })}
              retry={progress.reload}
              busy={progress.loading}
            />
          ) : null}
          {row.state === "submitted" ? (
            <ReviewDecision
              value={value}
              decided={decided}
              held={held && (role === "owner" ? "owner" : "administrator")}
            />
          ) : stage && progress.data ? (
            <StaffNextStep
              value={value}
              stage={stage}
              progress={progress.data}
              last={earlier?.find(
                (offer) => offer.id === progress.data?.offer_id,
              )}
              owner={role === "owner"}
              canPropose={canPropose}
            >
              {undecided && (
                <>
                  {!canPropose && <PhoneEditNote />}
                  <div data-edit-entry>
                    <Disclosure
                      summary={t("adminRecord.changeDecision", {
                        defaultValue: "Change the review decision",
                      })}
                    >
                      <ReviewDecision
                        value={value}
                        decided={decided}
                        embedded
                      />
                    </Disclosure>
                  </div>
                </>
              )}
            </StaffNextStep>
          ) : (
            !progress.error && (
              <Loading
                compact
                label={t("sellingProgress.loadingAccountSaleProgress", {
                  defaultValue: "Loading account sale progress",
                })}
              />
            )
          )}
          {!!progress.data &&
            (progress.data.listing_state === "sold" ||
              !!progress.data.payout_state) && (
              <StaffPayout
                key={progress.data.payout_state}
                id={row.id}
                paid={progress.data.payout_state === "confirmed"}
              />
            )}
          {settled &&
            row.state === "needs_information" &&
            value.note.trim() && (
              <Card
                name="changes"
                title={t("workspace.requestedChanges", {
                  defaultValue: "Requested changes",
                })}
              >
                <p className="staff-small" dir="auto">
                  {t("recordParts.reasonGiven", {
                    defaultValue: "Reason given: {{reason}}",
                    reason: value.note,
                  })}
                </p>
                <p className="staff-small staff-subtle">
                  {t("recordParts.statusValue", {
                    defaultValue: "Status: {{status}}",
                    status: stateLabel(row.state, t),
                  })}
                  {separator}
                  <LocalTime value={row.updated_at} />
                </p>
              </Card>
            )}
          {/* Last, once the cards above it have their size. */}
          {(settled || row.state === "submitted") && (
            <Card
              name="activity"
              title={t("recordParts.submissionHistory", {
                defaultValue: "Submission history",
              })}
            >
              <HistoryPages
                resource={history}
                after={after}
                setAfter={setAfter}
                admin
              />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function Answers({ value }: { value: Submission }) {
  const { t, locale } = useI18n("submissions");
  const fields = value.offer.configuration.intake?.fields.filter(
    (field) => value.answers[field.key] !== undefined,
  );
  if (!fields?.length) return null;
  return (
    <dl className="staff-facts submission-facts">
      {fields.map((field) => {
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
  );
}

type Decision = "clarify" | "approve_review" | "reject";

/** What just happened: the form or card that did it is gone, so this has focus. */
function Result({ children }: { children: string }) {
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // After a dialog's focus return has settled.
    const frame = requestAnimationFrame(() => {
      result.current?.focus();
      result.current?.scrollIntoView({ block: "nearest" });
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [children]);
  return (
    <div ref={result} tabIndex={-1} className="submission-result">
      <Note tone="info">{children}</Note>
    </div>
  );
}

/** The staff decision before any commercial acceptance. */
export function ReviewDecision({
  value,
  decided,
  embedded = false,
  held,
}: {
  value: Submission;
  decided: (action: Decision) => void;
  /** Inside the next step, where a decision can still be changed. */
  embedded?: boolean;
  /** Who reads that approving reopens the proposal on hold. */
  held?: "owner" | "administrator" | undefined;
}) {
  const { t } = useI18n("submissions");
  const row = value.submission;
  const heading = useId();
  const [note, setNote] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState<Decision | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const keep = useRef<HTMLButtonElement>(null);
  async function change(action: Decision) {
    setBusy(action);
    setError(null);
    try {
      requireText("note", note, undefined, undefined, t);
      await post(
        `/admin/submissions/${row.id}/${action}`,
        { version: row.version, note },
        submissionSchema,
      );
      setNote("");
      decided(action);
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(null);
    }
  }
  const saving = t("adminRecord.saving", { defaultValue: "Saving…" });
  const action = (
    decision: Decision,
    variant: "primary" | "secondary" | "destructive",
    label: string,
    press: () => void,
    describedBy?: string,
  ) => (
    <Button
      aria-describedby={describedBy}
      variant={variant}
      busy={busy === decision}
      busyLabel={saving}
      disabled={!!busy && busy !== decision}
      onClick={press}
    >
      {label}
    </Button>
  );
  const form = (
    <>
      <div className="submission-decision" data-edit-entry>
        <p className="staff-small staff-subtle">
          {t("recordParts.beforeCommercialAcceptance", {
            defaultValue: "Before commercial acceptance",
          })}
        </p>
        <ActionFields error={error} busy={!!busy}>
          <ErrorNotice error={error} />
          <Text
            name="note"
            label={t("recordParts.sellerVisibleReviewReason", {
              defaultValue: "Seller-visible review reason",
            })}
            value={note}
            change={setNote}
            multiline
          />
          {held && (
            <div id={`${heading}-held`}>
              <Note tone="warning">
                {held === "owner"
                  ? t("adminRecord.approvingReopensTheProposal", {
                      defaultValue:
                        "The seller can accept the proposal on hold as soon as you approve.",
                    })
                  : t("adminRecord.approvingReopensAskTheOwner", {
                      defaultValue:
                        "The seller can accept the proposal on hold as soon as you approve. If the terms should change, ask the owner to withdraw the proposal first.",
                    })}
              </Note>
            </div>
          )}
          <div
            role="group"
            className="submission-actions"
            aria-labelledby={`${heading}-actions`}
          >
            <span id={`${heading}-actions`} className="staff-h4">
              {t("recordParts.reviewActions", {
                defaultValue: "Review actions",
              })}
            </span>
            {row.state !== "needs_information" &&
              action(
                "clarify",
                "secondary",
                t("recordParts.requestAccountInformation", {
                  defaultValue: "Request account information",
                }),
                () => void change("clarify"),
              )}
            {row.state === "submitted" &&
              action(
                "approve_review",
                "primary",
                t("recordParts.approveReviewPendingTerms", {
                  defaultValue: "Approve review pending terms",
                }),
                () => void change("approve_review"),
                held && `${heading}-held`,
              )}
            {action(
              "reject",
              "destructive",
              t("recordParts.rejectAccountSubmission", {
                defaultValue: "Reject account submission",
              }),
              () => {
                // The reason is checked first, so the confirm never opens
                // for a decision the server would refuse.
                try {
                  requireText("note", note, undefined, undefined, t);
                } catch (cause) {
                  setError(cause);
                  return;
                }
                setError(null);
                setRejecting(true);
              },
            )}
          </div>
        </ActionFields>
        <Note tone="info">
          {t("recordParts.thisDecisionDoesNotVerifyATransfer", {
            defaultValue:
              "This decision does not verify a transfer, publish a listing, accept commercial terms or create a payout.",
          })}
        </Note>
      </div>
      {rejecting && (
        <Dialog
          role="alertdialog"
          aria-describedby={`${heading}-reject`}
          size="md"
          className="staff-dialog"
          title={t("recordParts.rejectThisAccountSubmission", {
            defaultValue: "Reject this account submission?",
          })}
          closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
          initialFocus={keep}
          returnFocus
          onCancel={() => {
            setRejecting(false);
          }}
        >
          <p className="staff-muted" id={`${heading}-reject`}>
            {t("recordParts.theSellerSeesYourReason", {
              defaultValue: "The seller sees your reason.",
            })}
          </p>
          <div className="staff-dialog-foot">
            <button
              ref={keep}
              type="button"
              className="btn"
              data-variant="quiet"
              onClick={() => {
                setRejecting(false);
              }}
            >
              {t("recordParts.keepReviewing", {
                defaultValue: "Keep reviewing",
              })}
            </button>
            <Button
              variant="destructive"
              busy={busy === "reject"}
              onClick={() => {
                setRejecting(false);
                void change("reject");
              }}
            >
              {t("recordParts.rejectAccountSubmission", {
                defaultValue: "Reject account submission",
              })}
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
  if (embedded) return form;
  return (
    <section className="ui-card" aria-labelledby={heading}>
      <CardHead
        id={heading}
        title={t("recordParts.reviewDecision", {
          defaultValue: "Review decision",
        })}
      />
      {/* Round 11 (J2): below 768 the decision is not offered; its status and
          any reason already given stay readable. */}
      <div className="submission-phone" data-phone-only>
        <PhoneEditNote />
        <p className="staff-small">
          {t("recordParts.statusValue", {
            defaultValue: "Status: {{status}}",
            status: stateLabel(row.state, t),
          })}
        </p>
      </div>
      {form}
    </section>
  );
}
