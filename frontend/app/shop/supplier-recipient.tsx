import { ConnectionNotice } from "../ui/connection-notice";
import { ownError, makeMessage } from "./messages";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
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
import { Button } from "../ui/primitives";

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
  const { t, i18n } = useI18n("shop");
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
        throw ownError(
          new APIError(
            "Delivery details could not be verified for this order.",
          ),
          makeMessage(
            "shop:supplierRecipient.deliveryDetailsCouldNotBeVerifiedFor",
            {
              defaultValue:
                "Delivery details could not be verified for this order.",
            },
          ),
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
      <Button
        ref={trigger}
        className="button secondary"
        disabled={disabled}
        aria-haspopup="dialog"
        onClick={() => void reveal()}
        variant="secondary"
        busy={busy}
        busyLabel={t("supplierRecipient.verifyingAccess", {
          defaultValue: "Verifying access…",
        })}
      >
        {t("supplierRecipient.viewDeliveryDetails", {
          defaultValue: "View delivery details",
        })}
      </Button>
      <ErrorNotice error={error} />
      {!!error && (
        <p className="quiet">
          <Trans
            i18n={i18n}
            ns="shop"
            i18nKey="supplierRecipient.expiredDetails"
            defaults="If the saved details have expired, request them using a secure form in <link>order messages</link>."
            components={{
              link: <Link to={`/admin/orders/${orderID}?section=messages`} />,
            }}
          />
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
            <h4 id={id}>
              {t("supplierRecipient.privateDeliveryDetails", {
                defaultValue: "Private delivery details",
              })}
            </h4>
            <Action
              variant="secondary"
              onClick={() => {
                dialog.current?.close();
              }}
            >
              {t("supplierRecipient.close", { defaultValue: "Close" })}
            </Action>
          </header>
          <ConnectionNotice />
          <p className="quiet">
            {t("supplierRecipient.hiddenAfterOneMinuteOrWhenYou", {
              defaultValue:
                "Hidden after one minute or when you switch windows. Do not paste these details into delivery notes.",
            })}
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
                        ? t("supplierRecipient.hideField", {
                            defaultValue: "Hide {{label}}",
                            label: field.label,
                          })
                        : t("supplierRecipient.showField", {
                            defaultValue: "Show {{label}}",
                            label: field.label,
                          })}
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
