import { useEffect, useId, useRef, useState } from "react";
import { LocalTime } from "../ui/local-time";
import { z } from "../validation";
import {
  Action,
  Check,
  ErrorNotice,
  Issues,
  Select,
  Text,
} from "../catalog/controls";
import { minorDisplay } from "../catalog/dynamic-form";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { sellerSettlementSchema, type Transfer } from "../payments/cases-model";
import { FieldValidation } from "../ui/form-validation";
import { boundedTextIssue, useEditorValidation } from "../ui/editor-validation";
import { maximumMinor } from "./market-price";
import { Link } from "../portal-router";
import { denied } from "../support/chat-state";
import { Disclosure } from "../ui/primitives/disclosure";

const reviewSchema = sellerSettlementSchema.extend({
  beneficiary: z.object({ id: z.string(), display_name: z.string() }),
  transfer_id: z.string(),
  seller_offer_id: z.string(),
  transfer_version: z.number().int(),
  refunded_minor: z.string(),
  review_token: z.string(),
  may_decide: z.boolean(),
  history: z.array(
    z.object({
      id: z.string(),
      decision: z.string(),
      original_minor: z.string(),
      payable_minor: z.string(),
      refunded_minor: z.string(),
      reason: z.string(),
      basis: z.string(),
      evidence: z.string(),
      seller_response: z.string(),
      created_at: z.string(),
    }),
  ),
});

