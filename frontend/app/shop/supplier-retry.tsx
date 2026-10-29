import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "../validation";
import { APIError, post } from "../identity/api";
import { sessionEventMatches } from "../identity/portal";
import { useResource } from "../orders/resource";
import { Button } from "../ui/primitives";
import { ErrorNotice } from "../catalog/controls";
import "./supplier-retry.css";
import { SupplierResolution, resolutionSchema } from "./supplier-resolution";
import {
  procurementSchema,
  ProcurementSummary,
  supplierName,
} from "./procurement-summary";

const attemptSchema = z.object({
  id: z.string(),
  number: z.number(),
  state: z.string(),
  provider_id: z.string().optional(),
  error_code: z.string(),
  http_status: z.number(),
  disposition: z.string(),
  has_details: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});
export const staffPurchaseSchema = z.object({
  resolution: resolutionSchema.optional(),
  procurement: procurementSchema.optional(),
  version: z.number(),
  state: z.string(),
  connection: z.string(),
  can_retry: z.boolean(),
  retry_blocked: z.string(),
  disposition: z.string(),
  error_code: z.string(),
  issue: z.string(),
  attempts: z.array(attemptSchema),
  next_before: z.number(),
});
const diagnosticSchema = z.object({
  attempt_id: z.string(),
  responses: z.array(z.unknown()),
  unavailable: z.boolean(),
});
const acceptedSchema = z.object({ accepted: z.literal(true) });
const reasons = new Map(
  Object.entries({
    NOT_ENOUGH_SHOP_BALANCE: "Insufficient supplier balance",
    NOT_ENOGHT_SHOP_BALANCE: "Insufficient supplier balance",
    NOT_ENOUGH_STOCK: "Not enough stock for this quantity",
    PRICE_CHANGED: "The supplier price exceeded the agreed cost limit",
    PROVIDER_ERROR: "Delivery temporarily unavailable",
    PROVIDER_CANCELLED: "Delivery cancelled before fulfillment",
    USER_REACH_LIMIT: "Game purchase limit reached",
    ROBLOX_SUPERPASS_UNAVAILABLE: "Delivery temporarily unavailable",
    REGION_RESTRICTED: "The game account’s region is not supported",
    PRODUCT_ALREADY_BOUGHT: "The account already owns this item",
    INVALID_CREDENTIALS: "Game account details were rejected",
    PRODUCT_NOT_FOUND: "Product no longer available",
    INVALID_AMOUNT: "The product quantity was rejected",
    DELIVERY_UNCONFIRMED: "Delivery outcome unconfirmed",
  }),
);
const blockedReasons = new Map(
  Object.entries({
    purchasing_paused:
      "Purchasing is paused. A retry can start after purchasing is enabled.",
    payment_or_order_hold:
      "This order or its payment needs review before another attempt.",
    delivery_details_expired:
      "The protected delivery details have expired. Review this order with support.",
    checking: "A status check is already in progress.",
    product_review: "Review this product’s delivery requirements first.",
  }),
);

