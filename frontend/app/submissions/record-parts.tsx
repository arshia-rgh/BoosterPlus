import { ConnectionNotice } from "../ui/connection-notice";
import { submissionEventMessage } from "./event-message";
import { roleLabel } from "../ui/role-label";
import { useI18n } from "../i18n/provider";
import { separator } from "../ui/separators";
import { ActionFields, requireText } from "../ui/action-fields";
import { LocalTime } from "../ui/local-time";
import { useId, useState } from "react";
import { Action, ErrorNotice, Text } from "../catalog/controls";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import {
  historySchema,
  submissionSchema,
  actionLabel,
  stateLabel,
  type Submission,
} from "./model";
import { PhoneEditNote } from "../ui/editor-lock";
import { Disclosure } from "../ui/primitives/disclosure";
import { Dialog } from "../ui/primitives/dialog";
import "../ui/leave-prompt.css";
export function History({ id, admin }: { id: string; admin: boolean }) {
  const { t } = useI18n("submissions");
  const [after, setAfter] = useState(0),
    resource = useResource(
      `${admin ? "/admin" : ""}/submissions/${id}/history?after=${String(after)}`,
      historySchema,
    );
  return (
    <section className="catalog-section">
      <h2 className="section-heading">
        {t("recordParts.submissionHistory", {
          defaultValue: "Submission history",
        })}
      </h2>
      <ErrorNotice error={resource.error} />
      {!resource.error && resource.data && (
        <>
          <ol>
            {resource.data.events.map((event) => (
              <li key={event.version}>
                <p>
                  {actionLabel(event.action, t)}
                  {separator}
                  {roleLabel(event.actor_role, t)}
                  {separator}
                  <LocalTime value={event.created_at} />
                </p>
                <p>{submissionEventMessage(event.action, event.message, t)}</p>
              </li>
            ))}
          </ol>
          {resource.data.events.length === 50 && (
            <Action
              onClick={() => {
                setAfter(resource.data?.events.at(-1)?.version ?? 0);
              }}
            >
              {t("recordParts.laterHistory", { defaultValue: "Later history" })}
            </Action>
          )}
        </>
      )}
      {after > 0 && (
        <Action
          onClick={() => {
            setAfter(0);
          }}
        >
          {t("recordParts.firstHistory", { defaultValue: "First history" })}
        </Action>
      )}
    </section>
  );
}
export function ReviewActions({
  value,
  admin,
  reload,
}: {
  value: Submission;
  admin: boolean;
  reload: () => void;
}) {
  const { t } = useI18n("submissions");
  const [note, setNote] = useState(""),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false),
    [withdrawing, setWithdrawing] = useState(false),
    [rejecting, setRejecting] = useState(false),
    rejectId = useId(),
    row = value.submission;
  async function change(action: string) {
    setBusy(true);
    setError(null);
    try {
      if (admin) requireText("note", note, undefined, undefined, t);
      await post(
        `${admin ? "/admin" : ""}/submissions/${row.id}/${action}`,
        { version: row.version, note },
        submissionSchema,
      );
      reload();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  if (
    row.state === "accepted" ||
    row.state === "withdrawn" ||
    row.state === "rejected" ||
    (admin && row.state === "draft")
  )
    return null;
  const form = (
    <ActionFields error={error} busy={busy}>
      <section className="catalog-section">
        <h2 className="section-heading">
          {admin
            ? t("recordParts.reviewDecision", {
                defaultValue: "Review decision",
              })
            : t("recordParts.beforeCommercialAcceptance", {
                defaultValue: "Before commercial acceptance",
              })}
        </h2>
        <ErrorNotice error={error} />
        {admin ? (
          <>
            <Text
              name="note"
              label={t("recordParts.sellerVisibleReviewReason", {
                defaultValue: "Seller-visible review reason",
              })}
              value={note}
              change={setNote}
              multiline
            />
            {/* Round 12 (L8): every decision is secondary; the next-step
                panel's action is the record's one primary. Reject has danger
                text and asks first, as withdrawing a review does (J7). */}
            <fieldset disabled={busy}>
              <legend>
                {t("recordParts.reviewActions", {
                  defaultValue: "Review actions",
                })}
              </legend>
              {row.state !== "needs_information" && (
                <Action
                  variant="secondary"
                  onClick={() => {
                    void change("clarify");
                  }}
                >
                  {t("recordParts.requestAccountInformation", {
                    defaultValue: "Request account information",
                  })}
                </Action>
              )}
              {row.state === "submitted" && (
                <Action
                  variant="secondary"
                  onClick={() => {
                    void change("approve_review");
                  }}
                >
                  {t("recordParts.approveReviewPendingTerms", {
                    defaultValue: "Approve review pending terms",
                  })}
                </Action>
              )}
              <button
                type="button"
                className="button compact secondary submission-reject"
                onClick={() => {
                  // The reason is checked first, so the confirm never opens
                  // for a decision the server would refuse.
                  try {
                    requireText("note", note);
                  } catch (cause) {
                    setError(cause);
                    return;
                  }
                  setError(null);
                  setRejecting(true);
                }}
              >
                {t("recordParts.rejectAccountSubmission", {
                  defaultValue: "Reject account submission",
                })}
              </button>
            </fieldset>
            {rejecting && (
              <Dialog
                role="alertdialog"
                className="leave-prompt"
                size="sm"
                aria-labelledby={`${rejectId}-title`}
                initialFocus="heading"
                returnFocus
                onCancel={() => {
                  setRejecting(false);
                }}
              >
                <h2 id={`${rejectId}-title`} tabIndex={-1}>
                  {t("recordParts.rejectThisAccountSubmission", {
                    defaultValue: "Reject this account submission?",
                  })}
                </h2>
                <ConnectionNotice />
                <p>
                  {t("recordParts.theSellerSeesYourReason", {
                    defaultValue: "The seller sees your reason.",
                  })}
                </p>
                <div className="leave-prompt-actions">
                  <button
                    type="button"
                    className="btn"
                    data-variant="primary"
                    onClick={() => {
                      setRejecting(false);
                    }}
                  >
                    {t("recordParts.keepReviewing", {
                      defaultValue: "Keep reviewing",
                    })}
                  </button>
                  <button
                    type="button"
                    className="btn leave-prompt-leave"
                    data-variant="secondary"
                    disabled={busy}
                    onClick={() => {
                      setRejecting(false);
                      void change("reject");
                    }}
                  >
                    {t("recordParts.rejectAccountSubmission", {
                      defaultValue: "Reject account submission",
                    })}
                  </button>
                </div>
              </Dialog>
            )}
            <p>
              {t("recordParts.thisDecisionDoesNotVerifyATransfer", {
                defaultValue:
                  "This decision does not verify a transfer, publish a listing, accept commercial terms or create a payout.",
              })}
            </p>
          </>
        ) : (
          <Disclosure
            summary={t("recordParts.submissionOptions", {
              defaultValue: "Submission options",
            })}
          >
            <p>
              {t("recordParts.youMayWithdrawThisSubmissionBeforeAccepting", {
                defaultValue:
                  "You may withdraw this submission before accepting any commercial agreement.",
              })}
            </p>
            <Action
              disabled={busy}
              onClick={() => {
                setWithdrawing(true);
              }}
            >
              {t("recordParts.withdrawAccountSubmission", {
                defaultValue: "Withdraw account submission",
              })}
            </Action>
            {withdrawing && (
              <fieldset disabled={busy}>
                <legend>
                  {t("recordParts.confirmWithdrawalOf", {
                    defaultValue: "Confirm withdrawal of {{title}}",
                    title: row.title,
                  })}
                </legend>
                <p>
                  {t("recordParts.thisRemovesTheAccountFromReviewBefore", {
                    defaultValue:
                      "This removes the account from review before commercial acceptance. Its history remains available. This does not cancel an accepted agreement.",
                  })}
                </p>
                <Action
                  variant="primary"
                  onClick={() => {
                    void change("withdraw");
                  }}
                >
                  {t("recordParts.confirmAccountWithdrawal", {
                    defaultValue: "Confirm account withdrawal",
                  })}
                </Action>
                <Action
                  onClick={() => {
                    setWithdrawing(false);
                  }}
                >
                  {t("recordParts.keepThisSubmission", {
                    defaultValue: "Keep this submission",
                  })}
                </Action>
              </fieldset>
            )}
          </Disclosure>
        )}
      </section>
    </ActionFields>
  );
  if (!admin) return form;
  // Round 11 (J2): on an admin phone the decision is not offered; the
  // review's status and any reason already given stay readable.
  return (
    <>
      <div data-edit-entry>{form}</div>
      <section className="catalog-section" data-phone-only>
        <h2 className="section-heading">
          {t("recordParts.reviewDecision", {
            defaultValue: "Review decision",
          })}
        </h2>
        <PhoneEditNote />
        <p>
          {t("recordParts.statusValue", {
            defaultValue: "Status: {{status}}",
            status: stateLabel(row.state, t),
          })}
        </p>
        {value.note.trim() && (
          <p dir="auto">
            {t("recordParts.reasonGiven", {
              defaultValue: "Reason given: {{reason}}",
              reason: value.note,
            })}
          </p>
        )}
      </section>
    </>
  );
}
