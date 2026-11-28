import { Disclosure } from "../ui/primitives/disclosure";
import { PhoneEditNote } from "../admin/editor-lock";
import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { z } from "../validation";
import { Action, Check, ErrorNotice, Text } from "../catalog/controls";
import { APIError, post } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { sessionEventMatches } from "../identity/portal";
import { Link } from "../portal-router";
import {
  ActionFields,
  rejectInvalidFields,
  requireText,
} from "../ui/action-fields";
import { useRecordDraft } from "../ui/record-drafts";
import { SupplierRecipient } from "./supplier-recipient";
import { EvidenceChoice } from "./delivery-evidence";
import { WorkspaceDialog } from "../ui/detail-dialog";
import "../orders/progressive-details.css";

import {
  FailureCredit,
  RefundDecision,
  NoRefundReview,
} from "./refund-decision";
import { shopRefundSchema } from "./model";
export const resolutionSchema = z.object({
  wallet_refund: shopRefundSchema.optional(),
  state: z.enum(["", "processing", "completed", "failed"]),
  version: z.number().int(),
  order_version: z.number().int(),
  can_claim_manual: z.boolean(),
  can_complete: z.boolean(),
  can_fail: z.boolean(),
  blocked: z.string(),
  proof_message_id: z.string(),
  note: z.string(),
  customer_message: z.string(),
  uncertain_outcome: z.boolean(),
});
type Resolution = z.infer<typeof resolutionSchema>;
type ResolutionAction = "claim_manual" | "complete" | "fail";
const acceptedSchema = z.object({ accepted: z.literal(true) });
const headings = new Map<ResolutionAction, string>([
  ["claim_manual", "Take over delivery"],
  ["complete", "Record completed delivery"],
  ["fail", "Mark order failed"],
]);
const descriptions = new Map<ResolutionAction, string>([
  [
    "claim_manual",
    "Deliver this order yourself. Offered only when the supplier can no longer deliver it. No new supplier order is submitted and the customer is not charged again.",
  ],
  [
    "complete",
    "Record that the customer actually received the full order, for example after the supplier confirmed delivery or staff delivered it. Select internal staff proof saved in this order’s Messages. Nothing is purchased and the customer is not charged again.",
  ],
  [
    "fail",
    "Explain the failure to the customer. Select the refund box to credit the remaining paid amount to their wallet.",
  ],
]);
function blockedGuidance(blocked: string) {
  switch (blocked) {
    case "order_completed":
      return "This order is complete. No delivery decision is needed.";
    case "order_closed":
      return "This order is closed. Review its refund history to check approved credits.";
    case "checking":
      return "A supplier status check is running. Refresh in a moment to see the available actions.";
    case "payment_or_order_hold":
      return "A payment hold or service case affects this order. Resolve it first.";
    case "awaiting_payment":
      return "Waiting for verified payment. Nothing has been purchased.";
    default:
      return "No staff decision is available yet. Use Check supplier status, or open Supplier diagnostics and history.";
  }
}