export function SellerSettlementReview({
  transfer,
  reload,
  refreshing,
  visible = true,
  onStateChange,
}: {
  transfer: Transfer;
  reload: () => void;
  refreshing: boolean;
  visible?: boolean;
  onStateChange?: (state: { dirty: boolean; busy: boolean }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [visited, setVisited] = useState(false);
  const [state, setState] = useState({ dirty: false, busy: false });
  const panelID = useId();
  useEffect(() => {
    onStateChange?.(state);
  }, [state, onStateChange]);
  return (
    <section className="catalog-section">
      <h4>Seller settlement review</h4>
      <p>
        Buyer refunds do not decide seller liability. Review the accepted
        agreement and evidence separately. This review never debits already
        released seller funds.
      </p>
      <button
        className="button secondary"
        type="button"
        aria-expanded={open}
        aria-controls={panelID}
        disabled={state.busy}
        onClick={() => {
          setVisited(true);
          setOpen(!open);
        }}
      >
        {open ? "Close settlement review" : "Review seller settlement"}
      </button>
      <div id={panelID} hidden={!open}>
        {visited && (
          <SettlementDetail
            transfer={transfer}
            reload={reload}
            refreshing={refreshing}
            visible={visible && open}
            onStateChange={setState}
          />
        )}
      </div>
    </section>
  );
}

function SettlementDetail({
  transfer,
  reload,
  refreshing,
  visible,
  onStateChange,
}: {
  transfer: Transfer;
  reload: () => void;
  refreshing: boolean;
  visible: boolean;
  onStateChange: (state: { dirty: boolean; busy: boolean }) => void;
}) {
  const [state, setState] = useState({ dirty: false, busy: false });
  useEffect(() => {
    onStateChange(state);
  }, [state, onStateChange]);
  const resource = useResource(
    `/admin/finance/seller-settlements/${transfer.id}`,
    reviewSchema,
  );
  const reloadEvidence = resource.reload;
  const previous = useRef({ visible, refreshing, version: transfer.version });
  useEffect(() => {
    const before = previous.current;
    previous.current = { visible, refreshing, version: transfer.version };
    // Initial mount already reads. Retain the draft on close, then refresh its
    // authority when reopened or when the containing transfer refreshes.
    if (
      visible &&
      !refreshing &&
      (!before.visible ||
        before.refreshing ||
        before.version !== transfer.version)
    )
      reloadEvidence();
  }, [visible, refreshing, transfer.version, reloadEvidence]);
  const [snapshot, setSnapshot] = useState<{
    transferID: string;
    data: z.infer<typeof reviewSchema>;
  } | null>(null);
  const accessDenied = denied(resource.error);
  if (accessDenied && snapshot) setSnapshot(null);
  else if (
    !accessDenied &&
    resource.data &&
    (snapshot?.transferID !== transfer.id || snapshot.data !== resource.data)
  )
    setSnapshot({ transferID: transfer.id, data: resource.data });
  const data = accessDenied
    ? null
    : (resource.data ??
      (snapshot?.transferID === transfer.id ? snapshot.data : null));
  const stale =
    !data ||
    data.transfer_id !== transfer.id ||
    data.transfer_version < transfer.version;
  return (
    <>
      {resource.loading && (
        <p role="status">Loading the current settlement evidence…</p>
      )}
      <ErrorNotice error={resource.error} />
      {!!resource.error && data && (
        <p role="status">
          Your settlement draft is kept. Refresh the evidence before recording a
          decision.
        </p>
      )}
      <Action
        variant="secondary"
        onClick={resource.reload}
        disabled={!visible || resource.loading || refreshing || state.busy}
      >
        Refresh settlement evidence
      </Action>
      {data && (
        <>
          <p>
            Beneficiary:{" "}
            <Link to={`/admin/finance/wallets/${data.beneficiary.id}`}>
              {data.beneficiary.display_name || "Customer"} · Wallet{" "}
              {data.beneficiary.id}
            </Link>
          </p>
          <p>
            Accepted wallet amount: USD {minorDisplay(data.original_minor)} ·
            Confirmed buyer wallet refunds: USD{" "}
            {minorDisplay(data.refunded_minor)}.
          </p>
          {data.may_decide ? (
            <DecisionForm
              key={data.review_token}
              review={data}
              disabled={
                !visible ||
                stale ||
                refreshing ||
                resource.loading ||
                !!resource.error
              }
              onStateChange={setState}
              done={() => {
                resource.reload();
                reload();
              }}
            />
          ) : (
            <p>
              {data.required
                ? "This obligation cannot be changed in its current state. Review its payment evidence."
                : "No outstanding seller settlement decision. Releasing eligible proceeds remains a separate action."}
            </p>
          )}
          <Disclosure
            summary={<>Previous settlement decisions ({data.history.length})</>}
          >
            {!data.history.length && <p>No settlement decisions recorded.</p>}
            {data.history.map((item) => (
              <article key={item.id}>
                <h5>
                  {item.decision === "cancel"
                    ? "Cancelled"
                    : item.decision === "reduce"
                      ? "Reduced"
                      : "Preserved"}{" "}
                  · USD {minorDisplay(item.payable_minor)}
                </h5>
                <p>
                  <LocalTime value={item.created_at} /> · {item.reason}
                </p>
                <p>Accepted basis: {item.basis}</p>
                <p>Evidence: {item.evidence}</p>
                <p>Seller response: {item.seller_response}</p>
              </article>
            ))}
          </Disclosure>
        </>
      )}
    </>
  );
}

function DecisionForm({
  review,
  disabled,
  done,
  onStateChange,
}: {
  review: z.infer<typeof reviewSchema>;
  disabled: boolean;
  done: () => void;
  onStateChange: (state: { dirty: boolean; busy: boolean }) => void;
}) {
  const [decision, setDecision] = useState("preserve");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [basis, setBasis] = useState("");
  const [evidence, setEvidence] = useState("");
  const [sellerResponse, setSellerResponse] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const request = useRef({ key: crypto.randomUUID(), digest: "" });
  const lock = useRef(false);
  const validation = useEditorValidation();
  const dirty = !!(
    decision !== "preserve" ||
    amount ||
    reason ||
    basis ||
    evidence ||
    sellerResponse ||
    confirmed
  );
  useEffect(() => {
    onStateChange({ dirty, busy });
  }, [dirty, busy, onStateChange]);
  useEffect(
    () => () => {
      onStateChange({ dirty: false, busy: false });
    },
    [onStateChange],
  );
  const payable =
    decision === "cancel"
      ? "0"
      : decision === "preserve"
        ? review.original_minor
        : maximumMinor(amount);
  function changed(change: () => void) {
    change();
    setConfirmed(false);
  }
  async function submit() {
    if (lock.current || disabled) return;
    const issues = [
      ...boundedTextIssue("reason", reason, 10, 2000),
      ...boundedTextIssue("basis", basis, 10, 2000),
      ...boundedTextIssue("evidence", evidence, 10, 2000),
      ...boundedTextIssue("seller_response", sellerResponse, 10, 2000),
    ];
    if (
      !payable ||
      (decision === "reduce" &&
        (payable === "0" || BigInt(payable) >= BigInt(review.original_minor)))
    )
      issues.push({
        path: "amount",
        message:
          "Enter a positive amount below the original accepted net, with up to two decimal places.",
      });
    if (!confirmed)
      issues.push({
        path: "confirm",
        message: "Review the exact decision and amount first.",
      });
    if (!validation.check(issues)) return;
    const input = {
      review_token: review.review_token,
      decision,
      payable_minor: payable,
      reason,
      basis,
      evidence,
      seller_response: sellerResponse,
    };
    const digest = JSON.stringify(input);
    if (request.current.digest && request.current.digest !== digest)
      request.current.key = crypto.randomUUID();
    request.current.digest = digest;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await post(
        `/admin/finance/seller-settlements/${review.transfer_id}`,
        { ...input, request_key: request.current.key },
        reviewSchema,
      );
      done();
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) validation.check(cause.issues);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <FieldValidation value={validation.validation}>
      <fieldset disabled={disabled || busy}>
        <legend>Record a reviewed seller settlement</legend>
        <Select
          name="decision"
          label="Settlement decision"
          value={decision}
          change={(value) => {
            changed(() => {
              setDecision(value);
            });
          }}
          options={[
            ["preserve", "Preserve the accepted seller net"],
            ["reduce", "Reduce with accepted basis and evidence"],
            ["cancel", "Cancel the unpaid obligation"],
          ]}
        />
        {decision === "reduce" && (
          <Text
            name="amount"
            label="Reviewed payable amount (USD)"
            inputMode="decimal"
            value={amount}
            change={(value) => {
              changed(() => {
                setAmount(value);
              });
            }}
          />
        )}
        <Text
          name="reason"
          label="Decision reason (staff only)"
          multiline
          value={reason}
          change={(value) => {
            changed(() => {
              setReason(value);
            });
          }}
        />
        <Text
          name="basis"
          label="Accepted agreement basis (staff only)"
          multiline
          value={basis}
          change={(value) => {
            changed(() => {
              setBasis(value);
            });
          }}
          help="Identify the accepted clause or separate agreement supporting this decision. A buyer refund alone is not the basis."
        />
        <Text
          name="evidence"
          label="Evidence and references (staff only)"
          multiline
          value={evidence}
          change={(value) => {
            changed(() => {
              setEvidence(value);
            });
          }}
        />
        <Text
          name="seller_response"
          label="Seller response or opportunity to respond (staff only)"
          multiline
          value={sellerResponse}
          change={(value) => {
            changed(() => {
              setSellerResponse(value);
            });
          }}
        />
        <p>
          Accepted wallet amount: USD {minorDisplay(review.original_minor)} →
          Reviewed payable:{" "}
          {payable ? `USD ${minorDisplay(payable)}` : "Enter an amount"}.
        </p>
        <p>
          {decision === "cancel"
            ? "Saving cancels this unpaid obligation. No funds are moved or recovered from the seller."
            : "Saving records this decision only. Staff must separately release the proceeds once all sale conditions are met."}
        </p>
        <Check
          name="confirm"
          label={`I reviewed the accepted terms, evidence, seller response and exact payable amount for ${review.beneficiary.display_name || "this customer"} (wallet ${review.beneficiary.id})`}
          value={confirmed}
          change={setConfirmed}
        />
        <Issues issues={validation.issues} />
        <ErrorNotice error={error} hideIssues />
        <Action onClick={() => void submit()} disabled={!confirmed}>
          {busy ? "Recording decision…" : "Record settlement decision"}
        </Action>
      </fieldset>
    </FieldValidation>
  );
}
