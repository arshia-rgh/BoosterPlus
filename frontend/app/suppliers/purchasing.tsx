import { useContext, useEffect, useRef, useState } from "react";
import { useEditorLock } from "../admin/editor-lock";
import { AuthorizedIdentity } from "../identity/frame";
import { post } from "../identity/api";
import { Action, ErrorNotice } from "../catalog/controls";
import { connectionSchema, type Connection } from "./model";
export function PurchasingControl({
  connection,
  changed,
  hideStatus = false,
}: {
  connection: Connection;
  changed: () => void;
  hideStatus?: boolean;
}) {
  const identity = useContext(AuthorizedIdentity),
    alive = useRef(true),
    lock = useRef(false);
  const [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const owner = identity?.session.user?.role === "owner";
  const locked = useEditorLock();
  const environment = connection.testing ? "Sandbox" : "live";
  const fazer = connection.id === "fazercards-production";
  const supplierName = fazer ? "FazerCards" : "Nexus";
  const supported =
    fazer ||
    connection.id === "nexus-sandbox" ||
    connection.id === "nexus-production";
  const allowed = connection.purchase_allowed ?? !fazer;
  if (fazer && !allowed && !connection.purchases_enabled)
    return (
      <div>
        {!hideStatus && <strong>Live purchasing disabled</strong>}
        <p className="quiet">
          Catalog access only. You can review and link offers; delivery is not
          enabled in this deployment. Trial access uses the live environment.
        </p>
      </div>
    );
  return (
    <div>
      {!hideStatus && (
        <strong>
          {connection.purchases_enabled
            ? connection.testing
              ? "Sandbox purchasing enabled"
              : "Live purchasing enabled"
            : connection.testing
              ? "New Sandbox purchases paused"
              : "New live purchases paused"}
        </strong>
      )}
      <p className="quiet">
        {connection.testing
          ? "Sandbox purchases use test funds only."
          : `Live purchases spend your ${supplierName} balance. Fund ${supplierName} before accepting customer orders.`}
      </p>
      {fazer && (
        <p className="quiet">
          Player-ID top-ups only. Digital codes are not enabled for purchase.
        </p>
      )}
      <p className="quiet">
        Existing deliveries continue to update while paused.
      </p>
      {owner &&
        supported &&
        !connection.purchases_enabled &&
        (!allowed || !connection.configured || !connection.current_import) && (
          <p className="quiet">
            {!allowed
              ? "Purchasing is not enabled in this deployment."
              : !connection.configured
                ? `${supplierName} is not configured.`
                : "Import the catalog before enabling purchases."}
          </p>
        )}
      <ErrorNotice error={error} />
      {owner && supported && !locked && (
        <Action
          disabled={
            busy ||
            (!connection.purchases_enabled &&
              (!allowed ||
                !connection.configured ||
                !connection.current_import))
          }
          onClick={() => {
            if (lock.current) return;
            lock.current = true;
            setBusy(true);
            setError(null);
            void post(
              `/admin/shop/suppliers/${connection.id}/purchasing`,
              {
                version: connection.version,
                enabled: !connection.purchases_enabled,
              },
              connectionSchema,
              "admin",
              () => alive.current,
            )
              .then(() => {
                if (alive.current) changed();
              })
              .catch((cause: unknown) => {
                if (alive.current) setError(cause);
              })
              .finally(() => {
                lock.current = false;
                if (alive.current) setBusy(false);
              });
          }}
        >
          {busy
            ? connection.purchases_enabled
              ? "Pausing…"
              : "Enabling…"
            : connection.purchases_enabled
              ? `Pause new ${environment} purchases`
              : `Enable ${environment} purchases`}
        </Action>
      )}
    </div>
  );
}
