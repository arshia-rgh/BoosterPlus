import { Link, useLocation, type Location } from "../portal-router";
import { useEffect, useRef, useState } from "react";
import { Action, Check, ErrorNotice, Issues, Text } from "../catalog/controls";
import { APIError, post } from "../identity/api";
import { FieldValidation, focusValidationTarget } from "../ui/form-validation";
import { boundedTextIssue, useEditorValidation } from "../ui/editor-validation";
import { useResource } from "../orders/resource";
import { deliverySchema } from "./model";
import { denied } from "../support/chat-state";
import { ProductTerms } from "./market";
import { WorkspaceDialog } from "../ui/detail-dialog";
import { useRecordDraft } from "../ui/record-drafts";
import "../orders/progressive-details.css";

export default function AccountDelivery({
  id,
  admin,
  owner = false,
  paid,
  changed,
  visible = true,
}: {
  visible?: boolean;
  id: string;
  admin: boolean;
  owner?: boolean;
  paid: boolean;
  changed: () => void;
}) {
  const location: Location<unknown> = useLocation();
  const base = `${admin ? "/admin" : ""}/account-orders/${id}`,
    resource = useResource(`${base}/delivery`, deliverySchema);
  const wasVisible = useRef(visible);
  const reloadDelivery = resource.reload;
  useEffect(() => {
    if (visible && !wasVisible.current) reloadDelivery();
    wasVisible.current = visible;
  }, [visible, reloadDelivery]);
  const [note, setNote] = useState(""),
    [accept, setAccept] = useState(false),
    [busy, setBusy] = useState(false),
    [completed, setCompleted] = useState<{ path: string; text: string } | null>(
      null,
    ),
    [error, setError] = useState<unknown>(null);
  const [review, setReview] = useState<"handover" | "receipt" | null>(null);
  const receiptTrigger = useRef<HTMLButtonElement>(null);
  const sectionHeading = useRef<HTMLHeadingElement>(null);
  useRecordDraft(!!note || accept, busy);
  const lock = useRef(false);
  const fields = useEditorValidation();
  const resultPanel = useRef<HTMLElement>(null),
    focusResult = useRef(false);
  const completion = completed?.path === base ? completed.text : "";
  const accessDenied = denied(resource.error) || denied(error);
  const acceptanceContext = `${base}:${String(resource.data?.version)}:${String(resource.data?.secret.version)}:${String(paid)}:${String(resource.data?.active_case)}`;
  const [reviewedContext, setReviewedContext] = useState(acceptanceContext);
  if (reviewedContext !== acceptanceContext) {
    setReviewedContext(acceptanceContext);
    if (accept) setAccept(false);
  }
  if (
    review &&
    (!visible ||
      accessDenied ||
      resource.error ||
      (review === "receipt" &&
        (!paid ||
          resource.data?.active_case ||
          resource.data?.state !== "delivered")))
  ) {
    setReview(null);
  }
  useEffect(() => {
    if (
      visible &&
      !busy &&
      !resource.loading &&
      !accessDenied &&
      completion &&
      focusResult.current
    ) {
      focusResult.current = false;
      focusValidationTarget(resultPanel.current);
    }
  }, [visible, busy, resource.loading, accessDenied, completion]);
  if (accessDenied && (note || accept || completed)) {
    setNote("");
    setAccept(false);
    setCompleted(null);
  }
  async function act(action = admin ? "deliver" : "acknowledge") {
    if (
      !visible ||
      !resource.data ||
      resource.data.active_case ||
      !!resource.error ||
      denied(error) ||
      resource.loading ||
      lock.current ||
      !paid ||
      !accept ||
      (!admin && review !== "receipt") ||
      (admin
        ? resource.data.state !== "pending"
        : resource.data.state !== "delivered") ||
      (admin &&
        action === "deliver" &&
        resource.data.secret.state !== "active") ||
      (action === "takeover" &&
        (!admin || !owner || resource.data.version <= 0))
    )
      return;
    if (!fields.check(boundedTextIssue("instructions", note, 10, 4000))) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setCompleted(null);
    try {
      await post(
        `${base}/delivery/${action}`,
        {
          version: resource.data.version,
          secret_version: resource.data.secret.version,
          instructions: note,
          accept,
        },
        deliverySchema,
      );
      setAccept(false);
      setNote("");
      setReview(null);
      focusResult.current = true;
      setCompleted({
        path: base,
        text:
          action === "acknowledge"
            ? "Your receipt acknowledgment was saved."
            : action === "takeover"
              ? "The pending transfer takeover was saved."
              : "Account access was marked as delivered.",
      });
      resource.reload();
      changed();
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) fields.check(cause.issues);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const row = resource.error || denied(error) ? null : resource.data;
  return (
    <FieldValidation value={fields.validation}>
      <section
        className={admin ? undefined : "order-layered-section"}
        aria-label="Account ownership delivery"
      >
        {admin ? (
          <h2 ref={sectionHeading} tabIndex={-1}>
            Account ownership delivery
          </h2>
        ) : (
          <div className="order-section-heading">
            <h2 ref={sectionHeading} tabIndex={-1}>
              Account delivery
            </h2>
            <Action
              variant="secondary"
              disabled={resource.loading || busy}
              onClick={() => {
                setError(null);
                fields.check([]);
                resource.reload();
              }}
            >
              Refresh account delivery
            </Action>
          </div>
        )}
        {completion && !accessDenied && (
          <section
            aria-label="Account transfer result"
            ref={resultPanel}
            tabIndex={-1}
          >
            <p role="status">{completion}</p>
            <p>
              {resource.loading
                ? "Checking the latest delivery status…"
                : resource.error
                  ? "The refreshed delivery status is unavailable. Refresh account delivery to check it."
                  : "The latest transfer details are shown below. Your agreed support and dispute terms remain available."}
            </p>
          </section>
        )}
        {admin && (
          <p>
            <Link
              to="?section=messages&channel=support"
              state={location.state}
              preventScrollReset
            >
              Add delivery evidence or message the buyer
            </Link>
          </p>
        )}
        {!review && (
          <>
            <ErrorNotice error={resource.error ?? error} hideIssues />
            <Issues issues={fields.issues} />
          </>
        )}
        {admin && (
          <Action
            disabled={resource.loading}
            onClick={() => {
              setError(null);
              fields.check([]);
              resource.reload();
            }}
          >
            Refresh account delivery
          </Action>
        )}
        {resource.loading && <p role="status">Checking account transfer…</p>}
        {row && (
          <>
            <p className="order-state-label" role="status">
              {admin
                ? `Transfer: ${row.state}`
                : row.active_case
                  ? "Access paused"
                  : row.state === "delivered"
                    ? "Account access ready"
                    : row.state === "acknowledged"
                      ? "Receipt confirmed"
                      : "Preparing account access"}
            </p>
            <p className="seller-next-step">
              {row.active_case
                ? "Account access is paused while PLAYORA reviews the open case. Your recorded delivery and receipt remain unchanged."
                : !paid
                  ? "Payment must be verified and holds resolved before access is available."
                  : row.state === "pending"
                    ? "The team is preparing protected account access. You can return here when it is ready."
                    : row.state === "delivered"
                      ? "Access is ready. Follow the ownership checklist, test access, then confirm receipt."
                      : row.state === "acknowledged"
                        ? "You confirmed receipt. Keep your account secure; the agreed dispute terms remain available."
                        : "Contact support for the current ownership status."}
            </p>
            {row.active_case && (
              <p>
                <Link
                  className="button compact secondary"
                  to={admin ? "?section=payment" : "?section=help"}
                  state={location.state}
                  preventScrollReset
                >
                  {admin ? "Review payment & cases" : "View your case"}
                </Link>
              </p>
            )}
            {admin && (
              <details>
                <summary>Accepted account and sale terms</summary>
                <ProductTerms listing={row.listing} accepted />
              </details>
            )}
            {!paid && (
              <p>
                Verified payment and an order without an active hold are
                required for protected transfer.
              </p>
            )}
            {admin && <p className="payment-policy">{row.instructions}</p>}
            {admin && (
              <details>
                <summary>Buyer view preview</summary>
                <section aria-label="Private buyer delivery preview">
                  <h3>Customer view · this order</h3>
                  <p>
                    This preview stays inside the admin workspace. Protected
                    credentials are never included.
                  </p>
                  <p>
                    {row.active_case
                      ? "Account access is paused while your open case is reviewed. Your recorded delivery remains available."
                      : row.state === "pending"
                        ? "Your account is being prepared for secure delivery."
                        : row.state === "delivered"
                          ? "Your account access is ready. Verify ownership and acknowledge receipt after testing it."
                          : "Receipt is recorded. Your published support and dispute terms still apply."}
                  </p>
                  <p>{row.instructions}</p>
                </section>
              </details>
            )}
            {row.dispute_until && (
              <>
                <p>
                  {row.listing.product.commission
                    ? "Initial inspection ends"
                    : "Dispute deadline"}
                  : {new Date(row.dispute_until).toLocaleString()}
                </p>
                {row.listing.product.commission && (
                  <p>
                    Your protected refund and support rights continue under your
                    accepted terms after this initial inspection period.
                  </p>
                )}
              </>
            )}
            {admin && paid && !row.active_case && !resource.loading && (
              <p>
                <Link
                  className="button compact secondary"
                  to="?section=messages&channel=support"
                  state={location.state}
                  preventScrollReset
                >
                  Prepare or view access in chat
                </Link>
              </p>
            )}
            {!admin && (
              <section className="order-access-step">
                <h3 className="order-step-heading">
                  {paid && !row.active_case && row.state === "delivered" && (
                    <span className="order-step-number" aria-hidden="true">
                      1
                    </span>
                  )}
                  <span>
                    {paid && !row.active_case
                      ? "Open your private account access"
                      : "Account handover instructions"}
                  </span>
                </h3>
                <p>
                  {paid && !row.active_case
                    ? "Check the private access details and complete the handover steps."
                    : "Read the recorded handover steps while your access is unavailable."}
                </p>
                <div className="button-row">
                  {paid && !row.active_case && !resource.loading && (
                    <Link
                      className="button"
                      to="?section=messages&channel=support"
                      state={location.state}
                      preventScrollReset
                    >
                      View account access in chat
                    </Link>
                  )}
                  <button
                    className="button secondary"
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => {
                      setReview("handover");
                    }}
                  >
                    Read handover steps
                  </button>
                </div>
              </section>
            )}
            {paid && !row.active_case && admin && row.state === "pending" && (
              <fieldset disabled={busy || resource.loading || !visible}>
                <legend>Confirm protected transfer</legend>
                <Text
                  name="instructions"
                  label="Buyer ownership checklist"
                  value={note}
                  change={setNote}
                  multiline
                  help="Use 10–4,000 characters. Ordinary instructions only; never include credentials here."
                />
                <Check
                  name="accept"
                  label="I verified the buyer bundle and ownership checklist"
                  value={accept}
                  change={setAccept}
                />
                <Action
                  disabled={!accept || row.secret.state !== "active"}
                  onClick={() => void act()}
                >
                  Deliver account access
                </Action>
                {owner && row.version > 0 && (
                  <Action
                    disabled={!accept}
                    onClick={() => void act("takeover")}
                  >
                    Take over pending transfer and revoke prior bundle
                  </Action>
                )}
              </fieldset>
            )}
            {paid &&
              !row.active_case &&
              !admin &&
              row.state === "delivered" && (
                <div className="order-next-action">
                  <h3 className="order-step-heading">
                    <span className="order-step-number" aria-hidden="true">
                      2
                    </span>
                    <span>Confirm receipt when access works</span>
                  </h3>
                  <p>
                    Test the account and follow the handover steps before
                    confirming.
                  </p>
                  {row.listing.product.commission && (
                    <p>
                      Your accepted {row.listing.product.dispute_hours}-hour
                      inspection period starts after acknowledgement. Any later
                      existing deadline is preserved.
                    </p>
                  )}
                  <button
                    ref={receiptTrigger}
                    type="button"
                    className="button"
                    aria-haspopup="dialog"
                    disabled={busy || resource.loading || !visible}
                    onClick={() => {
                      setReview("receipt");
                    }}
                  >
                    Review &amp; confirm receipt
                  </button>
                </div>
              )}
            {!admin && (
              <details className="order-detail-disclosure">
                <summary>Accepted account and sale terms</summary>
                <ProductTerms listing={row.listing} accepted />
              </details>
            )}
            {!admin && (
              <>
                <WorkspaceDialog
                  open={review === "handover" && visible}
                  title="Handover steps"
                  onClose={() => {
                    setReview(null);
                  }}
                  fallbackFocus={sectionHeading}
                >
                  <p className="payment-policy">{row.instructions}</p>
                  <details className="order-detail-disclosure">
                    <summary>
                      Accepted ownership and transfer requirements
                    </summary>
                    <p className="payment-policy">
                      {row.listing.product.transfer_requirements}
                    </p>
                  </details>
                  <Link
                    className="button secondary"
                    to="?section=messages&channel=support"
                    state={location.state}
                    preventScrollReset
                  >
                    Open this order’s Messages
                  </Link>
                </WorkspaceDialog>
                <WorkspaceDialog
                  open={
                    review === "receipt" &&
                    visible &&
                    paid &&
                    !row.active_case &&
                    row.state === "delivered"
                  }
                  title="Confirm account receipt"
                  description={
                    <p className="order-record-reference">
                      Order <code>{id}</code>
                    </p>
                  }
                  onClose={() => {
                    setReview(null);
                  }}
                  busy={busy}
                  returnFocus={receiptTrigger}
                  fallbackFocus={sectionHeading}
                >
                  <p>
                    Confirm only after you can access the purchased account.
                  </p>
                  {row.listing.product.commission && (
                    <p className="order-notice">
                      Your accepted {row.listing.product.dispute_hours}-hour
                      inspection period starts after acknowledgement. Any later
                      existing deadline is preserved.
                    </p>
                  )}
                  {row.dispute_until && (
                    <p>
                      Existing{" "}
                      {row.listing.product.commission
                        ? "inspection"
                        : "dispute"}{" "}
                      deadline:{" "}
                      <time dateTime={row.dispute_until}>
                        {new Date(row.dispute_until).toLocaleString()}
                      </time>
                      .
                    </p>
                  )}
                  <p className="payment-policy">
                    {row.listing.product.acknowledgement_terms}
                  </p>
                  <details className="order-detail-disclosure">
                    <summary>Read the full accepted agreement</summary>
                    <ProductTerms listing={row.listing} accepted />
                  </details>
                  <ErrorNotice error={error} hideIssues />
                  <Issues issues={fields.issues} />
                  <fieldset disabled={busy || resource.loading || !visible}>
                    <legend className="sr-only">
                      Confirm you received ownership
                    </legend>
                    <Text
                      name="instructions"
                      label="Your acknowledgement note"
                      value={note}
                      change={setNote}
                      multiline
                      help="Use 10–4,000 characters. Ordinary instructions only; never include credentials here."
                    />
                    <Check
                      name="accept"
                      label="I received and tested account access and accept the acknowledgement terms"
                      value={accept}
                      change={setAccept}
                    />
                    <Action disabled={!accept} onClick={() => void act()}>
                      Acknowledge account received
                    </Action>
                  </fieldset>
                </WorkspaceDialog>
              </>
            )}
            {!admin && (
              <p className="order-secondary-links">
                <Link
                  to="?section=messages&channel=support"
                  state={location.state}
                  preventScrollReset
                >
                  Ask about this delivery
                </Link>
                {" · "}
                <Link
                  to="?section=help"
                  state={location.state}
                  preventScrollReset
                >
                  Report a delivery issue
                </Link>
              </p>
            )}
          </>
        )}
      </section>
    </FieldValidation>
  );
}