export function SupplierResolution({
  orderID,
  version,
  value,
  disabled,
  refresh,
  notice,
  lateEvidence = false,
}: {
  lateEvidence?: boolean;
  orderID: string;
  version: number;
  value: Resolution;
  disabled: boolean;
  refresh: () => void;
  notice: (value: string) => void;
}) {
  const identity = useContext(AuthorizedIdentity);
  const user = identity?.session.user;
  const allowed =
    identity?.session.portal === "admin" &&
    !identity.session.mfa_required &&
    !!user &&
    ["owner", "administrator"].includes(user.role);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [action, setAction] = useState<ResolutionAction | null>(null),
    [note, setNote] = useState(""),
    [message, setMessage] = useState(""),
    [confirmed, setConfirmed] = useState(false),
    [accepted, setAccepted] = useState(false),
    [refund, setRefund] = useState(""),
    [refundToken, setRefundToken] = useState(""),
    [noRefundReviewed, setNoRefundReviewed] = useState(false),
    [proof, setProof] = useState(""),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [lost, setLost] = useState(false);
  const generation = useRef(0);
  const invalidate = useCallback(() => {
    generation.current++;
  }, []);
  const alive = useRef(true),
    lock = useRef(false),
    requestID = useRef(""),
    sectionHeading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  const identityKey = `${identity?.session.portal ?? ""}:${user?.id ?? ""}:${user?.role ?? ""}`;
  const initialIdentity = useRef(identityKey);
  useRecordDraft(!!action && (!!note || !!message || !!proof), busy);
  useLayoutEffect(() => {
    if (identityKey !== initialIdentity.current) {
      generation.current++;
      setLost(true);
      setNote("");
      setMessage("");
      setProof("");
    }
  }, [identityKey]);
  useEffect(() => {
    alive.current = true;
    const changed = (event: Event) => {
      if (sessionEventMatches(event, "admin")) {
        generation.current++;
        setLost(true);
        setAction(null);
        setNote("");
        setMessage("");
        setProof("");
        setError(null);
      }
    };
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      invalidate();
      alive.current = false;
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, [invalidate]);
  if (!allowed || lost) return null;
  const choices: ResolutionAction[] = [
    ...(value.can_claim_manual ? ["claim_manual" as const] : []),
    ...(value.can_complete ? ["complete" as const] : []),
    ...(value.can_fail ? ["fail" as const] : []),
  ];
  function close() {
    setAction(null);
    setReviewOpen(false);
    setNote("");
    setMessage("");
    setConfirmed(false);
    setAccepted(false);
    setRefund("");
    setRefundToken("");
    setNoRefundReviewed(false);
    setProof("");
    setError(null);
    requestID.current = "";
  }
  async function save() {
    if (
      !action ||
      !reviewOpen ||
      lock.current ||
      disabled ||
      uncertain ||
      !choices.includes(action)
    )
      return;
    lock.current = true;
    setBusy(true);
    setError(null);
    const epoch = generation.current;
    try {
      // Validate in the on-screen order so focus lands on the first field.
      if (action === "fail") requireText("customer_message", message, 10, 600);
      requireText("note", note, 10, 2000);
      if (action === "fail" && !refund && !noRefundReviewed)
        rejectInvalidFields([
          {
            path: "no_refund_review",
            message:
              "Review the customer-facing explanation for issuing no refund.",
          },
        ]);
      if (action === "complete") requireText("proof_message_id", proof, 1, 100);
      if (action === "complete" && !confirmed)
        rejectInvalidFields([
          {
            path: "confirm_delivered",
            message: "Confirm the customer received the full order.",
          },
        ]);
      if (action === "fail" && value.uncertain_outcome && !accepted)
        rejectInvalidFields([
          {
            path: "accept_uncertain",
            message: "Confirm you understand the supplier may still deliver.",
          },
        ]);
      if (
        action === "fail" &&
        refund &&
        (value.wallet_refund?.remaining_minor !== refund ||
          value.wallet_refund.review_token !== refundToken)
      )
        rejectInvalidFields([
          {
            path: "refund",
            message: "Review the updated refund amount before confirming.",
          },
        ]);
      if (!requestID.current) requestID.current = crypto.randomUUID();
      await post(
        `/admin/orders/${orderID}/shop/supplier/resolve`,
        {
          version,
          order_version: value.order_version,
          request_id: requestID.current,
          action,
          note: note.trim(),
          customer_message: action === "fail" ? message.trim() : "",
          confirm_delivered: action === "complete" && confirmed,
          accept_uncertain: action === "fail" && accepted,
          refund: action === "fail" && !!refund,
          ...(action === "fail" && refund
            ? { refund_minor: refund, refund_token: refundToken }
            : {}),
          proof_message_id: action === "complete" ? proof : "",
        },
        acceptedSchema,
        "admin",
        () => alive.current && epoch === generation.current,
      );
      if (!alive.current || epoch !== generation.current) return;
      notice(
        action === "claim_manual"
          ? "Delivery is now managed by staff. Automated purchasing is stopped for this order."
          : action === "complete"
            ? "Completed delivery recorded."
            : refund
              ? "The delivery was marked failed. The approved refund was credited to the customer’s wallet."
              : "The delivery was marked failed without a refund.",
      );
      close();
      refresh();
    } catch (cause) {
      if (!alive.current || epoch !== generation.current) return;
      setError(cause);
      const known =
        cause instanceof APIError &&
        ((cause.status >= 400 && cause.status < 500) ||
          cause.code === "verification_cancelled" ||
          cause.issues.length > 0);
      if (!known) setUncertain(true);
    } finally {
      lock.current = false;
      if (alive.current && epoch === generation.current) setBusy(false);
    }
  }
  return (
    <section
      className="supplier-resolution"
      aria-labelledby={`${id}-resolution`}
    >
      <h4 ref={sectionHeading} tabIndex={-1} id={`${id}-resolution`}>
        Resolve delivery
      </h4>
      {value.state === "processing" && (
        <>
          <p>
            Staff are managing this delivery. Automated purchasing is stopped.
          </p>
          {value.can_complete && (
            <SupplierRecipient orderID={orderID} disabled={disabled || busy} />
          )}
        </>
      )}
      {(value.state === "completed" || value.state === "failed") && (
        <p>
          {value.state === "completed"
            ? "Completed delivery recorded by staff."
            : "Delivery marked failed by staff."}
        </p>
      )}
      {value.state === "failed" && (
        <FailureCredit quote={value.wallet_refund} />
      )}
      {lateEvidence && (
        <p>
          This decision stands. If the customer received more than expected,
          follow up in Messages. Review the wallet credit recorded with the
          failure before approving any additional refund.
        </p>
      )}
      {value.note && (
        <Disclosure
          className="order-detail-disclosure"
          summary="Internal decision note"
        >
          <p className="supplier-resolution-note">{value.note}</p>
        </Disclosure>
      )}
      {value.customer_message && (
        <p className="supplier-resolution-note">
          <strong>
            {value.state === "failed"
              ? "Reason shown to customer:"
              : "Shown to customer:"}
          </strong>{" "}
          {value.customer_message}
        </p>
      )}
      {!choices.length && !value.state && (
        <p className="quiet">{blockedGuidance(value.blocked)}</p>
      )}
      {/* Round 14 (S2): not offered on a phone (R-088). */}
      {choices.length > 0 && (
        <div data-phone-only>
          <PhoneEditNote />
        </div>
      )}
      {choices.length > 0 && (
        <div className="button-row" data-edit-entry>
          {choices.map((choice) => (
            <button
              key={choice}
              type="button"
              className="button secondary"
              disabled={disabled || busy || (uncertain && action !== choice)}
              aria-haspopup="dialog"
              onClick={() => {
                if (action !== choice) {
                  setAction(choice);
                  setError(null);
                  requestID.current = "";
                }
                setReviewOpen(true);
              }}
            >
              {headings.get(choice)}
            </button>
          ))}
        </div>
      )}
      {uncertain && !reviewOpen && (
        <p role="alert">
          Couldn’t confirm the update. Refresh delivery before trying another
          action.
        </p>
      )}
      <WorkspaceDialog
        money={action === "fail"}
        open={reviewOpen && !!action}
        title={headings.get(action ?? "claim_manual") ?? "Delivery decision"}
        description={
          <p className="order-record-reference">
            Order <code>{orderID}</code>
          </p>
        }
        onClose={() => {
          setReviewOpen(false);
        }}
        busy={busy}
        fallbackFocus={sectionHeading}
      >
        {action && (
          <ActionFields error={error} busy={busy}>
            <form
              id={id}
              className="supplier-resolution-form"
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
            >
              <p>{descriptions.get(action)}</p>
              <fieldset
                disabled={
                  disabled || busy || uncertain || !choices.includes(action)
                }
              >
                {action === "fail" && (
                  <Text
                    name="customer_message"
                    label="Reason shown to the customer"
                    value={message}
                    change={(text) => {
                      setMessage(text);
                      setNoRefundReviewed(false);
                      requestID.current = "";
                    }}
                    multiline
                    maxLength={600}
                    help="10–600 characters, shown exactly as written. Don’t mention suppliers, balances, costs or internal errors."
                  />
                )}
                <Text
                  name="note"
                  label="Internal note (staff only)"
                  value={note}
                  change={(text) => {
                    setNote(text);
                    requestID.current = "";
                  }}
                  multiline
                  maxLength={2000}
                  help="10–2,000 characters. Never shown to the customer. Keep credentials out."
                />
                {action === "fail" && (
                  <RefundDecision
                    quote={value.wallet_refund}
                    selected={refund}
                    selectedToken={refundToken}
                    change={(minor, token) => {
                      setRefund(minor);
                      setRefundToken(token);
                      setNoRefundReviewed(false);
                      requestID.current = "";
                    }}
                    refresh={refresh}
                  />
                )}
                {action === "fail" && !refund && (
                  <NoRefundReview
                    value={noRefundReviewed}
                    change={setNoRefundReviewed}
                  />
                )}
                {action === "fail" && value.uncertain_outcome && (
                  <Check
                    name="accept_uncertain"
                    label="I understand some or all of this order may still reach the customer"
                    value={accepted}
                    change={(next) => {
                      setAccepted(next);
                      requestID.current = "";
                    }}
                  />
                )}
                {action === "complete" && (
                  <>
                    <EvidenceChoice
                      id={orderID}
                      user={user.id}
                      chosen={proof}
                      choose={(value) => {
                        setProof(value);
                        requestID.current = "";
                      }}
                    />
                    <Link to={`/admin/orders/${orderID}?section=messages`}>
                      Open order messages
                    </Link>
                    <Check
                      name="confirm_delivered"
                      label="I confirmed the customer received the full order"
                      value={confirmed}
                      change={(next) => {
                        setConfirmed(next);
                        requestID.current = "";
                      }}
                    />
                  </>
                )}
              </fieldset>
              {uncertain ? (
                <p role="alert">
                  Couldn’t confirm the update. Refresh delivery before trying
                  another action.
                </p>
              ) : (
                <ErrorNotice error={error} hideIssues />
              )}
              <div className="button-row">
                <button
                  type="submit"
                  className="button"
                  data-variant={action === "fail" ? "destructive" : undefined}
                  disabled={
                    disabled || busy || uncertain || !choices.includes(action)
                  }
                >
                  {busy
                    ? "Saving decision…"
                    : `Confirm: ${(headings.get(action) ?? "delivery decision").toLowerCase()}`}
                </button>
                <Action
                  disabled={busy}
                  onClick={() => {
                    setReviewOpen(false);
                  }}
                  variant="secondary"
                >
                  Close review
                </Action>
              </div>
            </form>
          </ActionFields>
        )}
      </WorkspaceDialog>
    </section>
  );
}
