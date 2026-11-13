import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { z } from "../validation";
import { Action, ErrorNotice } from "../catalog/controls";
import { APIError, post } from "../identity/api";
import { sessionEventMatches } from "../identity/portal";
import { Link } from "../portal-router";
import { Dialog } from "../ui/primitives/dialog";

const recipientSchema = z.object({
  order_id: z.string(),
  fields: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      secret: z.boolean(),
      value: z.string(),
    }),
  ),
});
export function SupplierRecipient({
  orderID,
  disabled,
}: {
  orderID: string;
  disabled: boolean;
}) {
  const [data, setData] = useState<z.infer<typeof recipientSchema> | null>(
      null,
    ),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false),
    [revealed, setRevealed] = useState<Set<string>>(new Set());
  const generation = useRef(0),
    lock = useRef(false),
    dialog = useRef<HTMLDialogElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const currentOrder = useRef(orderID);
  const invalidate = useCallback(() => {
    generation.current++;
  }, []);
  const hide = useCallback(() => {
    invalidate();
    setData(null);
    setRevealed(new Set());
    setBusy(false);
    lock.current = false;
  }, [invalidate]);
  useLayoutEffect(() => {
    if (currentOrder.current !== orderID) {
      currentOrder.current = orderID;
      hide();
      setError(null);
    }
  }, [orderID, hide]);
  useEffect(() => {
    const changed = (event: Event) => {
      if (sessionEventMatches(event, "admin")) hide();
    };
    const visibility = () => {
      if (document.hidden) hide();
    };
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      invalidate();
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, [hide, invalidate]);
  useEffect(() => {
    if (!data) return;
    const timer = setTimeout(hide, 60000);
    return () => {
      clearTimeout(timer);
    };
  }, [data, hide]);
  async function reveal() {
    if (disabled || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    const epoch = generation.current;
    try {
      const result = await post(
        `/admin/orders/${orderID}/shop/supplier/recipient`,
        {},
        recipientSchema,
        "admin",
        () => epoch === generation.current,
      );
      if (epoch !== generation.current) return;
      if (result.order_id !== orderID)
        throw new APIError(
          "Delivery details could not be verified for this order.",
        );
      setData(result);
    } catch (cause) {
      if (epoch === generation.current) setError(cause);
    } finally {
      if (epoch === generation.current) {
        lock.current = false;
        setBusy(false);
      }
    }
  }
  return (
    <div className="supplier-private-recipient">
      <button
        ref={trigger}
        type="button"
        className="button secondary"
        disabled={disabled || busy}
        aria-haspopup="dialog"
        onClick={() => void reveal()}
      >
        {busy ? "Verifying access…" : "View delivery details"}
      </button>
      <ErrorNotice error={error} />
      {!!error && (
        <p className="quiet">
          If the saved details have expired, request them using a secure form in{" "}
          <Link to={`/admin/orders/${orderID}?section=messages`}>
            order messages
          </Link>
          .
        </p>
      )}
      {data && (
        <Dialog
          ref={dialog}
          className="supplier-recipient-dialog"
          aria-labelledby={id}
          onClose={() => {
            hide();
            trigger.current?.focus();
          }}
        >
          <header>
            <h4 id={id}>Private delivery details</h4>
            <Action
              variant="secondary"
              onClick={() => {
                dialog.current?.close();
              }}
            >
              Close
            </Action>
          </header>
          <p className="quiet">
            Hidden after one minute or when you switch windows. Do not paste
            these details into delivery notes.
          </p>
          <dl>
            {data.fields.map((field) => (
              <div key={field.id}>
                <dt>{field.label}</dt>
                <dd>
                  <span>
                    {!field.secret || revealed.has(field.id)
                      ? field.value
                      : "••••••••"}
                  </span>
                  {field.secret && (
                    <Action
                      variant="secondary"
                      onClick={() => {
                        setRevealed((old) => {
                          const next = new Set(old);
                          if (next.has(field.id)) next.delete(field.id);
                          else next.add(field.id);
                          return next;
                        });
                      }}
                    >
                      {revealed.has(field.id)
                        ? `Hide ${field.label}`
                        : `Show ${field.label}`}
                    </Action>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </Dialog>
      )}
    </div>
  );
}
