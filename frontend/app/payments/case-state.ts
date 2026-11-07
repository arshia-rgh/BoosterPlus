import { useEffect, useState } from "react";
import { get } from "../identity/api";
import { activePortal } from "../identity/portal";
import { caseListSchema } from "./cases-model";

/**
 * The state of the customer's open help request, so the order banner can say
 * whose turn it is. Every case change moves the order version, which rereads.
 * A failed read leaves the banner on its work-based wording.
 */
export function useActiveCaseState(
  orderID: string,
  enabled: boolean,
  revision: number,
) {
  const [value, setValue] = useState<{ key: string; state: string } | null>(
    null,
  );
  const key = `${orderID}:${String(revision)}`;
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    get(`/orders/${orderID}/cases`, caseListSchema, activePortal())
      .then((data) => {
        if (active)
          setValue({
            key,
            state:
              data.cases.find((record) => record.state !== "closed")?.state ??
              "",
          });
      })
      .catch(() => {
        // Keep the last known state; the Help tab shows its own read error.
      });
    return () => {
      active = false;
    };
  }, [orderID, enabled, key]);
  return enabled && value?.key.startsWith(`${orderID}:`) ? value.state : "";
}
