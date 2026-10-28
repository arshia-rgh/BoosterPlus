import { useContext, useEffect, useRef, useState } from "react";
import { AuthorizedIdentity } from "../identity/frame";
import { post } from "../identity/api";
import { Action, ErrorNotice } from "../catalog/controls";
import { connectionSchema, type Connection } from "./model";
export function PurchasingControl({
  connection,
  changed,
}: {
  connection: Connection;
  changed: () => void;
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
  const environment = connection.testing ? "Sandbox" : "live";
  const supported =
    connection.id === "nexus-sandbox" || connection.id === "nexus-production";
  if (connection.id === "fazercards-production")
    return (
      <div>
        <strong>Live purchasing disabled</strong>
        <p className="quiet">
          Catalog access only. You can review and link offers; delivery is not
          enabled. Trial access uses the live environment.
        </p>
      </div>
    );
  return (
    <div>
      <strong>
        {connection.purchases_enabled
          ? connection.testing
            ? "Sandbox purchasing enabled"
            : "Live purchasing enabled"
          : connection.testing
            ? "New Sandbox purchases paused"
            : "New live purchases paused"}
      </strong>
      <p className="quiet">
        {connection.testing
          ? "Sandbox purchases use test funds only."
          : "Live purchases spend your Nexus balance. Fund Nexus before accepting customer orders."}
      </p>
      <p className="quiet">
        Existing deliveries continue to update while paused.
      </p>
      {owner &&
        supported &&
        !connection.purchases_enabled &&
        (!connection.configured || !connection.current_import) && (
          <p className="quiet">
            {!connection.configured
              ? "Nexus is not configured."
              : "Import the catalog before enabling purchases."}
          </p>
        )}
      <ErrorNotice error={error} />
      {owner && supported && (
        <Action
          disabled={
            busy ||
            (!connection.purchases_enabled &&
              (!connection.configured || !connection.current_import))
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
