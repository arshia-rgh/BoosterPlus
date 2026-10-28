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
import { Action, ErrorNotice, Text } from "../catalog/controls";
import { APIError, post } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { sessionEventMatches } from "../identity/portal";
import { Link } from "../portal-router";
import { ActionFields, requireText } from "../ui/action-fields";
import { useRecordDraft } from "../ui/record-drafts";
import { SupplierRecipient } from "./supplier-recipient";
import { EvidenceChoice } from "./delivery-evidence";

export const resolutionSchema = z.object({
  state: z.enum(["", "processing", "completed", "failed"]),
  version: z.number().int(),
  order_version: z.number().int(),
  can_claim_manual: z.boolean(),
  can_complete: z.boolean(),
  can_fail: z.boolean(),
  blocked: z.string(),
  proof_message_id: z.string(),
  note: z.string(),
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
    "Stop automated purchasing for this order and manage delivery yourself. This action does not place another purchase.",
  ],
  [
    "complete",
    "Confirm that the customer received the full order. Select the delivery proof you shared in this order’s Messages.",
  ],
  [
    "fail",
    "Record a failed delivery with a clear reason for the customer. This does not issue a refund or cancel a delivery already in progress. Continue reviewing any late delivery evidence.",
  ],
]);
export function SupplierResolution({
  orderID,
  version,
  value,
  disabled,
  refresh,
  notice,
}: {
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
  const [action, setAction] = useState<ResolutionAction | null>(null),
    [note, setNote] = useState(""),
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
    title = useRef<HTMLHeadingElement>(null),
    triggers = useRef(new Map<ResolutionAction, HTMLButtonElement>());
  const id = useId();
  const identityKey = `${identity?.session.portal ?? ""}:${user?.id ?? ""}:${user?.role ?? ""}`;
  const initialIdentity = useRef(identityKey);
  useRecordDraft(!!action && (!!note || !!proof), busy);
  useLayoutEffect(() => {
    if (identityKey !== initialIdentity.current) {
      generation.current++;
      setLost(true);
      setNote("");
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
  useEffect(() => {
    if (action) title.current?.focus({ preventScroll: true });
  }, [action]);
  if (!allowed || lost) return null;
  const choices: ResolutionAction[] = [
    ...(value.can_claim_manual ? ["claim_manual" as const] : []),
    ...(value.can_complete ? ["complete" as const] : []),
    ...(value.can_fail ? ["fail" as const] : []),
  ];
  function close() {
    const previous = action;
    setAction(null);
    setNote("");
    setProof("");
    setError(null);
    requestID.current = "";
    if (previous)
      requestAnimationFrame(() => triggers.current.get(previous)?.focus());
  }
  async function save() {
    if (
      !action ||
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
      requireText("note", note, 10, 2000);
      if (action === "complete") requireText("proof_message_id", proof, 1, 100);
      if (!requestID.current) requestID.current = crypto.randomUUID();
      await post(
        `/admin/orders/${orderID}/shop/supplier/resolve`,
        {
          version,
          order_version: value.order_version,
          request_id: requestID.current,
          action,
          note: note.trim(),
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
            : "The delivery was marked failed. No refund was sent.",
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
    <section className="supplier-resolution" aria-label="Resolve delivery">
      <h4>Resolve delivery</h4>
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
            : "Delivery marked failed by staff. Any refund is handled separately."}
        </p>
      )}
      {value.note && <p className="supplier-resolution-note">{value.note}</p>}
      {value.blocked === "delivery_outcome_unconfirmed" && (
        <p className="quiet">
          The delivery outcome is still being checked. Do not buy a replacement.
          You can record a failure decision, but it will not cancel an existing
          delivery.
        </p>
      )}
      {!choices.length && !value.state && (
        <p className="quiet">
          Delivery must be checked before staff can take over or close it. Use
          Check delivery status or review the protected diagnostics.
        </p>
      )}
      {!action && choices.length > 0 && (
        <div className="button-row">
          {choices.map((choice) => (
            <button
              key={choice}
              ref={(element) => {
                if (element) triggers.current.set(choice, element);
                else triggers.current.delete(choice);
              }}
              type="button"
              className="button secondary"
              disabled={disabled || busy || uncertain}
              aria-expanded={false}
              aria-controls={id}
              onClick={() => {
                setAction(choice);
                setError(null);
              }}
            >
              {headings.get(choice)}
            </button>
          ))}
        </div>
      )}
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
            <h5 ref={title} tabIndex={-1}>
              {headings.get(action)}
            </h5>
            <p>{descriptions.get(action)}</p>
            <fieldset disabled={disabled || busy || uncertain}>
              <Text
                name="note"
                label={
                  action === "fail"
                    ? "Reason shown to the customer"
                    : "Delivery note"
                }
                value={note}
                change={(text) => {
                  setNote(text);
                  requestID.current = "";
                }}
                multiline
                maxLength={2000}
                help="10–2,000 characters. Keep credentials, costs and supplier details out of this note."
              />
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
                disabled={disabled || busy || uncertain}
              >
                {busy
                  ? "Saving decision…"
                  : `Confirm: ${(headings.get(action) ?? "delivery decision").toLowerCase()}`}
              </button>
              <Action disabled={busy} onClick={close} variant="secondary">
                Cancel
              </Action>
            </div>
          </form>
        </ActionFields>
      )}
    </section>
  );
}
