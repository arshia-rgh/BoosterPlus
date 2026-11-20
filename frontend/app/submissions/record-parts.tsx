import { submissionEventMessage } from "./event-message";
import { roleLabel } from "../admin/labels";
import { useI18n } from "../i18n/provider";
import { ActionFields, requireText } from "../ui/action-fields";
import { LocalTime } from "../ui/local-time";
import { useState } from "react";
import { Action, ErrorNotice, Text } from "../catalog/controls";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import {
  historySchema,
  submissionSchema,
  actionLabel,
  type Submission,
} from "./model";
import { Disclosure } from "../ui/primitives/disclosure";
export function History({ id, admin }: { id: string; admin: boolean }) {
  const { t } = useI18n("submissions");
  const [after, setAfter] = useState(0),
    resource = useResource(
      `${admin ? "/admin" : ""}/submissions/${id}/history?after=${String(after)}`,
      historySchema,
    );
  return (
    <section className="catalog-section">
      <h3>
        {t("recordParts.submissionHistory", {
          defaultValue: "Submission history",
        })}
      </h3>
      <ErrorNotice error={resource.error} />
      {!resource.error && resource.data && (
        <>
          <ol>
            {resource.data.events.map((event) => (
              <li key={event.version}>
                <p>
                  {actionLabel(event.action, t)} ·{" "}
                  {roleLabel(event.actor_role, t)} ·{" "}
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
  return (
    <ActionFields error={error} busy={busy}>
      <section className="catalog-section">
        <h3>
          {admin
            ? t("recordParts.reviewDecision", {
                defaultValue: "Review decision",
              })
            : t("recordParts.beforeCommercialAcceptance", {
                defaultValue: "Before commercial acceptance",
              })}
        </h3>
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
            <fieldset disabled={busy}>
              <legend>
                {t("recordParts.reviewActions", {
                  defaultValue: "Review actions",
                })}
              </legend>
              {row.state !== "needs_information" && (
                <Action
                  onClick={() => {
                    void change("clarify");
                  }}
                >
                  {t("recordParts.requestAccountInformation", {
                    defaultValue: "Request account information",
                  })}
                </Action>
              )}
              <Action
                onClick={() => {
                  void change("reject");
                }}
              >
                {t("recordParts.rejectAccountSubmission", {
                  defaultValue: "Reject account submission",
                })}
              </Action>
              {row.state === "submitted" && (
                <Action
                  onClick={() => {
                    void change("approve_review");
                  }}
                >
                  {t("recordParts.approveReviewPendingTerms", {
                    defaultValue: "Approve review pending terms",
                  })}
                </Action>
              )}
            </fieldset>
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
}