type Props = {
  orderID: string;
  title: string;
  quantity: string;
  onNotice: (text: string) => void;
  refresh: () => void;
};
export function SupplierRetry({
  orderID,
  title,
  quantity,
  onNotice,
  refresh,
}: Props) {
  const path = `/admin/orders/${orderID}/shop/supplier`;
  const resource = useResource(path, staffPurchaseSchema);
  const reload = resource.reload;
  const [accessChanged, setAccessChanged] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [diagnostic, setDiagnostic] = useState<z.infer<
    typeof diagnosticSchema
  > | null>(null);
  const [older, setOlder] = useState<z.infer<typeof attemptSchema>[]>([]);
  const [nextBefore, setNextBefore] = useState<number | null>(null);
  const lock = useRef(false),
    alive = useRef(true),
    generation = useRef(0);
  const requestID = useRef("");
  const trigger = useRef<HTMLButtonElement>(null);
  const confirmation = useRef<HTMLHeadingElement>(null);
  const errorFeedback = useRef<HTMLDivElement>(null);
  const hideDetails = useCallback(() => {
    generation.current++;
    setDiagnostic(null);
  }, []);
  useEffect(() => {
    alive.current = true;
    const session = (event: Event) => {
      if (sessionEventMatches(event, "admin")) {
        hideDetails();
        setConfirming(false);
        setAccessChanged(true);
      }
    };
    window.addEventListener("blur", hideDetails);
    document.addEventListener("visibilitychange", hideDetails);
    window.addEventListener("boosterplus:session-changed", session);
    return () => {
      alive.current = false;
      hideDetails();
      window.removeEventListener("blur", hideDetails);
      document.removeEventListener("visibilitychange", hideDetails);
      window.removeEventListener("boosterplus:session-changed", session);
    };
  }, [hideDetails, reload]);
  useEffect(() => {
    if (confirming) confirmation.current?.focus({ preventScroll: true });
  }, [confirming]);
  useEffect(() => {
    if (!diagnostic) return;
    const timer = setTimeout(hideDetails, 60000);
    return () => {
      clearTimeout(timer);
    };
  }, [diagnostic, hideDetails]);
  const state = resource.data;
  const funding = state?.disposition === "retry_balance";
  const attention =
    state &&
    !["completed", "failed"].includes(state.resolution?.state ?? "") &&
    [
      "retryable",
      "failed",
      "cancelled",
      "held",
      "unresolved",
      "partial",
    ].includes(state.state);
  async function perform(
    action: "retry" | "check" | "diagnostics",
    attemptID?: string,
  ) {
    if (
      !state ||
      lock.current ||
      (action === "retry" && (!state.can_retry || uncertain))
    )
      return;
    lock.current = true;
    setBusy(true);
    setError(null);
    onNotice("");
    const epoch = generation.current;
    try {
      if (action === "diagnostics") {
        const result = await post(
          `${path}/diagnostics`,
          { attempt_id: attemptID },
          diagnosticSchema,
          "admin",
          () => alive.current && generation.current === epoch,
        );
        if (alive.current && generation.current === epoch)
          setDiagnostic(result);
      } else {
        if (action === "retry" && !requestID.current)
          requestID.current = crypto.randomUUID();
        await post(
          `${path}/${action}`,
          action === "retry"
            ? { version: state.version, request_id: requestID.current }
            : {},
          acceptedSchema,
          "admin",
          () => alive.current,
        );
        if (alive.current) {
          setConfirming(false);
          onNotice(
            action === "retry"
              ? "Retry request recorded. Check the latest delivery status."
              : "Delivery check requested. Refresh shortly for the result.",
          );
          reload();
          refresh();
        }
      }
    } catch (cause) {
      if (alive.current) {
        setError(cause);
        if (action === "retry") {
          setConfirming(false);
          const known =
            cause instanceof APIError &&
            ((cause.status >= 400 && cause.status < 500) ||
              cause.code === "verification_cancelled");
          setUncertain(!known);
          if (
            cause instanceof APIError &&
            cause.code === "supplier_retry_changed"
          )
            reload();
          requestAnimationFrame(() =>
            errorFeedback.current?.focus({ preventScroll: true }),
          );
        }
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  async function loadOlder() {
    const before = nextBefore ?? state?.next_before ?? 0;
    if (!before || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const { get } = await import("../identity/api");
      const result = await get(
        `${path}?before=${String(before)}`,
        staffPurchaseSchema,
        "admin",
      );
      if (alive.current) {
        setOlder((rows) => [...rows, ...result.attempts]);
        setNextBefore(result.next_before);
      }
    } catch (cause) {
      if (alive.current) setError(cause);
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  return (
    <section
      className="supplier-staff-review"
      aria-label="Staff delivery controls"
    >
      <p className="eyebrow">Staff only</p>
      {!accessChanged && resource.loading && (
        <p role="status">Checking delivery controls…</p>
      )}
      {accessChanged ||
      (resource.error instanceof APIError && resource.error.status === 403) ? (
        <p role="alert">
          Your account cannot manage this delivery. Ask an administrator or
          owner to review this order.
        </p>
      ) : (
        <ErrorNotice error={resource.error} />
      )}
      {state && !accessChanged && (
        <>
          {state.procurement && (
            <ProcurementSummary
              value={state.procurement}
              connection={state.connection}
            />
          )}
          {attention && (
            <div className="supplier-attention">
              <h4>Delivery needs attention</h4>
              <p>
                The customer’s order remains open while staff resolve this
                delivery.
              </p>
              <strong>
                {state.issue === "recovery_review"
                  ? "Automatic recovery stopped"
                  : (reasons.get(state.error_code) ??
                    (state.state === "unresolved"
                      ? "Purchase outcome unconfirmed"
                      : "Review delivery details"))}
              </strong>
              <p>
                {state.issue === "recovery_review"
                  ? "Review the saved supplier responses in Diagnostics before resolving this delivery. Do not place a replacement purchase."
                  : state.can_retry
                    ? funding
                      ? `Fund ${supplierName(state.connection)}, then retry this paid order. The customer will not be charged again.`
                      : "A retry is available for this paid order. The customer will not be charged again."
                    : (blockedReasons.get(state.retry_blocked) ??
                      (state.state === "unresolved" ||
                      state.disposition === "unknown"
                        ? "A retry is unavailable while the previous attempt is being checked."
                        : "Retry unavailable. Open Messages to resolve this order with the customer."))}
              </p>
              {state.can_retry && !confirming && (
                <button
                  ref={trigger}
                  className="button"
                  disabled={busy || uncertain || resource.loading}
                  onClick={() => {
                    setConfirming(true);
                    setError(null);
                  }}
                >
                  {funding ? "Retry after funding" : "Retry delivery"}
                </button>
              )}
              {confirming && (
                <div className="supplier-retry-confirm">
                  <h5 ref={confirmation} tabIndex={-1}>
                    Retry delivery?
                  </h5>
                  <p>
                    {title} · Quantity {quantity}
                  </p>
                  <p>
                    Retry delivery for order {orderID.slice(0, 8)}. The customer
                    will not be charged again.
                  </p>
                  <div className="button-row">
                    <Button
                      disabled={busy || !state.can_retry}
                      onClick={() => void perform("retry")}
                    >
                      {busy ? "Requesting retry…" : "Confirm retry"}
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() => {
                        setConfirming(false);
                        requestAnimationFrame(() => trigger.current?.focus());
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
          {state.resolution && (
            <SupplierResolution
              key={`${orderID}:${String(state.version)}:${String(state.resolution.version)}:${String(state.resolution.order_version)}`}
              orderID={orderID}
              version={state.version}
              value={state.resolution}
              disabled={busy || uncertain || resource.loading}
              refresh={() => {
                reload();
                refresh();
              }}
              notice={onNotice}
            />
          )}
          {busy && <p role="status">Checking the requested action…</p>}
          <div ref={errorFeedback} tabIndex={-1}>
            {uncertain ? (
              <p role="alert">
                Couldn’t confirm the retry. Refresh delivery to check its
                status.
              </p>
            ) : (
              <ErrorNotice error={error} />
            )}
          </div>
          <div className="button-row">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                hideDetails();
                reload();
                refresh();
                setUncertain(false);
                setError(null);
                setOlder([]);
                setNextBefore(null);
              }}
            >
              Refresh delivery controls
            </Button>
            {state.state === "unresolved" &&
              state.issue !== "recovery_review" && (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void perform("check")}
                >
                  Check delivery status
                </Button>
              )}
          </div>
          <details className="supplier-diagnostics">
            <summary>Supplier diagnostics and history</summary>
            <p>{supplierName(state.connection)}</p>
            {state.issue && (
              <p>
                Review reason: <code>{state.issue}</code>
              </p>
            )}
            <ol className="supplier-attempt-list">
              {[...state.attempts, ...older].map((entry) => (
                <li key={entry.id}>
                  <h5>
                    Attempt {entry.number} · {entry.state.replaceAll("_", " ")}
                  </h5>
                  <dl>
                    <div>
                      <dt>Started</dt>
                      <dd>
                        <time dateTime={entry.created_at}>
                          {new Date(entry.created_at).toLocaleString()}
                        </time>
                      </dd>
                    </div>
                    <div>
                      <dt>Last checked</dt>
                      <dd>
                        <time dateTime={entry.updated_at}>
                          {new Date(entry.updated_at).toLocaleString()}
                        </time>
                      </dd>
                    </div>
                    <div>
                      <dt>Request reference</dt>
                      <dd>
                        <code>{entry.id}</code>
                      </dd>
                    </div>
                    {entry.provider_id && (
                      <div>
                        <dt>Supplier order</dt>
                        <dd>{entry.provider_id}</dd>
                      </div>
                    )}
                    {entry.error_code && (
                      <div>
                        <dt>Error code</dt>
                        <dd>
                          <code>{entry.error_code}</code>
                        </dd>
                      </div>
                    )}
                    {entry.http_status > 0 && (
                      <div>
                        <dt>HTTP response</dt>
                        <dd>{entry.http_status}</dd>
                      </div>
                    )}
                  </dl>
                  {entry.has_details ? (
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() => void perform("diagnostics", entry.id)}
                    >
                      Show response for attempt {entry.number}
                    </Button>
                  ) : (
                    <p className="quiet">
                      No error response was retained for this attempt.
                    </p>
                  )}
                  {diagnostic?.attempt_id === entry.id && (
                    <div className="supplier-error-response">
                      <p>
                        Protected response · hides after one minute or when you
                        leave this window. Credentials are removed.
                      </p>
                      <Button variant="text" onClick={hideDetails}>
                        Hide response
                      </Button>
                      {diagnostic.unavailable && (
                        <p>
                          Some response details are unavailable or their
                          retention period has ended.
                        </p>
                      )}
                      {diagnostic.responses.map((response, index) => (
                        <pre
                          key={index}
                          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- This bounded diagnostic region needs focus for native keyboard scrolling.
                          tabIndex={0}
                          role="region"
                          aria-label="Supplier error response"
                        >
                          {JSON.stringify(response, null, 2)}
                        </pre>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ol>
            {(nextBefore ?? state.next_before) > 0 && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => void loadOlder()}
              >
                Load earlier attempts
              </Button>
            )}
          </details>
        </>
      )}
    </section>
  );
}
