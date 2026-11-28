import { separator } from "../ui/separators";
import { pillText } from "../ui/list-rows";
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
import { PhoneEditNote } from "../admin/editor-lock";
import { Disclosure } from "../ui/primitives/disclosure";
import { Dialog } from "../ui/primitives/dialog";
import "../ui/leave-prompt.css";
export function History({ id, admin }: { id: string; admin: boolean }) {
  const [after, setAfter] = useState(0),
    resource = useResource(
      `${admin ? "/admin" : ""}/submissions/${id}/history?after=${String(after)}`,
      historySchema,
    );
  return (
    <section className="catalog-section">
      <h2 className="section-heading">Submission history</h2>
      <ErrorNotice error={resource.error} />
      {!resource.error && resource.data && (
        <>
          <ol>
            {resource.data.events.map((event) => (
              <li key={event.version}>
                <p>
                  {actionLabel(event.action)}
                  {separator}
                  {pillText(event.actor_role)}
                  {separator}
                  <LocalTime value={event.created_at} />
                </p>
                <p>{event.message}</p>
              </li>
            ))}
          </ol>
          {resource.data.events.length === 50 && (
            <Action
              onClick={() => {
                setAfter(resource.data?.events.at(-1)?.version ?? 0);
              }}
            >
              Later history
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
          First history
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
      if (admin) requireText("note", note);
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
          {admin ? "Review decision" : "Before commercial acceptance"}
        </h2>
        <ErrorNotice error={error} />
        {admin ? (
          <>
            <Text
              name="note"
              label="Seller-visible review reason"
              value={note}
              change={setNote}
              multiline
            />
            {/* Round 12 (L8): every decision is secondary; the next-step
                panel's action is the record's one primary. Reject has danger
                text and asks first, as withdrawing a review does (J7). */}
            <fieldset disabled={busy}>
              <legend>Review actions</legend>
              {row.state !== "needs_information" && (
                <Action
                  variant="secondary"
                  onClick={() => {
                    void change("clarify");
                  }}
                >
                  Request account information
                </Action>
              )}
              {row.state === "submitted" && (
                <Action
                  variant="secondary"
                  onClick={() => {
                    void change("approve_review");
                  }}
                >
                  Approve review pending terms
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
                Reject account submission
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
                  Reject this account submission?
                </h2>
                <p>The seller sees your reason.</p>
                <div className="leave-prompt-actions">
                  <button
                    type="button"
                    className="btn"
                    data-variant="primary"
                    onClick={() => {
                      setRejecting(false);
                    }}
                  >
                    Keep reviewing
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
                    Reject account submission
                  </button>
                </div>
              </Dialog>
            )}
            <p>
              This decision does not verify a transfer, publish a listing,
              accept commercial terms or create a payout.
            </p>
          </>
        ) : (
          <Disclosure summary="Submission options">
            <p>
              You may withdraw this submission before accepting any commercial
              agreement.
            </p>
            <Action
              disabled={busy}
              onClick={() => {
                setWithdrawing(true);
              }}
            >
              Withdraw account submission
            </Action>
            {withdrawing && (
              <fieldset disabled={busy}>
                <legend>Confirm withdrawal of {row.title}</legend>
                <p>
                  This removes the account from review before commercial
                  acceptance. Its history remains available. This does not
                  cancel an accepted agreement.
                </p>
                <Action
                  onClick={() => {
                    void change("withdraw");
                  }}
                >
                  Confirm account withdrawal
                </Action>
                <Action
                  onClick={() => {
                    setWithdrawing(false);
                  }}
                >
                  Keep this submission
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
        <h2 className="section-heading">Review decision</h2>
        <PhoneEditNote />
        <p>Status: {stateLabel(row.state)}</p>
        {value.note.trim() && <p>Reason given: {value.note}</p>}
      </section>
    </>
  );
}
